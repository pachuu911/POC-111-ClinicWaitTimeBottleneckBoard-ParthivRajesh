"""Why a slot is slow, and what changing one thing would have done.

Every cause is decided from the timestamps alone. If no rule fits, the answer is
"no clear cause", because a wrong explanation is worse than none.
"""

from __future__ import annotations

import pandas as pd

from .board import Filters, connected_blocks, describe_block, in_slots, slot_table, wait_stats
from .config import KPI, KPI_LABEL, MIN_VISITS_PER_SLOT, STAGES, WEEKDAYS
from .data_loader import Dataset
from .replay import replay_doctor_lists, replay_shared_stage

QUEUED_MIN = 5  # a wait this long means a real queue, not just the time taken to call someone over
LATE_START_MIN = 15
DEMAND_RATIO = 1.4
SERVICE_RATIO = 1.25
BUSY_SHARE = 0.8
BIN_MIN, LAST_BIN = 5, 60


def usual_stations(rows: pd.DataFrame) -> int:
    """Stations normally open for this stage at this clinic."""
    return max(1, int(rows["active"].quantile(0.95)))


def open_stations(rows: pd.DataFrame, usual: int) -> dict[tuple[int, int], int]:
    """Stations open in each weekday and hour.

    When patients are queueing, every open station is busy. So the number busy while
    a queue exists is the number open. With no queue, assume the usual number.
    """
    queued = rows[rows["wait_min"] > QUEUED_MIN]
    start_hour = queued["started_at"].dt.hour
    busy = queued.groupby([queued["weekday"], start_hour])["active"].agg(["size", "median"])
    seen = {(int(d), int(h)): int(round(r["median"])) for (d, h), r in busy.iterrows() if r["size"] >= MIN_VISITS_PER_SLOT}
    return {(d, h): min(usual, seen.get((d, h), usual)) for d in range(7) for h in range(24)}


def arrivals_per_hour(rows: pd.DataFrame) -> float:
    """Average number of patients joining the queue in an hour that was open."""
    return float(rows.groupby(["date", "hour"]).size().mean()) if len(rows) else 0.0


def _shared_cause(rows, block_rows, slots, info):
    others = rows[~in_slots(rows, slots)]
    usual = usual_stations(rows)
    capacity = open_stations(rows, usual)
    in_block = [capacity[s] for s in slots]
    # A queue carries on after the short-staffed hours end, so look for any short hours in the block.
    short = [s for s in slots if capacity[s] < usual]
    here, elsewhere = arrivals_per_hour(block_rows), arrivals_per_hour(others)
    service_here, service_else = block_rows["service_min"].median(), others["service_min"].median()
    station = info["station"]
    evidence = [
        f"{min(in_block)} of the usual {usual} {station}s busy while patients queued.",
        f"{here:.0f} patients an hour joined the queue here, {elsewhere:.0f} at other times.",
        f"Each patient took {service_here:.0f} min to serve here, {service_else:.0f} at other times.",
    ]
    if short:
        when = describe_block(short)
        cause = {
            "key": "fewer_stations", "title": f"Too few {station}s open",
            "action": f"Keep {usual} {station}s open from {when['hours']}, {when['days']}.",
        }
        changed = {**capacity, **{s: usual for s in short}}
        scenario = f"With {usual} {station}s open"
    elif elsewhere and here >= DEMAND_RATIO * elsewhere:
        when = describe_block(slots)
        cause = {
            "key": "demand_surge", "title": "More patients than the stage can take",
            "action": f"Open one more {station} from {when['hours']} on {when['days']}, or move some walk-ins later.",
        }
        changed = {**capacity, **{s: usual + 1 for s in slots}}
        scenario = f"With {usual + 1} {station}s open"
    elif service_else and service_here >= SERVICE_RATIO * service_else:
        cause = {
            "key": "slower_service", "title": "Each patient takes longer here",
            "action": f"Watch a session at the {station} in this slot to see which step takes longer.",
        }
        changed, scenario = None, None
    else:
        return _unclear(evidence), None

    cause["evidence"] = evidence
    if changed is None:
        return cause, None
    call_gap = float(others["wait_min"].median())
    before = replay_shared_stage(rows, capacity, call_gap)[block_rows.index]
    after = replay_shared_stage(rows, changed, call_gap)[block_rows.index]
    return cause, _replay(scenario, block_rows["wait_min"], before, after)


def _doctor_cause(rows, block_rows, slots):
    lists = rows.groupby(["date", "doctor_id"]).agg(ready=("queue_from", "min"), start=("started_at", "min"))
    first_wait = (lists["start"] - lists["ready"]).dt.total_seconds() / 60
    in_block = lists.index.isin(set(zip(block_rows["date"], block_rows["doctor_id"])))
    late_here, late_else = first_wait[in_block].median(), first_wait[~in_block].median()

    hours = block_rows.groupby(["date", "hour", "doctor_id"])["service_min"].sum()
    busy = min(1.0, float(hours.mean()) / 60)
    walk_ins = float((block_rows["booking_type"] == "walk_in").mean())
    evidence = [
        f"The first patient on these lists waited {late_here:.0f} min for the doctor to start"
        + (f", {late_else:.0f} on other lists." if (~in_block).any() else "."),
        f"Doctors spent {busy:.0%} of the hour with patients.",
        f"{walk_ins:.0%} of these patients were walk-ins.",
    ]
    # The whole list has to be replayed, because a delay early on is passed down it.
    affected = rows[pd.MultiIndex.from_frame(rows[["date", "doctor_id"]]).isin(lists.index[in_block])]
    before = replay_doctor_lists(affected, start_on_time=False)
    when = describe_block(slots)
    if late_here >= LATE_START_MIN and not late_here < 2 * late_else:
        return {
            "key": "late_start", "title": "The list starts late", "evidence": evidence,
            "action": f"Find out what holds up the first consultation on {when['days']}, or book the first patient later.",
        }, _replay("With the list starting on time", block_rows["wait_min"], before[block_rows.index],
                   replay_doctor_lists(affected, start_on_time=True)[block_rows.index])

    booked = block_rows[block_rows["booking_type"] == "scheduled"]
    if busy >= BUSY_SHARE and walk_ins > 0 and len(booked) >= MIN_VISITS_PER_SLOT:
        after = replay_doctor_lists(affected[affected["booking_type"] == "scheduled"], start_on_time=False)
        return {
            "key": "full_list", "title": "The list has no slack", "evidence": evidence,
            "action": f"Send walk-ins to another list from {when['hours']} on {when['days']}, or keep a slot free for them.",
        }, _replay("With no walk-ins on these lists (booked patients only)",
                   booked["wait_min"], before[booked.index], after[booked.index])
    return _unclear(evidence), None


def _unclear(evidence: list[str]) -> dict:
    return {
        "key": "unclear", "title": "No clear cause in the timestamps", "evidence": evidence,
        "action": "Check the visits below before changing staffing. The delay may come from a few long cases.",
    }


def _replay(scenario: str, recorded: pd.Series, before: pd.Series, after: pd.Series) -> dict:
    return {
        "scenario": scenario, "visits": int(len(recorded)),
        "recorded": round(float(recorded.median()), 1),
        "baseline": round(float(before.median()), 1),
        "changed": round(float(after.median()), 1),
    }


def distribution(waits: pd.Series) -> list[dict]:
    bins = []
    for low in range(0, LAST_BIN + 1, BIN_MIN):
        last = low == LAST_BIN
        inside = (waits >= low) & (waits < low + BIN_MIN) if not last else waits >= low
        bins.append({"from": low, "to": None if last else low + BIN_MIN, "visits": int(inside.sum())})
    return bins


PARTS = [
    ("Waiting for registration", "arrived_at", "registration_started_at", True),
    ("Registration", "registration_started_at", "registration_ended_at", False),
    ("Waiting for vitals", "registration_ended_at", "vitals_started_at", True),
    ("Vitals", "vitals_started_at", "vitals_ended_at", False),
    ("Waiting for the doctor", "vitals_ended_at", "consult_started_at", True),
]


def time_parts(ds: Dataset, here: pd.DataFrame, others: pd.DataFrame) -> list[dict]:
    """Average minutes in each part of check-in to doctor. The parts add up to the average wait."""
    visits = ds.visits.set_index("appointment_id")
    parts = []
    for label, start, end, waiting in PARTS:
        minutes = (visits[end] - visits[start]).dt.total_seconds() / 60
        parts.append({
            "label": label, "waiting": waiting,
            "here": round(float(minutes.loc[here["appointment_id"]].mean()), 1),
            "usual": round(float(minutes.loc[others["appointment_id"]].mean()), 1) if len(others) else None,
        })
    return parts


def slot_detail(ds: Dataset, clinic: str, stage: str, weekday: int, hour: int,
                filters: Filters, targets: dict) -> dict | None:
    """Everything the side panel shows for one slot. None if nobody was in the queue then."""
    target, info = targets[stage], STAGES.get(stage, {"label": KPI_LABEL})
    # Queues are shared across departments, so staffing is judged on everyone in the queue.
    # The department filter only separates doctors, who each have their own list.
    in_stage = ds.waits[(ds.waits["clinic_id"] == clinic) & (ds.waits["stage"] == stage)]
    period = Filters(filters.department if stage == "doctor" else None, None, filters.first_day, filters.last_day)
    queue = period.apply(in_stage)
    shown = filters.apply(in_stage)
    here = shown[(shown["weekday"] == weekday) & (shown["hour"] == hour)]
    if here.empty:
        return None

    table = slot_table(shown, target)
    flagged = {(int(r.weekday), int(r.hour)) for r in table[table["flagged"]].itertuples()}
    block = next((b for b in connected_blocks(flagged) if (weekday, hour) in b), None)

    cause = replay = None
    if block and stage != KPI:
        block_rows = queue[in_slots(queue, block)]
        cause, replay = (_doctor_cause(queue, block_rows, block) if stage == "doctor"
                         else _shared_cause(queue, block_rows, block, info))

    weekly = here.groupby("date")["wait_min"].agg(["size", "median"]).reset_index()
    left = ds.visits[(ds.visits["clinic_id"] == clinic) & ds.visits["consult_started_at"].isna()]
    left = filters.apply(left)
    left = left[(left["vitals_ended_at"].dt.day_of_week == weekday) & (left["vitals_ended_at"].dt.hour == hour)]
    longest = here.sort_values("wait_min", ascending=False)
    rest = shown.drop(here.index)["wait_min"]
    return {
        "clinic": ds.clinics[clinic], "stage": stage, "stage_label": info["label"],
        "weekday": weekday, "day": WEEKDAYS[weekday], "hour": hour, "target": target,
        "enough": len(here) >= MIN_VISITS_PER_SLOT,
        **wait_stats(here["wait_min"], target),
        "usual_median": round(float(rest.median()), 1) if len(rest) else None,
        "left_before_seen": int(len(left)) if stage == "doctor" else None,
        "distribution": distribution(here["wait_min"]),
        "by_date": [
            {"date": d.date().isoformat(), "visits": int(n), "median": round(float(m), 1)}
            for d, n, m in weekly.itertuples(index=False)],
        "block": describe_block(block) if block else None,
        "parts": time_parts(ds, here, shown.drop(here.index)) if stage == KPI else None,
        "cause": cause, "replay": replay,
        "visits_list": [
            {"appointment_id": r.appointment_id, "date": r.date.date().isoformat(), "department": r.department,
             "doctor_id": r.doctor_id, "booking_type": r.booking_type,
             "queued_at": r.queue_from.strftime("%H:%M"), "started_at": r.started_at.strftime("%H:%M"),
             "wait_min": round(r.wait_min, 1)}
            for r in longest.itertuples()],
    }
