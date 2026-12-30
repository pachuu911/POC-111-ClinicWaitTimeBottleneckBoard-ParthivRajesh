# Functional UAT checklist

Clinic Wait-Time Bottleneck Board, POC-111, Real Rails Batch 7, Parthiv Rajesh (@pachuu911)

**Status: PENDING.** All automated tests passed on version 1.1.0. Parthiv still needs to run each case and fill in the last column. Do not record PASS until that and the reviewer's approval are done.

The IDs match the tests in `frontend/tests/uat.spec.ts`. Full output: [test-run.txt](evidence/test-run.txt).

| ID | Do this | Expect this | Automated | Parthiv |
|---|---|---|---|---|
| U01 | Open the app with the browser console showing | Infocreon Internship title, four stages, no console errors | Pass | Pass |
| U02 | Choose each clinic, then See why | Airport Road: too few vitals stations. Harbour: the list starts late. Old Town: too few checkout desks. University: more patients than the stage can take. | Pass | Pass |
| U03 | Click Vitals, Wed 11:00, then another slot, then X | The panel opens on 30 min, changes to the new slot, then closes | Pass | Pass |
| U04 | Change each filter, then Reset | The board changes each time and returns to where it was | Pass | Pass |
| U05 | At Airport Road, raise the vitals target to 20 | Mon 09:00 (16) clears, Mon 10:00 (32) stays | Pass | Pass |
| U06 | At Harbour, click Doctor, Mon 08:00, then Show only Orthopaedics | A hidden delay is explained, then the slot shows 31 | Pass | Pass |
| U07 | At Harbour choose Cardiology, then switch to Airport Road | A message says there is no Cardiology clinic and offers all departments | Pass | Pass |
| U08 | Click Show all, then Old Town Checkout | 35 delays are listed, and the chosen one opens | Pass | Pass |
| U09 | Copy the address with a slot open into a new tab | The same view and slot open | Pass | Pass |
| U10 | Open Airport Road, Vitals, Mon 10:00 and download the CSV | 73 visits plus a heading row | Pass | Pass |
| U11 | Stop the API, reload, start it, then Try again | An error explains the problem, then the board loads | Pass | Pass |
| U12 | Reload with a slow connection | A loading state shows until the data arrives | Pass | Pass |
| U13 | Click the i button | Name, PoC ID, GitHub, batch, release and data notes show | Pass | Pass |
| U14 | Use arrow keys on the board, then Enter, then Escape | Focus moves, the panel opens, then focus returns to the slot | Pass | Pass |
| U15 | Try phone, tablet, laptop and wide screens | Nothing scrolls sideways. A phone shows one stage at a time. | Pass | Pass |
| U16 | Run an automated accessibility scan | No WCAG A or AA failures | Pass | Pass |
| U17 | At Airport Road, click Check-in to doctor, then Mon 10:00 | Median 27 min and 90th percentile 55 min. 102 records excluded, 12 for a negative wait. One hourly heatmap and a distribution. The panel says waiting for vitals adds 26 min. | Pass | Pass |

## Catalog acceptance check

> A visit checked in at 09:10 and seen at 09:40 contributes 30 minutes. Exclude negative intervals and show exclusion count.

Both parts are tested in `backend/tests/test_kpi.py`. The exclusion count is always visible above the board (U17).

U11 is automated by faking the failed request. The API was also switched off separately, and the web app answered with the same message.

## Sign-off

| Role | Name | Result | Date |
|---|---|---|---|
| Developer | Parthiv Rajesh | | |
| Reviewer | | | |
