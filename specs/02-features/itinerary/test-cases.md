# Itinerary — test cases

**Status:** Automated validation complete; manual phone UI checks NOT TESTED.

| Case | Criterion | Scenario |
|---|---|---|
| TC-ITI-001 | AC-ITI-001 | Create a dated day offline with endpoints and distances; reload and verify fields. |
| TC-ITI-002 | AC-ITI-002 | Duplicate day number/date; save fails without changing the existing day. |
| TC-ITI-003 | AC-ITI-003 | Update a day; verify only its fields change. |
| TC-ITI-004 | AC-ITI-003 | Delete a day and confirm; verify day and child items are removed. Cancel deletion and verify both remain. |
| TC-ITI-005 | AC-ITI-004 | Add each item kind; verify position order and optional text/time display. |
| TC-ITI-006 | AC-ITI-005 | Update/delete an item; neighboring items remain. |
| TC-ITI-007 | AC-ITI-006 | Test invalid dates, number, distance, title, time, and reversed time range; verify no write. |
| TC-ITI-008 | AC-ITI-007 | Open an archived journey; verify content is readable and mutation controls absent. |
| TC-ITI-009 | AC-ITI-008 | Migrate v2 fixture; verify journey rows preserved and itinerary schema available. |



Automated evidence: 35 Node tests pass, including populated version-2 migration preservation, rollback on injected failure, SQLite foreign-key enforcement/cascade, and itinerary repository persistence. TypeScript check passes. Android bundle export succeeds. Phone interaction and offline behavior on a physical device remain NOT TESTED.
