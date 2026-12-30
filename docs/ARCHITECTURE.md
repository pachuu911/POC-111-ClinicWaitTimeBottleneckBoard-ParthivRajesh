# Architecture

```mermaid
flowchart LR
  G[data/generate_fixture.py] --> C[(CSV fixtures)]
  C --> L[data_loader.py<br/>check rows, compute waits]
  L --> B[board.py<br/>slots and ranked delays]
  L --> E[explain.py<br/>likely cause]
  E --> R[replay.py<br/>what one change would do]
  B --> A[main.py<br/>FastAPI]
  E --> A
  A --> N[Next.js route<br/>app/api/endpoint]
  N --> U[Browser]
```

## How one click becomes a panel

1. `StageGrid.tsx` draws each slot as a button. A click calls `onOpen`, and `App.tsx` stores the slot in `view.open`.
2. `App.tsx` builds the request with `apiFilters`, the one function that turns filters into a query. Every endpoint gets the same slice, so the numbers always agree.
3. `SlotPanel.tsx` asks `/api/slot`. The Next.js route passes the request to FastAPI.
4. `slot_detail` in `explain.py` summarises the slot, finds the wider problem it belongs to, and decides a cause.
5. If the cause can be tested, `replay.py` runs the same patients through the queue with one thing changed.

## The main rules

| Question | Rule | Where |
|---|---|---|
| When does a wait start? | When the patient is ready for the stage. A booked patient who is ready early starts waiting for the doctor at the appointment time. | `build_waits` |
| When is a slot past target? | At least 8 visits, and the median wait is over the target. | `slot_table` |
| What counts as one problem? | Slots that touch, or that begin at the same hour on different days. | `connected_blocks` |
| Which problem is worst? | The one with the most minutes waited past target per week. | `ranked_delays` |
| How many stations were open? | The number busy while patients were queueing. A queue means every open station is busy. | `open_stations` |

## Causes

They are tried in this order. If none fits, the panel says there is no clear cause.

| Queue | Cause | Rule |
|---|---|---|
| Shared stages | Too few stations open | Fewer stations busy during the queue than usual |
| | More patients than the stage can take | At least 1.4 times the usual arrivals per hour |
| | Each patient takes longer | Service takes at least 1.25 times as long as usual |
| Doctors | The list starts late | The first patient waits 15 minutes or more, and at least twice as long as on other lists |
| | The list has no slack | Doctors are busy at least 80% of the hour, and walk-ins are on the list |

## Decisions

- **Weeks as calendars, stages left to right.** Supervisors already read a week as days across and hours down. The stages follow the patient's path.
- **Colour compares the wait with its target.** Each stage has its own target, so raw minutes would mislead. Only slots past target are warm.
- **Doctors are judged by department.** Registration, vitals and checkout are one queue per clinic. Each doctor has their own list.
- **The browser never calls the API directly.** The web server passes requests on. The API address can then change without a rebuild, and no cross-origin setup is needed.
- **No charting library.** The board is a grid of buttons, which gives keyboard control and exact layout.

## Visual identity

The base is surgical-drape green. Theatres use it because it rests eyes that are looking for red, and here it lets the warm slots stand out. Its relative luminance is 3.4%, inside the cinematic guide's 10% limit. PoC 79 used navy and cyan with a fixed 70/30 split. This board is full-screen, and its panel stays hidden until a slot is picked.
