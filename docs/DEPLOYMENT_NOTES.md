# Deployment notes

No cloud or container work has been done. The programme requires Cinematic Evolution approval first.

## Settings

| Variable | Used by | Default | Purpose |
|---|---|---|---|
| `API_URL` | Web app | `http://127.0.0.1:8000` | Address of the API. Read at run time, so no rebuild is needed. |
| `ALLOWED_ORIGINS` | API | empty | Only for browsers that call the API directly. The web app does not need it. |
| `FIXTURE_DIR` | API | `data/fixtures` | Folder with the CSV files. |

There are no API keys, passwords or other secrets.

## Local addresses in the code

- `frontend/app/api/[endpoint]/route.ts`: the default for `API_URL`.
- `frontend/playwright.config.ts` and `frontend/scripts/capture.mjs`: tests and screenshots only.

## Health check

`/api/health` answers 200 with the number of visits loaded, or 503 with the reason if the data is missing. Through the web app, it answers 502 if the API cannot be reached.

## When Phase 2 opens

1. Copy the approved code into `POC-111-ClinicWaitTimeBottleneckBoard-ParthivRajesh-Phase2`.
2. Change `release` in `frontend/lib/project.ts` to the Phase 2 version. The About box updates from it, and test U13 checks it.
3. Give the API and the web app a container each, and set `API_URL` on the web app.
