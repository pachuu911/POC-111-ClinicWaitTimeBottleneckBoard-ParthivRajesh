# Clinic Wait-Time Bottleneck Board

**POC-111, Real Rails Batch 7.** Developed by Parthiv Rajesh ([@pachuu911](https://github.com/pachuu911)).

A full-screen board that shows a clinic supervisor where and when patients wait too long, the likely cause, and what one change would have done. All data is synthetic. No real patients, doctors or clinics are described.

![The full-screen board](docs/screenshots/01-full-screen-board.png)

[Watch the 1-minute demo](docs/demo/demo.mp4)

## What it does

- **Main measure.** Median and 90th-percentile wait from check-in to consultation, with its own hourly heatmap and distribution.
- **Board.** The four stages of a visit (registration, vitals, doctor, checkout) are shown side by side as week calendars. A slot turns warm when at least half its patients wait past the target.
- **Headline.** One sentence names the worst delay at the chosen clinic.
- **Panel.** Clicking a slot slides in its spread of waits, how often it happens, the likely cause with evidence, and the visits behind it.
- **Replay.** The same patients are run through the queue again with one thing changed, such as a second station open.
- **Hidden delays.** A marker shows where one department is past target but the average across departments hides it.
- **Filters.** Period, department, booking type, typical wait or slowest 1 in 10, and your own targets. The address keeps the view, so it can be shared.

## Run it

You need Python 3.11 or later and Node.js 20.9 or later.

**1. Start the API.** In PowerShell, from the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --app-dir backend
```

On macOS or Linux, use `.venv/bin/python` in place of `.\.venv\Scripts\python.exe`, and forward slashes.

**2. Start the web app.** In a second terminal:

```powershell
cd frontend
npm.cmd ci
npm.cmd run build
npm.cmd run start
```

Open http://localhost:3000. Use `localhost`, not `127.0.0.1`, if you run `npm run dev` instead. The API documentation is at http://localhost:8000/docs.

## Test it

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest

cd ..\frontend
npm.cmd run test:e2e
```

The browser tests need Google Chrome. They use the servers you already started, or start their own.

`npm run capture` retakes the screenshots and the demo video. The video needs ffmpeg.

## Documentation

| Document | What it covers |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | How the parts fit together, and why |
| [Source data](docs/SOURCE_DATA_SUMMARY.md) | How the synthetic data is made and checked |
| [VAR report](docs/VAR_REPORT.md) | Visualization audit |
| [UAT checklist](docs/UAT_CHECKLIST.md) | Acceptance tests and results |
| [AI usage](docs/AI_USAGE_SUMMARY.md) | What AI did and what a person checked |
| [Known limitations](docs/KNOWN_LIMITATIONS.md) | What not to rely on |
| [Deployment notes](docs/DEPLOYMENT_NOTES.md) | Settings to change for the cloud |
| [Completion report](docs/COMPLETION_REPORT.md) | What is finished and what is pending |

## Stack

Next.js, React, TypeScript, Tailwind CSS, FastAPI and pandas. The charts are hand-built with SVG and CSS grid. The typeface is Atkinson Hyperlegible Next, under the SIL Open Font License.
