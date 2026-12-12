# Journey Lifecycle — acceptance criteria

**Status:** Approved; device UI acceptance pending user phone validation

- **AC-JLC-001 — Status display:** Given journeys exist in any supported lifecycle, when the list is shown, then each item displays its correct status.
- **AC-JLC-002 — Allowed transitions:** Given a journey has a current status, when the user opens its status action, then only transitions allowed by the approved matrix are available.
- **AC-JLC-003 — Offline transition:** Given the app is offline and a valid transition is selected, when it is confirmed, then the same row is updated locally and ID, creation time, and other fields remain unchanged.
- **AC-JLC-004 — Stale/invalid transition:** Given a journey is missing, its current status changed, or the requested transition is invalid, when the transition is attempted, then no row is changed and a clear message is shown.
- **AC-JLC-005 — Archive retention:** Given a journey is archived, when the list is refreshed or the app restarts, then the journey remains stored and visible as Archived.
- **AC-JLC-006 — Version-1 migration:** Given a version-1 database contains Draft journeys, when version 2 migration runs, then every existing field and row is preserved and `user_version` becomes 2.
- **AC-JLC-007 — Migration rollback:** Given migration fails before commit, when the app opens the database, then version 1 and all original rows remain intact and no partial version 2 schema is left behind.
