# Source data

**Source:** SYN01, a synthetic fixture generated locally by `data/generate_fixture.py`. No external data, API or real record is used.

## Match with the SYN01 specification

| SYN01 fields | File |
|---|---|
| appointment_id, facility_id, service, slot_start, status | `appointments.csv` |
| check_in_at, consultation_start_at, end_at | `consultations.csv` |

The extra columns split a visit into registration, vitals, consultation and checkout. They are needed to explain delays. The specification's test cases are present: cancellations, no-shows, filters with no matching visits, and out-of-order timestamps. The clinics are a fictional UAE network, as the catalog asks.

## Files

| File | Rows | Columns |
|---|---|---|
| `clinics.csv` | 4 | facility_id, facility_name |
| `appointments.csv` | 19,804 | appointment_id, facility_id, service, doctor_id, booking_type, visit_type, slot_start, status |
| `consultations.csv` | 17,678 | consultation_id, appointment_id, check_in_at, start and end of registration, vitals and consultation, checkout_started_at, end_at |
| `fixture_truth.json` | | The planted problems. Only the tests read it. |

The records cover 2 November to 12 December 2026, Monday to Saturday, with 2 and 3 December closed. The seed is fixed, so the generator always writes the same files.

## How the waits are made

The generator does not draw waits at random. It simulates patients arriving and each station serving them in order. Waits come from arrivals and staffing, as they would in a clinic. Four problems are planted:

| Clinic | Problem | Found by the app |
|---|---|---|
| Airport Road | One vitals station instead of two, 09:00 to 12:00 daily | Yes, too few vitals stations open |
| Harbour | Orthopaedics starts 35 to 50 minutes late, Monday and Wednesday | Yes, the list starts late |
| Old Town | One checkout desk instead of two from 17:00, Monday to Thursday | Yes, too few checkout desks open |
| University | Walk-in surge on Saturday mornings | Yes, more patients than the stage can take |

## Validation

102 consultation rows are damaged on purpose, and the loader sets all of them aside:

| Problem | Rows |
|---|---|
| Consultation end missing | 45 |
| Vitals start and end swapped | 30 |
| Check-in later than the consultation, so the wait is negative | 12 |
| Exported twice | 15 |

17,576 rows are used. The About box in the app shows these counts.
