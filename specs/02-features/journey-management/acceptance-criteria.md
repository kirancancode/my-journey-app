# Journey Management — acceptance criteria

**Status:** Approved by user on 2026-12-10

- **AC-JRN-001 — Offline create:** Given the app has no network connection, when the user submits a valid title and supported travel mode, then the app saves a Draft journey locally and confirms success only after persistence succeeds.
- **AC-JRN-002 — Persisted list:** Given a journey was saved, when the user returns to the journey list or restarts the app, then that journey appears with its title, mode, Draft status, and optional planned date, ordered newest first.
- **AC-JRN-003 — Invalid input:** Given the title is empty or the mode is not selected, when the user submits, then the app explains the validation issue, performs no write, and retains other entered values.
- **AC-JRN-004 — Persistence failure:** Given local persistence fails, when the user submits valid input, then the app does not report success and presents an actionable retry path while retaining entered values where feasible.

AC-JRN-004 is derived from FR-JRN-008/NFR-JRN-004 and is included in the feature validation scope.
