"""Summaries behind the board: one cell per stage, weekday and hour, and the ranked delays."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

import pandas as pd

from .config import KPI, KPI_LABEL, MIN_VISITS_PER_SLOT, STAGES, WEEKDAYS
from .data_loader import Dataset


@dataclass(frozen=True)
class Filters:
    department: str | None = None
    booking: str | None = None
    first_day: date | None = None
    last_day: date | None = None

    def apply(self, df: pd.DataFrame) -> pd.DataFrame:
        if self.department:
            df = df[df["department"] == self.department]
        if self.booking:
            df = df[df["booking_type"] == self.booking]
        if self.first_day:
            df = df[df["date"] >= pd.Timestamp(self.first_day)]
        if self.last_day:
            df = df[df["date"] <= pd.Timestamp(self.last_day)]
        return df


def wait_stats(waits: pd.Series, target: float) -> dict:
    return {
        "visits": int(len(waits)),
        "median": round(float(waits.median()), 1),
        "p90": round(float(waits.quantile(0.9)), 1),
        "over_target": round(float((waits > target).mean()), 3),
    }


def slot_table(df: pd.DataFrame, target: float) -> pd.DataFrame:
    """One row per weekday and hour. `flagged` means at least half the patients waited past target."""
    past_target = df["wait_min"] - target
    grouped = df.assign(is_over=past_target > 0, minutes_over=past_target.clip(lower=0)).groupby(["weekday", "hour"])
    table = grouped.agg(
        visits=("wait_min", "size"), median=("wait_min", "median"),
        over_target=("is_over", "mean"), minutes_over=("minutes_over", "sum"),
    )
    table["p90"] = grouped["wait_min"].quantile(0.9)
    table = table.reset_index()
    table["enough"] = table["visits"] >= MIN_VISITS_PER_SLOT
    table["flagged"] = table["enough"] & (table["median"] > target)
    return table


def clinic_board(ds: Dataset, clinic: str, filters: Filters, targets: dict) -> list[dict]:
    """Check-in to doctor, then the four stages, each with its weekly grid."""
    df = filters.apply(ds.waits[ds.waits["clinic_id"] == clinic])
    stages = []
    for stage, label in [(KPI, KPI_LABEL), *((k, v["label"]) for k, v in STAGES.items())]:
        rows = df[df["stage"] == stage]
        cells = []
        if len(rows):
            for r in slot_table(rows, targets[stage]).itertuples():
                cells.append({
                    "weekday": int(r.weekday), "hour": int(r.hour), "visits": int(r.visits),
                    "median": round(r.median, 1), "p90": round(r.p90, 1),
                    "over_target": round(r.over_target, 3),
                    "enough": bool(r.enough), "flagged": bool(r.flagged),
                })
        stages.append({
            "stage": stage, "label": label, "target": targets[stage],
            "summary": wait_stats(rows["wait_min"], targets[stage]) if len(rows) else None,
            "cells": cells,
        })
    return stages


def connected_blocks(slots: set[tuple[int, int]]) -> list[list[tuple[int, int]]]:
    """Group flagged slots into problems.

    Slots that touch (the next hour, or the same hour on the next day) are one problem.
    So are blocks that begin at the same hour on different days, such as a list that
    starts late every Monday and Wednesday.
    """
    remaining, blocks = set(slots), []
    while remaining:
        queue, block = [remaining.pop()], []
        while queue:
            day, hour = queue.pop()
            block.append((day, hour))
            for near in ((day, hour + 1), (day, hour - 1), (day + 1, hour), (day - 1, hour)):
                if near in remaining:
                    remaining.remove(near)
                    queue.append(near)
        blocks.append(block)
    by_start: dict[int, list[tuple[int, int]]] = {}
    for block in blocks:
        by_start.setdefault(min(hour for _, hour in block), []).extend(block)
    return [sorted(block) for _, block in sorted(by_start.items())]


def in_slots(df: pd.DataFrame, slots: list[tuple[int, int]]) -> pd.Series:
    return pd.Series(list(zip(df["weekday"], df["hour"])), index=df.index).isin(set(slots))


def day_phrase(days: list[int]) -> str:
    days = sorted(set(days))
    if len(days) == 1:
        return WEEKDAYS[days[0]]
    if days == list(range(days[0], days[-1] + 1)):
        joiner = " and " if len(days) == 2 else " to "
        return WEEKDAYS[days[0]] + joiner + WEEKDAYS[days[-1]]
    return ", ".join(WEEKDAYS[d] for d in days[:-1]) + " and " + WEEKDAYS[days[-1]]


def describe_block(slots: list[tuple[int, int]]) -> dict:
    days, hours = [d for d, _ in slots], [h for _, h in slots]
    first, last = min(hours), max(hours) + 1
    return {
        "slots": [{"weekday": d, "hour": h} for d, h in slots],
        "days": day_phrase(days),
        "hours": f"{first:02d}:00 to {last:02d}:00",
    }


def groups(df: pd.DataFrame):
    """Shared stages are one queue per clinic. Doctors are one queue per department."""
    df = df[df["stage"] != KPI]
    for (clinic, stage), g in df[df["stage"] != "doctor"].groupby(["clinic_id", "stage"], sort=True):
        yield clinic, stage, None, g
    for (clinic, dept), g in df[df["stage"] == "doctor"].groupby(["clinic_id", "department"], sort=True):
        yield clinic, "doctor", dept, g


def ranked_delays(ds: Dataset, filters: Filters, targets: dict) -> list[dict]:
    """Every block of flagged slots in every clinic, worst first.

    Ranked by minutes patients spent waiting past the target, per week.
    """
    df = filters.apply(ds.waits)
    if df.empty:
        return []
    weeks = max(1, df["date"].dt.to_period("W-SUN").nunique())
    delays = []
    for clinic, stage, dept, g in groups(df):
        target = targets[stage]
        table = slot_table(g, target)
        flagged = table[table["flagged"]]
        for slots in connected_blocks(set(zip(flagged["weekday"], flagged["hour"]))):
            slots = [(int(d), int(h)) for d, h in slots]
            rows = g[in_slots(g, slots)]
            worst = flagged[in_slots(flagged, slots)].sort_values("median").iloc[-1]
            over = (rows["wait_min"] - target).clip(lower=0).sum()
            delays.append({
                "clinic_id": clinic, "clinic": ds.clinics[clinic], "stage": stage,
                "stage_label": STAGES[stage]["label"], "department": dept, "target": target,
                **wait_stats(rows["wait_min"], target),
                "minutes_over_per_week": round(float(over) / weeks),
                "worst_slot": {"weekday": int(worst["weekday"]), "hour": int(worst["hour"])},
                **describe_block(slots),
            })
    return sorted(delays, key=lambda d: -d["minutes_over_per_week"])
