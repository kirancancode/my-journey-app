# Journey Editing — acceptance criteria

**Status:** Approved by user on 2026-12-10 to proceed with the product requirements

- **AC-JED-001 — Prefilled edit:** Given a Draft journey is in the local list, when the user opens it for editing, then the form shows its saved title, mode, description, and planned date.
- **AC-JED-002 — Offline update:** Given the device is offline and the user makes valid changes, when the user saves, then the update is persisted locally and shown in the list while the journey ID, creation timestamp, and Draft lifecycle remain unchanged.
- **AC-JED-003 — Invalid edit:** Given the title is empty/too long, the mode is missing, or the date is invalid, when the user saves, then field errors appear, no update is written, and other entered values remain available.
- **AC-JED-004 — Persistence failure:** Given the local update fails, when the user saves valid changes, then no success is shown, the original record remains unchanged, and edited values remain available for retry.
- **AC-JED-005 — Missing journey:** Given the journey was removed or is no longer editable before save, when the user saves, then the app reports that the journey could not be updated and does not create a new record.
- **AC-JED-006 — Cancel:** Given the user changes one or more fields, when the user cancels, then the app returns to the list and the saved journey remains unchanged.
