# Journey Management — acceptance criteria

**Status:** Approved by user on 2026-12-10

- **AC-JRN-001 — Offline create:** Given the app has no network connection, when the user submits a valid title and supported travel mode, then the app saves a Draft journey locally and confirms success only after persistence succeeds.
- **AC-JRN-002 — Persisted list:** Given a journey was saved, when the user returns to the journey list or restarts the app, then that journey appears with its title, mode, Draft status, and optional planned date, ordered newest first.
- **AC-JRN-003 — Invalid input:** Given the title is empty or the mode is not selected, when the user submits, then the app explains the validation issue, performs no write, and retains other entered values.
- **AC-JRN-004 — Persistence failure:** Given local persistence fails, when the user submits valid input, then the app does not report success and presents an actionable retry path while retaining entered values where feasible.

AC-JRN-004 is derived from FR-JRN-008/NFR-JRN-004 and is included in the feature validation scope.

- **AC-JRN-010 — Counted status groups:** Given journeys exist, when the list opens, then Ongoing, Planned, and Completed sections appear with counts; Drafts and Archived appear when non-empty.
- **AC-JRN-011 — Compact journey summary:** Given a journey is listed, then its card shows name, date/date range, kilometers, tracked time, lifecycle status, and the associated vehicle mode icon; unavailable totals display an em dash.
- **AC-JRN-012 — Journey details hub:** Given a listed journey, when the user taps its card, then its details hub opens and offers the existing advanced journey actions.
- **AC-JRN-013 — Hierarchical return navigation:** Given a journey tool is open, when the user uses Android system Back, then Journey Details opens; from details, Back returns to the list.
- **AC-JRN-014 — No redundant return control:** Given a journey sub-screen is open, then it does not display a Back to Journeys button; Android system Back provides the return path.
- **AC-JRN-015 — Calendar date selection:** Given the user is creating or editing a journey, when they open the planned-start calendar and select a day, then the field shows that local calendar date as `YYYY-MM-DD` and it is saved with the journey.
- **AC-JRN-017 — Calendar navigation and timezone safety:** Given the calendar is open, when the user changes months or selects a day, then month lengths/leap years are represented correctly and the selected date does not shift across timezones.
- **AC-JRN-018 — Current date and time persistence:** Given a journey is created or edited, when the shared calendar/time selector opens, then it defaults to the current local date and time and saves both selected values without a timezone shift.
- **AC-JRN-019 — Date-derived incomplete status:** Given an uncompleted journey's start date is in the future, then it appears as Planned; on or after its start date it appears as Ongoing unless a place is already ongoing.
- **AC-JRN-020 — Reversible completion:** Given a journey is Completed, when the user reopens it, then it is incomplete and is shown as Planned or Ongoing according to its start date and active place.
- **AC-JRN-021 — No automatic completion:** Given an uncompleted journey's final itinerary date passes, then it remains incomplete until the user explicitly marks it Completed.
- **AC-JRN-022 — Endpoint defaults:** Given the user enters a From location, then To follows it until the user edits To independently.
- **AC-JRN-023 — Journey Started:** Given a Draft or Planned journey with a From endpoint, when Started is saved, then the event time and available GPS persist and the journey becomes Ongoing.
- **AC-JRN-024 — Journey Reached:** Given an Ongoing journey with a To endpoint, when Reached is saved, then the event time and available GPS persist and the journey becomes Completed.
- **AC-JRN-025 — Event correction:** Given a Started or Reached timestamp is edited, then the previously captured coordinates remain unchanged.
- **AC-JRN-026 — Endpoint persistence:** Given itinerary days are reordered or deleted, then journey-owned endpoint names and event data remain unchanged.
- **AC-JRN-027 — Elapsed journey time:** Given both Started and Reached exist, then Journey Details shows their elapsed time including stops separately from GPS tracking time.
