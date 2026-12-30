import pytest
from fastapi.testclient import TestClient

from app import main
from app.data_loader import FixtureError


def test_health_and_meta(client):
    assert client.get("/api/health").json()["status"] == "ok"
    meta = client.get("/api/meta").json()
    assert len(meta["clinics"]) == 4 and len(meta["weeks"]) == 6


def test_board_returns_the_four_stages_in_patient_order(client):
    stages = client.get("/api/board", params={"clinic": "AIR"}).json()["stages"]
    assert [s["stage"] for s in stages] == ["registration", "vitals", "doctor", "checkout"]


def test_board_and_panel_agree_on_the_same_slot(client):
    for clinic, stage, weekday, hour in [("AIR", "vitals", 0, 10), ("UNI", "registration", 5, 10), ("HAR", "doctor", 3, 15)]:
        board = client.get("/api/board", params={"clinic": clinic}).json()
        cells = next(s for s in board["stages"] if s["stage"] == stage)["cells"]
        cell = next(c for c in cells if (c["weekday"], c["hour"]) == (weekday, hour))
        slot = client.get("/api/slot", params=dict(clinic=clinic, stage=stage, weekday=weekday, hour=hour)).json()
        for key in ("visits", "median", "p90", "over_target"):
            assert slot[key] == cell[key]


def test_filters_change_the_numbers(client):
    def visits(**extra):
        stages = client.get("/api/board", params={"clinic": "HAR", **extra}).json()["stages"]
        return stages[2]["summary"]["visits"]
    everyone = visits()
    assert visits(booking="walk_in") + visits(booking="scheduled") == everyone
    assert visits(department="Orthopaedics") < everyone
    assert visits(first_day="2026-11-09", last_day="2026-11-14") < everyone


def test_a_department_the_clinic_does_not_have_gives_empty_stages(client):
    stages = client.get("/api/board", params={"clinic": "AIR", "department": "Cardiology"}).json()["stages"]
    assert all(s["summary"] is None and s["cells"] == [] for s in stages)


@pytest.mark.parametrize("path,params,status", [
    ("/api/board", {"clinic": "NOPE"}, 404),
    ("/api/board", {"clinic": "AIR", "department": "Astrology"}, 422),
    ("/api/board", {"clinic": "AIR", "target_vitals": 0}, 422),
    ("/api/board", {"clinic": "AIR", "first_day": "2026-12-01", "last_day": "2026-11-01"}, 422),
    ("/api/slot", {"clinic": "AIR", "stage": "parking", "weekday": 0, "hour": 9}, 422),
    ("/api/slot", {"clinic": "AIR", "stage": "vitals", "weekday": 6, "hour": 9}, 422),
])
def test_bad_requests_are_refused(client, path, params, status):
    assert client.get(path, params=params).status_code == status


def test_a_missing_fixture_is_reported_and_does_not_crash_the_server(monkeypatch):
    def fail():
        raise FixtureError("consultations.csv is missing.")
    # Starting the app again replaces its shared data, so put the original back afterwards.
    monkeypatch.setattr(main.app, "state", type(main.app.state)())
    monkeypatch.setattr(main, "load", fail)
    with TestClient(main.app) as c:
        assert c.get("/api/health").status_code == 503
        assert "consultations.csv" in c.get("/api/meta").json()["detail"]
