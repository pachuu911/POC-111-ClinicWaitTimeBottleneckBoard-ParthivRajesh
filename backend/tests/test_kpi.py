"""The catalog acceptance check for POC-111."""

import shutil

import pandas as pd

from app.board import Filters
from app.config import DEFAULT_TARGETS, FIXTURES, KPI
from app.data_loader import load
from app.explain import slot_detail


def edited(tmp_path, times):
    """The fixture with one known visit's times replaced."""
    for f in FIXTURES.glob("*.csv"):
        shutil.copy(f, tmp_path)
    cons = pd.read_csv(tmp_path / "consultations.csv", dtype=str)
    row = cons.index[cons["appointment_id"] == "APT-000003"][0]
    for column, clock in times.items():
        cons.loc[row, column] = f"2026-11-02 {clock}:00"
    cons.to_csv(tmp_path / "consultations.csv", index=False)
    return load(tmp_path)


ORDER = ["check_in_at", "registration_started_at", "registration_ended_at", "vitals_started_at", "vitals_ended_at",
         "consultation_start_at", "consultation_end_at", "checkout_started_at", "end_at"]


def test_checked_in_0910_and_seen_0940_contributes_30_minutes(tmp_path):
    ds = edited(tmp_path, dict(zip(ORDER, ["09:10", "09:12", "09:16", "09:20", "09:25", "09:40", "09:55", "09:57", "10:00"])))
    row = ds.waits[(ds.waits["appointment_id"] == "APT-000003") & (ds.waits["stage"] == KPI)].iloc[0]
    assert row["wait_min"] == 30
    assert row["hour"] == 9


def test_a_negative_interval_is_excluded_and_counted(ds, tmp_path):
    before = ds.quality["excluded_by_reason"]["negative_wait"]
    changed = edited(tmp_path, {"check_in_at": "09:50", "consultation_start_at": "09:40"})
    assert changed.quality["excluded_by_reason"]["negative_wait"] == before + 1
    assert "APT-000003" not in set(changed.waits["appointment_id"])


def test_kpi_is_median_and_p90_of_check_in_to_consultation(client):
    visits = pd.read_csv(FIXTURES / "consultations.csv").drop_duplicates("consultation_id")
    appts = pd.read_csv(FIXTURES / "appointments.csv").set_index("appointment_id")
    visits = visits[visits["appointment_id"].map(appts["facility_id"]) == "AIR"]
    visits = visits[visits[ORDER].notna().all(axis=1)]
    times = visits[ORDER].apply(pd.to_datetime)
    times = times[times.apply(lambda r: r.is_monotonic_increasing, axis=1)]
    wait = (times["consultation_start_at"] - times["check_in_at"]).dt.total_seconds() / 60
    overall = client.get("/api/board", params={"clinic": "AIR"}).json()["overall"]
    assert overall["summary"]["visits"] == len(wait) == sum(b["visits"] for b in overall["distribution"])
    assert overall["summary"]["median"] == round(wait.median(), 1)
    assert overall["summary"]["p90"] == round(wait.quantile(0.9), 1)


def test_the_parts_add_up_to_the_average_wait(ds):
    detail = slot_detail(ds, "AIR", KPI, 0, 10, Filters(), DEFAULT_TARGETS)
    average = sum(v["wait_min"] for v in detail["visits_list"]) / detail["visits"]
    assert abs(sum(p["here"] for p in detail["parts"]) - average) < 0.3
