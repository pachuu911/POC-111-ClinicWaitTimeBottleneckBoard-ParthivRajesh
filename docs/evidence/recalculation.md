# Independent recalculation

The main measure and four slots were recalculated straight from the CSV files with separate code that does not use pandas or any project module.

| Slot | Recalculated | Shown by the app |
|---|---|---|
| Airport Road, check-in to doctor, all slots | 4,317 visits, median 26.8 min | 4,317 visits, 27 |
| Airport Road, vitals, Mon 10:00 | 73 visits, median 31.9 min | 73 visits, 32 |
| University, registration, Sat 10:00 | 119 visits, median 32.1 min | 119 visits, 32 |
| Old Town, checkout, Mon 19:00 | 71 visits, median 36.6 min | 71 visits, 37 |
| Harbour, Orthopaedics, doctor, Mon 08:00 | 13 visits, median 31.4 min | 13 visits, 31 |

It also kept 17,576 consultation rows, the same number as the app.
