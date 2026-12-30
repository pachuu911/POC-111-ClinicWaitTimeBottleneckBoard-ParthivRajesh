"""Stage definitions, default targets, file locations and environment settings."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(os.getenv("FIXTURE_DIR", ROOT / "data" / "fixtures"))

# Only needed if a browser calls this API directly. The web app calls it server-side.
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]

# The patient journey, in order. A stage is "waiting for X", then "being served by X".
#   queue_from : the timestamp at which the wait begins
#   start / end: the timestamps at which service begins and ends
STAGES = {
    "registration": {
        "label": "Registration", "station": "registration desk",
        "queue_from": "arrived_at", "start": "registration_started_at", "end": "registration_ended_at",
    },
    "vitals": {
        "label": "Vitals", "station": "vitals station",
        "queue_from": "registration_ended_at", "start": "vitals_started_at", "end": "vitals_ended_at",
    },
    "doctor": {
        "label": "Doctor", "station": "doctor",
        "queue_from": "vitals_ended_at", "start": "consult_started_at", "end": "consult_ended_at",
    },
    "checkout": {
        "label": "Checkout", "station": "checkout desk",
        "queue_from": "consult_ended_at", "start": "checkout_started_at", "end": "checkout_ended_at",
    },
}

# Default waiting targets in minutes. These are planning assumptions for the demo,
# not an official benchmark. The user can change them on the board.
# The headline measure: check-in to the start of the consultation. It spans several
# stages, so it is reported beside them and never ranked against them.
KPI = "arrival"
KPI_LABEL = "Check-in to doctor"

DEFAULT_TARGETS = {KPI: 30, "registration": 5, "vitals": 10, "doctor": 15, "checkout": 10}
TARGET_RANGE = (1, 60)

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
HOURS = list(range(8, 21))

# A weekday-and-hour slot needs at least this many visits before it can be flagged.
MIN_VISITS_PER_SLOT = 8
