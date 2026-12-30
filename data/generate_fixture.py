"""Generate the synthetic clinic fixture used by the board.

Every record here is made up. No real patient, doctor or clinic is described.

The generator runs a small queue simulation rather than drawing waits at random:
patients arrive, and each station (registration, vitals, doctor, checkout) serves
them in order with a limited number of staff. Waits are therefore a *result* of
arrivals and staffing, which is what makes bottleneck detection meaningful.

Four bottlenecks are planted on purpose and written to fixture_truth.json. The API
never reads that file. Only the tests do, to check that the analytics find them.

Run:  python data/generate_fixture.py            (standard library only)
"""

from __future__ import annotations

import csv
import json
import math
import random
from datetime import date, datetime, timedelta
from pathlib import Path

SEED = 111
START = date(2026, 11, 2)  # a Monday
END = date(2026, 12, 12)  # a Saturday
HOLIDAYS = {date(2026, 12, 2), date(2026, 12, 3)}  # clinics closed
OUT = Path(__file__).parent / "fixtures"

CLINICS = {
    "AIR": "Airport Road",
    "HAR": "Harbour",
    "OLD": "Old Town",
    "UNI": "University",
}
# department -> (doctors per session, median consultation minutes)
BASE_DEPARTMENTS = {
    "Family Medicine": (2, 15.0),
    "Paediatrics": (1, 14.0),
    "Orthopaedics": (1, 16.0),
}
EXTRA_DEPARTMENT = {
    "AIR": ("Dermatology", 1, 13.5),
    "HAR": ("Cardiology", 1, 16.5),
    "OLD": ("Cardiology", 1, 16.5),
    "UNI": ("Dermatology", 1, 13.5),
}
DEPT_CODE = {
    "Family Medicine": "FM",
    "Paediatrics": "PD",
    "Orthopaedics": "OR",
    "Dermatology": "DE",
    "Cardiology": "CA",
}
SLOT_MINUTES = 20
SESSIONS = {"am": (8, 13), "pm": (14, 20)}
FRIDAY_SESSIONS = {"am": (8, 12), "pm": (14, 20)}

TRUTH = [
    {
        "id": "T1", "clinic_id": "AIR", "stage": "vitals", "department": None,
        "weekdays": [0, 1, 2, 3, 4, 5], "hours": [9, 10, 11],
        "cause": "fewer_stations",
        "note": "One vitals station open instead of two, 09:00-12:00 every day.",
    },
    {
        "id": "T2", "clinic_id": "HAR", "stage": "doctor", "department": "Orthopaedics",
        "weekdays": [0, 2], "hours": [8, 9],
        "cause": "late_start",
        "note": "Morning orthopaedics list starts 35-50 minutes late on Monday and Wednesday.",
    },
    {
        "id": "T3", "clinic_id": "OLD", "stage": "checkout", "department": None,
        "weekdays": [0, 1, 2, 3], "hours": [17, 18, 19],
        "cause": "fewer_stations",
        "note": "One checkout desk open instead of two, from 17:00 Monday to Thursday.",
    },
    {
        "id": "T4", "clinic_id": "UNI", "stage": "registration", "department": None,
        "weekdays": [5], "hours": [9, 10],
        "cause": "demand_surge",
        "note": "Walk-in surge on Saturday mornings.",
    },
]


def lognormal(rng: random.Random, median: float, sigma: float) -> float:
    return median * math.exp(rng.gauss(0, sigma))


def stations(clinic: str, stage: str, weekday: int, hour: int) -> int:
    """Staffed stations for the shared stages. Two is normal; planted gaps drop to one."""
    if clinic == "AIR" and stage == "vitals" and 9 <= hour < 12:
        return 1
    if clinic == "OLD" and stage == "checkout" and hour >= 17 and weekday <= 3:
        return 1
    return 2


