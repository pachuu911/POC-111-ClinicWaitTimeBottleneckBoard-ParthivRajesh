# AI usage

## What AI did

Claude (Anthropic) wrote the first complete version on 30 December 2026: the data generator, backend, frontend, tests, screenshots, demo video and these documents. The commits were re-authored to Parthiv Rajesh, who owns the repository.

**Context it was given:** the second-PoC brief, the Phase 2 brief, the Cinematic Rail Transformation guide, the POC-111 claim, and read access to the PoC 79 repository for its stack and document format.

## What Parthiv decided

- Chose POC-111, the healthcare domain and the synthetic source.
- Set the goal: help clinic supervisors find waiting-time bottlenecks.

## How the output was checked

- The tests compare the app's answers with problems planted in the data.
- Queue calculations are checked against examples worked by hand.
- Every acceptance test runs in a real browser against the real API.

Checking found these faults, which were then fixed:

| Fault | How it was found |
|---|---|
| Harbour's grid looked calm while its headline reported a 30-minute wait, because departments were averaged together | Looking at the screen |
| One recurring late start was listed as two separate problems | Reading the ranked output |
| A suggested action did not match what its replay tested | Reading the ranked output |
| Filter names included their options for screen readers | Browser test U04 |
| The catalog KPI, check-in to consultation, was missing from version 1.0.0 | Comparing the app with the catalog |
| Target values spilled out of their box | Looking at the screen |

## Parthiv's own review

_To be completed by Parthiv: what you read, ran, questioned and changed._

- [ ] I ran the app and the tests on my own computer.
- [ ] I can explain how a wait is calculated and how a cause is chosen.
- [ ] I compared the data columns with the SYN01 specification.

Changes I made:
