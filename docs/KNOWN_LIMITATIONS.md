# Known limitations

- **Synthetic data.** The board shows that the method works. It says nothing about any real clinic.
- **The replay is easier here than in real life.** The data comes from a similar queue model, so the replay matches it closely. Expect a looser match on real records.
- **The replay changes one stage.** If vitals speeds up, more patients reach the doctor sooner. That knock-on effect is not modelled.
- **Causes are rules, not proof.** They use timestamps only. The app cannot see sickness, equipment faults or complex cases.
- **Targets are assumptions.** The defaults (5, 10, 15 and 10 minutes) are not a health standard.
- **Small slots are uncertain.** A slot needs 8 visits to be judged. Some doctor delays rest on 10 to 20 visits.
- **Patients who left are counted by when vitals ended,** because they have no consultation time.
- **No sign-in and no saved data.** Real records would need access control before any use.
- **Tested in Chrome only.** Firefox, Safari and real phones have not been checked.
- **The accessibility scan is automated.** It finds common faults, and is not a full audit.
