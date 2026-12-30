"""Read the fixture, set aside records that cannot be trusted, and compute waits.

Output is one tidy table, `waits`, with one row per visit per stage reached.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from .config import FIXTURES, KPI, STAGES

APPOINTMENT_COLUMNS = {
    "appointment_id", "clinic_id", "department", "doctor_id",
    "booking_type", "visit_type", "scheduled_at", "status",
}
# SYN01 field names, and what the code calls them.
SYN01_NAMES = {
    "facility_id": "clinic_id", "facility_name": "clinic_name", "service": "department",
    "slot_start": "scheduled_at", "check_in_at": "arrived_at", "consultation_start_at": "consult_started_at",
    "consultation_end_at": "consult_ended_at", "end_at": "checkout_ended_at",
}
TIME_COLUMNS = [
    "arrived_at", "registration_started_at", "registration_ended_at", "vitals_started_at",
    "vitals_ended_at", "consult_started_at", "consult_ended_at", "checkout_started_at", "checkout_ended_at",
]


class FixtureError(RuntimeError):
    """The fixture is missing or does not have the expected shape."""


@dataclass
class Dataset:
    clinics: dict[str, str]
    appointments: pd.DataFrame
    visits: pd.DataFrame  # one row per attended visit that passed validation
    waits: pd.DataFrame  # one row per visit per stage
    quality: dict


def _read(path: Path, required: set[str], dates: list[str]) -> pd.DataFrame:
    if not path.exists():
        raise FixtureError(f"{path.name} is missing. Run: python data/generate_fixture.py")
    df = pd.read_csv(path, dtype=str).rename(columns=SYN01_NAMES)
    missing = required - set(df.columns)
    if missing:
        raise FixtureError(f"{path.name} is missing columns: {', '.join(sorted(missing))}")
    for col in dates:
        df[col] = pd.to_datetime(df[col], format="%Y-%m-%d %H:%M:%S", errors="coerce")
    return df


def validate(cons: pd.DataFrame, appts: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Return the usable consultation rows and a count of what was set aside, by reason."""
    rows_read = len(cons)
    duplicate = cons.duplicated("consultation_id")
    cons = cons[~duplicate]

    unknown = ~cons["appointment_id"].isin(appts["appointment_id"])
    cons = cons[~unknown]

    # Someone who left before the doctor legitimately has no later timestamps.
    status = cons["appointment_id"].map(appts.set_index("appointment_id")["status"])
    needed = pd.DataFrame(True, index=cons.index, columns=TIME_COLUMNS)
    needed.loc[status == "left_before_seen", TIME_COLUMNS[5:]] = False
    missing = (cons[TIME_COLUMNS].isna() & needed).any(axis=1)

    # Each timestamp must be no earlier than the one before it.
    values = cons[TIME_COLUMNS]
    out_of_order = (values.diff(axis=1).iloc[:, 1:] < pd.Timedelta(0)).any(axis=1) & ~missing

    negative = cons["consult_started_at"] < cons["arrived_at"]
    out_of_order |= negative

    good = cons[~missing & ~out_of_order].copy()
    excluded = {
        "duplicate_rows": int(duplicate.sum()),
        "unknown_appointment": int(unknown.sum()),
        "missing_timestamp": int(missing.sum()),
        "negative_wait": int((negative & ~missing).sum()),
        "timestamps_out_of_order": int((out_of_order & ~negative & ~missing).sum()),
    }
    return good, {
        "rows_read": rows_read,
        "rows_used": len(good),
        "rows_excluded": sum(excluded.values()),
        "excluded_by_reason": excluded,
    }


def active_stations(df: pd.DataFrame) -> pd.Series:
    """How many stations were busy at the moment each service began, itself included."""
    result = pd.Series(0, index=df.index, dtype=int)
    for _, g in df.groupby(["clinic_id", "stage", "date"], sort=False):
        starts, ends = np.sort(g["started_at"].to_numpy()), np.sort(g["ended_at"].to_numpy())
        at = g["started_at"].to_numpy()
        busy = np.searchsorted(starts, at, side="right") - np.searchsorted(ends, at, side="right")
        result.loc[g.index] = np.maximum(busy, 1)
    return result


def build_waits(visits: pd.DataFrame) -> pd.DataFrame:
    frames = []
    keep = ["appointment_id", "clinic_id", "department", "doctor_id", "booking_type", "visit_type", "scheduled_at"]
    for stage, cols in STAGES.items():
        reached = visits[visits[cols["start"]].notna()]
        df = reached[keep].copy()
        df["stage"] = stage
        queue_from = df["ready_at"] = reached[cols["queue_from"]]
        if stage == "doctor":
            # Arriving early is not a delay: a booked patient's wait for the doctor
            # starts at the appointment time if they were ready before it.
            queue_from = queue_from.where(
                reached["scheduled_at"].isna() | (queue_from > reached["scheduled_at"]), reached["scheduled_at"]
            )
        df["queue_from"] = queue_from
        df["started_at"] = reached[cols["start"]]
        df["ended_at"] = reached[cols["end"]]
        # Called in ahead of the appointment time counts as no wait, not a negative one.
        df["wait_min"] = ((df["started_at"] - df["queue_from"]).dt.total_seconds() / 60).clip(lower=0)
        df["service_min"] = (df["ended_at"] - df["started_at"]).dt.total_seconds() / 60
        frames.append(df)
    seen = visits[visits["consult_started_at"].notna()]
    whole = seen[keep].copy()
    whole["stage"] = KPI
    whole["queue_from"] = whole["ready_at"] = seen["arrived_at"]
    whole["started_at"], whole["ended_at"] = seen["consult_started_at"], seen["consult_ended_at"]
    whole["wait_min"] = (whole["started_at"] - whole["queue_from"]).dt.total_seconds() / 60
    whole["service_min"] = (whole["ended_at"] - whole["started_at"]).dt.total_seconds() / 60
    frames.append(whole)
    waits = pd.concat(frames, ignore_index=True)
    waits["date"] = waits["queue_from"].dt.normalize()
    waits["weekday"] = waits["queue_from"].dt.day_of_week
    waits["hour"] = waits["queue_from"].dt.hour.clip(lower=8, upper=20)
    waits["active"] = active_stations(waits)
    return waits


def load(folder: Path = FIXTURES) -> Dataset:
    clinics = _read(folder / "clinics.csv", {"clinic_id", "clinic_name"}, [])
    appts = _read(folder / "appointments.csv", APPOINTMENT_COLUMNS, ["scheduled_at"])
    cons = _read(folder / "consultations.csv", {"consultation_id", "appointment_id", *TIME_COLUMNS}, TIME_COLUMNS)
    good, quality = validate(cons, appts)
    visits = good.merge(appts, on="appointment_id", how="left", validate="one_to_one")
    visits["date"] = visits["arrived_at"].dt.normalize()
    return Dataset(
        clinics=dict(zip(clinics["clinic_id"], clinics["clinic_name"])),
        appointments=appts, visits=visits, waits=build_waits(visits), quality=quality,
    )
