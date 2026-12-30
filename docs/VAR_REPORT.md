# Visualization Audit Review

Clinic Wait-Time Bottleneck Board, POC-111, Real Rails Batch 7, Parthiv Rajesh (@pachuu911)

**Status: PENDING.** The checks below were run by Claude on version 1.1.0. Parthiv's own check and the reviewer's decision are still needed. Do not record PASS until both are done.

| Audit element | Finding | Evidence |
|---|---|---|
| Main visualization | The board fills the full width of the screen. All four stages fit on one 1440 by 900 screen. | [01](screenshots/01-full-screen-board.png) |
| Catalog KPI | Median and 90th-percentile check-in to consultation wait is always visible, with its own hourly heatmap and distribution. | [13](screenshots/13-check-in-to-doctor.png), [14](screenshots/14-check-in-to-doctor-panel.png), U17 |
| Right chart for the data | Heatmap for when waits happen, histogram for their spread, bars by date for how often they recur. | [02](screenshots/02-slide-over-panel.png), [03](screenshots/03-panel-evidence.png) |
| Colour | Cool below target, warm above. Lightness rises with severity. Slots past target also show their minutes, so colour is never the only signal. | [07](screenshots/07-slowest-1-in-10.png) |
| Contrast | Body text on the background measures 11.5 to 1, and secondary text 6.9 to 1. | [Test run](evidence/test-run.txt), U16 |
| Accuracy | The main measure and four slots recalculated with separate code match the board. | [Recalculation](evidence/recalculation.md) |
| Honest averages | Slots where one department is past target but the average hides it are marked. | [05](screenshots/05-delay-hidden-by-average.png), [06](screenshots/06-department-isolated.png) |
| Small samples | Slots with fewer than 8 visits are drawn hollow and are never flagged. | [06](screenshots/06-department-isolated.png) |
| Intelligence panel | Hidden by default. Slides in on a click with the cause, evidence, action and replay. Closes with X or Escape. | U03, U14 |
| Loading, empty and error states | Each one explains itself. Empty and error states offer a way out. | [08](screenshots/08-empty-state.png), [09](screenshots/09-error-state.png) |
| Responsive layout | No sideways scrolling at 390, 820, 1280, 1440 or 1920 pixels wide. Phones show one stage at a time. | [10](screenshots/10-phone-board.png), [11](screenshots/11-phone-panel.png), [12](screenshots/12-tablet.png) |
| Accessibility | Automated WCAG A and AA scan finds no failures. The board works from the keyboard. | U14, U16 |
| Identity and signature | Infocreon Internship branding, with the developer signature in the footer and About box. No Real Rails text in the interface. | [04](screenshots/04-developer-signature.png) |

## Points for the reviewer

- The cinematic guide asks for "Batch 2 Interns" in the About box. This project uses Batch 7, the current batch.
- The catalog suggests ECharts. The charts are hand-built with SVG and CSS grid instead.
- SYN01 has one end time. This fixture adds registration, vitals and checkout times, so the cause of a delay can be found. See [Source data](SOURCE_DATA_SUMMARY.md).

## Sign-off

| Role | Name | Result | Date |
|---|---|---|---|
| Developer | Parthiv Rajesh | | |
| Reviewer | | | |
