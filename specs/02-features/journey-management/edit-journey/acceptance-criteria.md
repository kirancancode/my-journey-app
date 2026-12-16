# Journey Editing — acceptance criteria

**Status:** Implemented; physical-device validation pending

- **AC-JED-001 — Prefilled edit:** Given a non-Archived journey is in the list, when the user opens its details and edits it, then the form shows its saved title, mode, description, and planned date/time.
- **AC-JED-002 — Offline update:** Given the device is offline and the user makes valid changes, when the user saves, then the update is persisted locally and shown in details while the journey ID, creation timestamp, and lifecycle remain unchanged.
- **AC-JED-003 — Invalid edit:** Given the title is empty/too long, the mode is missing, or the date is invalid, when the user saves, then field errors appear, no update is written, and other entered values remain available.
- **AC-JED-004 — Persistence failure:** Given the local update fails, when the user saves valid changes, then no success is shown, the original record remains unchanged, and edited values remain available for retry.
- **AC-JED-005 — Missing journey:** Given the journey was removed or is no longer editable before save, when the user saves, then the app reports that the journey could not be updated and does not create a new record.
- **AC-JED-006 — Discard:** Given the user changes one or more fields, when the user discards them, then the app returns to the previous screen and the saved journey remains unchanged.
- **AC-JED-007 — Unsaved navigation:** Given the user changes one or more fields, when the user presses Back, then the app offers Save, Discard, and Cancel; Cancel stays on the form, Discard leaves without saving, and Save leaves only after a successful update.
- **AC-JED-008 — Rebased itinerary dates:** Given a journey's planned start date changes, then displayed itinerary dates shift by day-number offset and saved day-date values remain unchanged.
- **AC-JED-009 — Archived read-only:** Given a journey is Archived, then its details screen does not offer Edit and the repository rejects a stale edit request.
