import numpy as np
import pytest

from app.board import Filters, ranked_delays
from app.config import DEFAULT_TARGETS
from app.explain import slot_detail
from app.replay import serve_with_stations


def worst_at(ds, clinic):
    d = next(d for d in ranked_delays(ds, Filters(), DEFAULT_TARGETS) if d["clinic_id"] == clinic)
    return slot_detail(ds, clinic, d["stage"], d["worst_slot"]["weekday"], d["worst_slot"]["hour"],
                       Filters(department=d["department"]), DEFAULT_TARGETS)


def test_the_cause_found_is_the_cause_planted(ds, truth):
    for planted in truth["planted_bottlenecks"]:
        assert worst_at(ds, planted["clinic_id"])["cause"]["key"] == planted["cause"], planted["id"]


@pytest.mark.parametrize("clinic", ["AIR", "HAR", "OLD", "UNI"])
def test_replay_reproduces_the_recorded_wait_before_changing_anything(ds, clinic):
    r = worst_at(ds, clinic)["replay"]
    assert abs(r["baseline"] - r["recorded"]) <= max(2, 0.15 * r["recorded"])
    assert r["changed"] < r["baseline"]


def test_one_station_queue_by_hand():
    # Arrive at 0, 1 and 2 min. Each takes 5 min. One station: start at 0, 5 and 10.
    started = serve_with_stations(np.array([0.0, 60, 120]), np.array([300.0] * 3), {0: 1})
    assert started.tolist() == [0, 300, 600]


def test_two_station_queue_by_hand():
    started = serve_with_stations(np.array([0.0, 60, 120]), np.array([300.0] * 3), {0: 2})
    assert started.tolist() == [0, 60, 300]


def test_second_station_only_helps_once_it_opens():
    # The second station opens at 01:00. The third patient would otherwise start at 100 min.
    started = serve_with_stations(np.array([0.0, 60, 120]), np.array([3000.0] * 3), {0: 1, 1: 2, 2: 2, 3: 2})
    assert started.tolist() == [0, 3000, 3600]


def test_a_slot_within_target_gets_no_cause(ds):
    detail = slot_detail(ds, "HAR", "checkout", 1, 10, Filters(), DEFAULT_TARGETS)
    assert detail["median"] <= detail["target"]
    assert detail["cause"] is None and detail["replay"] is None


def test_panel_numbers_agree_with_each_other(ds):
    detail = worst_at(ds, "AIR")
    assert sum(b["visits"] for b in detail["distribution"]) == detail["visits"] == len(detail["visits_list"])
    assert sum(d["visits"] for d in detail["by_date"]) == detail["visits"]
    over = sum(v["wait_min"] > detail["target"] for v in detail["visits_list"]) / detail["visits"]
    assert abs(over - detail["over_target"]) < 0.02
