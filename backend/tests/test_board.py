import pandas as pd

from app.board import Filters, connected_blocks, describe_block, ranked_delays, slot_table
from app.config import DEFAULT_TARGETS


def make(waits, weekday=0, hour=9):
    return pd.DataFrame({"weekday": weekday, "hour": hour, "wait_min": waits})


def test_slot_numbers_match_a_hand_calculation():
    row = slot_table(make([2, 4, 6, 8, 10, 12, 14, 16]), target=10).iloc[0]
    assert row["visits"] == 8
    assert row["median"] == 9
    assert row["over_target"] == 3 / 8  # 12, 14 and 16. Exactly on target is not over.
    assert row["minutes_over"] == 2 + 4 + 6
    assert not row["flagged"]


def test_a_slot_needs_enough_visits_to_be_flagged():
    assert not slot_table(make([30] * 7), target=10).iloc[0]["flagged"]
    assert slot_table(make([30] * 8), target=10).iloc[0]["flagged"]


def test_touching_slots_and_repeat_start_times_become_one_problem():
    assert connected_blocks({(0, 9), (0, 10), (1, 10)}) == [[(0, 9), (0, 10), (1, 10)]]
    assert connected_blocks({(0, 8), (0, 9), (2, 8)}) == [[(0, 8), (0, 9), (2, 8)]]
    assert len(connected_blocks({(0, 9), (3, 15)})) == 2


def test_block_wording():
    assert describe_block([(0, 8), (0, 9), (2, 8)])["days"] == "Mon and Wed"
    assert describe_block([(d, 9) for d in range(6)])["days"] == "Mon to Sat"
    assert describe_block([(5, 9), (5, 11)])["hours"] == "09:00 to 12:00"


def test_every_planted_bottleneck_is_the_worst_delay_at_its_clinic(ds, truth):
    delays = ranked_delays(ds, Filters(), DEFAULT_TARGETS)
    for planted in truth["planted_bottlenecks"]:
        worst = next(d for d in delays if d["clinic_id"] == planted["clinic_id"])
        assert (worst["stage"], worst["department"]) == (planted["stage"], planted["department"]), planted["id"]
        found = {(s["weekday"], s["hour"]) for s in worst["slots"]}
        expected = {(d, h) for d in planted["weekdays"] for h in planted["hours"]}
        assert len(found & expected) / len(expected) >= 0.75, planted["id"]


def test_a_looser_target_never_adds_delays(ds):
    strict = ranked_delays(ds, Filters(), DEFAULT_TARGETS)
    loose = ranked_delays(ds, Filters(), {k: v * 2 for k, v in DEFAULT_TARGETS.items()})
    assert sum(len(d["slots"]) for d in loose) < sum(len(d["slots"]) for d in strict)