def run_shared_stage(ready, service, clinic, stage, weekday):
    """First-come-first-served queue. Times are minutes after midnight.

    `ready` already includes the short gap for calling a patient over, so an idle
    station still shows a small wait, as a real one would.
    """
    free = [0.0, 0.0]
    started = {}
    for pid in sorted(ready, key=lambda p: (ready[p], p)):
        best = None
        for i in range(2):
            t = max(ready[pid], free[i])
            while t < 24 * 60 and i >= stations(clinic, stage, weekday, int(t // 60)):
                t = (int(t // 60) + 1) * 60.0  # wait for this station's next staffed hour
            if t >= 24 * 60:
                continue  # this station does not reopen today
            if best is None or t < best[0]:
                best = (t, i)
        t, i = best
        started[pid] = t
        free[i] = t + service[pid]
    return started


def run_doctor(patients, session_start):
    """One doctor's list. Takes the earliest-booked patient who is ready.

    A patient who runs out of patience leaves without being seen.
    """
    queue = sorted(patients, key=lambda p: p["ready"])
    now, seen, left = session_start, {}, set()
    while queue:
        ready = [p for p in queue if p["ready"] <= now]
        gone = [p for p in ready if now - max(p["ready"], p["key"]) > p["patience"]]
        for p in gone:
            left.add(p["id"])
            queue.remove(p)
        ready = [p for p in ready if p not in gone]
        if not ready:
            if queue:
                now = max(now, min(p["ready"] for p in queue))
            continue
        p = min(ready, key=lambda q: (q["key"], q["id"]))
        seen[p["id"]] = now
        now += p["consult"] + p["turnover"]
        queue.remove(p)
    return seen, left


def simulate_day(rng, clinic, day, counter):
    weekday = day.weekday()
    sessions = FRIDAY_SESSIONS if weekday == 4 else SESSIONS
    depts = dict(BASE_DEPARTMENTS)
    name, n, med = EXTRA_DEPARTMENT[clinic]
    depts[name] = (n, med)

    visits = []
    for sess, (h0, h1) in sessions.items():
        for dept, (n_docs, median_consult) in depts.items():
            for d in range(n_docs):
                doctor = f"{clinic}-{DEPT_CODE[dept]}-{sess.upper()}{d + 1}"
                late = max(0.0, rng.gauss(2, 2))
                if clinic == "HAR" and dept == "Orthopaedics" and sess == "am" and weekday in (0, 2):
                    late = rng.uniform(35, 50)
                common = dict(dept=dept, doctor=doctor, session_start=h0 * 60 + late)
                for slot in range(h0 * 60, h1 * 60 - 10, SLOT_MINUTES):
                    if rng.random() > 0.80:
                        continue  # unbooked slot
                    r = rng.random()
                    status = "cancelled" if r < 0.04 else "no_show" if r < 0.12 else "attended"
                    visits.append(dict(common, booking="scheduled", scheduled=slot, status=status,
                                       arrive=slot - 12 + rng.gauss(0, 8), median=median_consult))
                walk_rate = 0.45 if dept in ("Family Medicine", "Paediatrics") else 0.12
                for hour in range(h0, h1 - 1):
                    if rng.random() < walk_rate:
                        visits.append(dict(common, booking="walk_in", scheduled=None, status="attended",
                                           arrive=hour * 60 + rng.uniform(0, 60), median=median_consult))
    if clinic == "UNI" and weekday == 5:  # planted Saturday surge
        docs = [v for v in visits if v["dept"] in ("Family Medicine", "Paediatrics") and "-AM" in v["doctor"]]
        for _ in range(rng.randint(24, 30)):
            base = rng.choice(docs)
            visits.append(dict(dept=base["dept"], doctor=base["doctor"], session_start=base["session_start"],
                               booking="walk_in", scheduled=None, status="attended",
                               arrive=rng.triangular(9 * 60, 11 * 60, 9.6 * 60), median=8.0))

    for v in visits:
        counter[0] += 1
        v["id"] = f"APT-{counter[0]:06d}"
        v["visit_type"] = "new" if rng.random() < (0.55 if v["booking"] == "walk_in" else 0.3) else "follow_up"

    present = {v["id"]: v for v in visits if v["status"] == "attended"}
    arrive = {k: max(7.6 * 60, v["arrive"]) for k, v in present.items()}
    reg_len = {k: lognormal(rng, 6.4 if v["visit_type"] == "new" else 4.2, 0.4) for k, v in present.items()}
    vit_len = {k: lognormal(rng, 5.4, 0.35) for k in present}
    out_len = {k: lognormal(rng, 5.1, 0.45) for k in present}

    # Gap between being ready and being called over, even when a station is free.
    call = {k: [rng.expovariate(1 / m) for m in (1.2, 2.0, 3.5, 2.0)] for k in present}
    called = lambda times, i: {k: t + call[k][i] for k, t in times.items()}

    reg = run_shared_stage(called(arrive, 0), reg_len, clinic, "registration", weekday)
    reg_end = {k: reg[k] + reg_len[k] for k in reg}
    vit = run_shared_stage(called(reg_end, 1), vit_len, clinic, "vitals", weekday)
    vit_end = {k: vit[k] + vit_len[k] for k in vit}

    seen, left = {}, set()
    by_doctor = {}
    for k, v in present.items():
        by_doctor.setdefault(v["doctor"], []).append(k)
    consult = {}
    for doctor, ids in sorted(by_doctor.items()):
        lst = []
        for k in ids:
            v = present[k]
            consult[k] = min(50.0, lognormal(rng, v["median"], 0.38))
            lst.append(dict(id=k, ready=vit_end[k] + call[k][2], consult=consult[k], turnover=rng.uniform(0.5, 2.0),
                            key=v["scheduled"] if v["scheduled"] is not None else arrive[k] + 20,
                            patience=lognormal(rng, 75, 0.35)))
        s, l = run_doctor(lst, present[ids[0]]["session_start"])
        seen.update(s)
        left |= l
    con_end = {k: seen[k] + consult[k] for k in seen}
    out = run_shared_stage(called(con_end, 3), {k: out_len[k] for k in seen}, clinic, "checkout", weekday)

    midnight = datetime.combine(day, datetime.min.time())
    ts = lambda m: "" if m is None else (midnight + timedelta(seconds=round(m * 60))).strftime("%Y-%m-%d %H:%M:%S")
    appts, cons = [], []
    for v in visits:
        k = v["id"]
        status = v["status"]
        if status == "attended":
            status = "left_before_seen" if k in left else "completed"
        appts.append([k, clinic, v["dept"], v["doctor"], v["booking"], v["visit_type"], ts(v["scheduled"]), status])
        if k in present:
            cons.append([k.replace("APT", "CON"), k, ts(arrive[k]), ts(reg[k]), ts(reg_end[k]), ts(vit[k]),
                         ts(vit_end[k]), ts(seen.get(k)), ts(con_end.get(k)), ts(out.get(k)),
                         ts(out[k] + out_len[k]) if k in out else ""])
    return appts, cons


def add_defects(rng, cons):
    """Damage a few records the way real exports do, so validation has something to catch."""
    complete = [i for i, r in enumerate(cons) if r[-1]]
    picks = rng.sample(complete, 90)
    for i in picks[:45]:
        cons[i][8] = ""  # consultation end never recorded
    for i in picks[45:75]:
        cons[i][5], cons[i][6] = cons[i][6], cons[i][5]  # vitals start and end swapped
    cons.extend(list(cons[i]) for i in picks[75:])  # exported twice


def add_negative_waits(cons, count=12):
    """Check-in typed in after the doctor had started, so check-in to consultation is negative."""
    rng = random.Random(SEED + 1)
    seen = {}
    for r in cons:
        seen[r[0]] = seen.get(r[0], 0) + 1
    clean = [r for r in cons if seen[r[0]] == 1 and all(r) and r[2:] == sorted(r[2:])]
    for r in rng.sample(clean, count):
        late = datetime.strptime(r[7], "%Y-%m-%d %H:%M:%S") + timedelta(minutes=rng.randint(5, 30))
        r[2] = late.strftime("%Y-%m-%d %H:%M:%S")


def main() -> None:
    rng = random.Random(SEED)
    counter = [0]
    appts, cons = [], []
    day = START
    while day <= END:
        if day.weekday() != 6 and day not in HOLIDAYS:
            for clinic in CLINICS:
                a, c = simulate_day(rng, clinic, day, counter)
                appts += a
                cons += c
        day += timedelta(days=1)
    add_defects(rng, cons)
    add_negative_waits(cons)

    OUT.mkdir(parents=True, exist_ok=True)

    def write(name, header, rows):
        with open(OUT / name, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(header)
            w.writerows(rows)

    write("clinics.csv", ["facility_id", "facility_name"], CLINICS.items())
    write("appointments.csv", ["appointment_id", "facility_id", "service", "doctor_id", "booking_type",
                               "visit_type", "slot_start", "status"], appts)
    write("consultations.csv", ["consultation_id", "appointment_id", "check_in_at", "registration_started_at",
                                "registration_ended_at", "vitals_started_at", "vitals_ended_at",
                                "consultation_start_at", "consultation_end_at", "checkout_started_at",
                                "end_at"], cons)
    (OUT / "fixture_truth.json").write_text(json.dumps(
        {"seed": SEED, "planted_bottlenecks": TRUTH,
         "planted_defects": {"missing_consult_end": 45, "vitals_out_of_order": 30, "duplicate_rows": 15,
                             "negative_wait": 12}},
        indent=2) + "\n", encoding="utf-8")
    print(f"{len(appts)} appointments, {len(cons)} consultation rows written to {OUT}")


if __name__ == "__main__":
    main()
