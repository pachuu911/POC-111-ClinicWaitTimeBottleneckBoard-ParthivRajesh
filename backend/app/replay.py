"""What-if replay: run the recorded patients through the queue again with one thing changed.

Every patient keeps their recorded arrival and service time. Only the staffing, the
start time or the patient list changes, so any difference comes from that change alone.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

HOUR = 3600.0


def _seconds(times: pd.Series, day: pd.Timestamp) -> np.ndarray:
    return (times - day).dt.total_seconds().to_numpy()


def serve_with_stations(ready: np.ndarray, service: np.ndarray, capacity: dict[int, int]) -> np.ndarray:
    """First come, first served. `capacity` is the number of open stations in each hour."""
    free = [0.0] * max(capacity.values())
    started = np.zeros(len(ready))
    for i in np.argsort(ready, kind="stable"):
        best = None
        for s, available_from in enumerate(free):
            t = max(ready[i], available_from)
            while s >= capacity.get(int(t // HOUR), 1) and t < 24 * HOUR:
                t = (t // HOUR + 1) * HOUR  # this station opens again at the next full hour
            if best is None or t < best[0]:
                best = (t, s)
        started[i] = best[0]
        free[best[1]] = best[0] + service[i]
    return started


def replay_shared_stage(rows: pd.DataFrame, capacity: dict[tuple[int, int], int], call_gap_min: float) -> pd.Series:
    """Replayed waits in minutes for a shared stage (registration, vitals or checkout)."""
    waits = pd.Series(np.nan, index=rows.index)
    for day, g in rows.groupby("date"):
        ready = _seconds(g["queue_from"], day)
        by_hour = {h: c for (d, h), c in capacity.items() if d == day.weekday()}
        started = serve_with_stations(ready + call_gap_min * 60, g["service_min"].to_numpy() * 60, by_hour)
        waits.loc[g.index] = (started - ready) / 60
    return waits


def replay_doctor_lists(rows: pd.DataFrame, start_on_time: bool) -> pd.Series:
    """Replayed waits in minutes for doctors, each working through one list in recorded order."""
    waits = pd.Series(np.nan, index=rows.index)
    for (day, _), g in rows.groupby(["date", "doctor_id"]):
        g = g.sort_values("started_at")
        ready, queued = _seconds(g["ready_at"], day), _seconds(g["queue_from"], day)
        started = _seconds(g["started_at"], day)
        service = g["service_min"].to_numpy() * 60
        # Time between patients on this list when the next one was already waiting.
        gaps = (started[1:] - (started[:-1] + service[:-1]))[ready[1:] <= started[:-1] + service[:-1]]
        gap = float(np.median(gaps)) if len(gaps) else 60.0
        free = queued.min() if start_on_time else started[0]
        for i, index in enumerate(g.index):
            begin = max(ready[i], free)
            waits.loc[index] = max(0.0, begin - queued[i]) / 60
            free = begin + service[i] + gap
    return waits
