import shutil

import pandas as pd
import pytest

from app.config import FIXTURES
from app.data_loader import FixtureError, load


def test_every_planted_defect_is_set_aside(ds, truth):
    planted = truth["planted_defects"]
    assert ds.quality["excluded_by_reason"] == {
        "duplicate_rows": planted["duplicate_rows"],
        "unknown_appointment": 0,
        "negative_wait": planted["negative_wait"],
        "missing_timestamp": planted["missing_consult_end"],
        "timestamps_out_of_order": planted["vitals_out_of_order"],
    }
    assert ds.quality["rows_read"] == ds.quality["rows_used"] + ds.quality["rows_excluded"]


def test_waits_are_never_negative_and_service_always_takes_time(ds):
    assert (ds.waits["wait_min"] >= 0).all()
    assert (ds.waits["service_min"] > 0).all()


def test_patients_who_left_have_no_doctor_wait(ds):
    left = ds.visits.loc[ds.visits["status"] == "left_before_seen", "appointment_id"]
    assert len(left) > 0
    assert not ds.waits.query("stage == 'doctor'")["appointment_id"].isin(left).any()


def test_arriving_early_does_not_count_as_waiting_for_the_doctor(ds):
    booked = ds.waits.query("stage == 'doctor' and booking_type == 'scheduled'")
    assert (booked["queue_from"] >= booked["scheduled_at"]).all()


def test_missing_file_says_how_to_fix_it(tmp_path):
    with pytest.raises(FixtureError, match="generate_fixture.py"):
        load(tmp_path)


def test_missing_column_is_named(tmp_path):
    for f in FIXTURES.glob("*.csv"):
        shutil.copy(f, tmp_path)
    broken = pd.read_csv(tmp_path / "consultations.csv", dtype=str).drop(columns="vitals_started_at")
    broken.to_csv(tmp_path / "consultations.csv", index=False)
    with pytest.raises(FixtureError, match="vitals_started_at"):
        load(tmp_path)
