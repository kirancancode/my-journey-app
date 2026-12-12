# Journey Lifecycle — test cases

**Status:** Implemented; migration/domain/repository tests pass. Device UI is NOT TESTED pending user phone validation.

| Case | Related criterion | Scenario and expected result |
|---|---|---|
| TC-JLC-001 | AC-JLC-001 | Seed each lifecycle value and confirm each status label is correct. |
| TC-JLC-002 | AC-JLC-002 | Exercise the transition matrix; valid targets appear and invalid targets do not. |
| TC-JLC-003 | AC-JLC-003 | Turn off network and transition each valid status; only lifecycle changes. |
| TC-JLC-004 | AC-JLC-004 | Attempt invalid and stale transitions; row remains unchanged and error is reported. |
| TC-JLC-005 | AC-JLC-005 | Archive a journey and verify it remains visible after relaunch. |
| TC-JLC-006 | AC-JLC-006 | Migrate a populated version-1 fixture; verify version 2, row count, every field, and index. |
| TC-JLC-007 | AC-JLC-007 | Inject migration failure; verify version-1 schema, rows, and version remain intact. |
| TC-JLC-008 | AC-JLC-002 | Verify Archived is terminal and has no available next transition. |

## Evidence

- `npm test`: PASS, 26 tests across journey validation, use cases, lifecycle policy, repository contract, and SQLite migration.
- `tsc --noEmit`: PASS.
- `expo export --platform android`: PASS.
- Version-1 to version-2 migration tests run against Node's built-in SQLite engine: PASS, including preservation of populated rows and transaction rollback after injected failure.
- Android phone UI, offline status change, and migration of the user's installed version-1 app database: NOT TESTED; user will validate manually.

## Acceptance criterion status

| Criterion | Status | Evidence / remaining validation |
|---|---|---|
| AC-JLC-001 | NOT TESTED | Lifecycle labels are implemented; list UI awaits phone validation. |
| AC-JLC-002 | NOT TESTED | Transition policy unit tests pass; status action rendering awaits phone validation. |
| AC-JLC-003 | NOT TESTED | Compare-and-set repository contract passes; actual offline on-device update awaits phone validation. |
| AC-JLC-004 | NOT TESTED | Invalid/stale use-case paths are tested; displayed UI message awaits phone validation. |
| AC-JLC-005 | NOT TESTED | Archived is allowed by schema and remains in the normal query; relaunch behavior awaits phone validation. |
| AC-JLC-006 | PASS | Populated version-1 SQLite fixture migrates to version 2 with fields and row count preserved. |
| AC-JLC-007 | PASS | Injected copy failure rolls back to usable version 1 with original data. |
