# Travel journal — acceptance criteria

**Status:** Text and media association workflows and coordinate photo map implemented; Android file-provider and photo-map acceptance remain NOT TESTED.

- **AC-JNL-001:** Given the device is offline, when a journal entry is added, then it is saved locally and appears after reload.
- **AC-JNL-002:** Given entries have distinct dates, when timeline displays, then entries appear chronologically with title/body and day context.
- **AC-JNL-003:** Given an entry is edited or explicitly deleted, when saved, then only that entry changes.
- **AC-JNL-004:** Given a day is deleted, when the journey is reloaded, then associated entries remain attached to the journey without a day link.
- **AC-JNL-005:** Given a day from another journey is selected, when saved, then the database rejects the association.
- **AC-JNL-006:** Given invalid date/title/body, when saved, then the form explains the error and writes no row.
- **AC-JNL-007:** Given a journey is Archived, when the journal opens, then entries are readable and mutation controls are absent.
- **AC-JNL-008:** Given a populated v5 database, when v6 migration runs, then all existing records remain unchanged and journal tables/indexes exist.
