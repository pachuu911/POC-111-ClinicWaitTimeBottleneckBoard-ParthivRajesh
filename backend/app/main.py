"""HTTP API for the clinic wait-time board."""

from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import date
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .board import Filters, clinic_board, ranked_delays
from .config import ALLOWED_ORIGINS, DEFAULT_TARGETS, HOURS, KPI, KPI_LABEL, MIN_VISITS_PER_SLOT, STAGES, TARGET_RANGE, WEEKDAYS
from .data_loader import Dataset, FixtureError, load
from .explain import distribution, slot_detail

StageName = Literal["arrival", "registration", "vitals", "doctor", "checkout"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # A missing or damaged fixture must not stop the server: /api/health reports it instead.
    app.state.dataset, app.state.error = None, None
    try:
        app.state.dataset = load()
    except FixtureError as err:
        app.state.error = str(err)
    yield


app = FastAPI(title="Clinic Wait-Time Bottleneck Board API", version="1.0.0", lifespan=lifespan)
if ALLOWED_ORIGINS:
    app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["GET"])


def dataset(request: Request) -> Dataset:
    if request.app.state.dataset is None:
        raise HTTPException(503, request.app.state.error)
    return request.app.state.dataset


def filters(
    ds: Annotated[Dataset, Depends(dataset)],
    department: str | None = None,
    booking: Literal["scheduled", "walk_in"] | None = None,
    first_day: date | None = None,
    last_day: date | None = None,
) -> Filters:
    if department and department not in set(ds.appointments["department"]):
        raise HTTPException(422, f"Unknown department: {department}")
    if first_day and last_day and first_day > last_day:
        raise HTTPException(422, "first_day must not be after last_day")
    return Filters(department, booking, first_day, last_day)


Minutes = Annotated[int, Query(ge=TARGET_RANGE[0], le=TARGET_RANGE[1])]


def targets(
    target_arrival: Minutes = DEFAULT_TARGETS[KPI],
    target_registration: Minutes = DEFAULT_TARGETS["registration"],
    target_vitals: Minutes = DEFAULT_TARGETS["vitals"],
    target_doctor: Minutes = DEFAULT_TARGETS["doctor"],
    target_checkout: Minutes = DEFAULT_TARGETS["checkout"],
) -> dict:
    return {KPI: target_arrival, "registration": target_registration, "vitals": target_vitals,
            "doctor": target_doctor, "checkout": target_checkout}


def known_clinic(ds: Annotated[Dataset, Depends(dataset)], clinic: str) -> str:
    if clinic not in ds.clinics:
        raise HTTPException(404, f"Unknown clinic: {clinic}")
    return clinic


Data = Annotated[Dataset, Depends(dataset)]
FilterSet = Annotated[Filters, Depends(filters)]
Targets = Annotated[dict, Depends(targets)]
Clinic = Annotated[str, Depends(known_clinic)]


@app.get("/api/health")
def health(request: Request):
    state = request.app.state
    if state.dataset is None:
        return JSONResponse({"status": "error", "detail": state.error}, status_code=503)
    return {"status": "ok", "visits_loaded": len(state.dataset.visits)}


@app.get("/api/meta")
def meta(ds: Data):
    days = ds.visits["date"]
    weeks = sorted({d.to_period("W-SUN").start_time.date().isoformat() for d in days.unique()})
    departments = ds.appointments.groupby("clinic_id")["department"].unique()
    return {
        "clinics": [{"id": k, "name": v, "departments": sorted(departments[k])} for k, v in ds.clinics.items()],
        "stages": [{"id": KPI, "label": KPI_LABEL}] + [{"id": k, "label": v["label"]} for k, v in STAGES.items()],
        "weekdays": WEEKDAYS, "hours": HOURS,
        "first_day": days.min().date().isoformat(), "last_day": days.max().date().isoformat(), "weeks": weeks,
        "default_targets": DEFAULT_TARGETS, "target_range": TARGET_RANGE,
        "min_visits_per_slot": MIN_VISITS_PER_SLOT, "quality": ds.quality,
    }


@app.get("/api/board")
def board(ds: Data, clinic: Clinic, chosen: FilterSet, goal: Targets):
    overall, *stages = clinic_board(ds, clinic, chosen, goal)
    rows = chosen.apply(ds.waits[(ds.waits["clinic_id"] == clinic) & (ds.waits["stage"] == KPI)])
    overall["distribution"] = distribution(rows["wait_min"])
    return {"clinic_id": clinic, "clinic": ds.clinics[clinic], "overall": overall, "stages": stages}


@app.get("/api/delays")
def delays(ds: Data, chosen: FilterSet, goal: Targets):
    return {"delays": ranked_delays(ds, chosen, goal)}


@app.get("/api/slot")
def slot(ds: Data, clinic: Clinic, stage: StageName, chosen: FilterSet, goal: Targets,
         weekday: Annotated[int, Query(ge=0, le=5)], hour: Annotated[int, Query(ge=8, le=20)]):
    detail = slot_detail(ds, clinic, stage, weekday, hour, chosen, goal)
    if detail is None:
        raise HTTPException(404, "No visits in this slot with the current filters")
    return detail
