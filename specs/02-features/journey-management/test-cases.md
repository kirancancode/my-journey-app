# Journey Management — test cases

**Status:** Domain/use-case and bundle/type checks run 2026-12-10; device UI and SQLite persistence are NOT TESTED. User will validate manually on a mobile phone.

| Case | Related criterion | Scenario and expected result |
|---|---|---|
| TC-JRN-001 | AC-JRN-001 | Disable network; create valid journey; write succeeds and saved confirmation follows persistence. |
| TC-JRN-002 | AC-JRN-002 | Create two records with distinct creation times; list shows both newest first and all required summary fields. |
| TC-JRN-003 | AC-JRN-002 | Force-close/relaunch after save; record remains visible. |
| TC-JRN-004 | AC-JRN-003 | Submit whitespace-only/empty title; validation shown, no row inserted. |
| TC-JRN-005 | AC-JRN-003 | Submit without mode; validation shown, no row inserted. |
| TC-JRN-006 | AC-JRN-001/002 | Create for each supported travel mode; correct mode persists and renders. |
| TC-JRN-007 | AC-JRN-004 | Simulate repository/disk write failure; no success state, entered values remain available, retry can succeed. |
| TC-JRN-008 | AC-JRN-002 | Create with optional fields omitted and populated; list handles both without malformed values. |
| TC-JRN-009 | AC-JRN-001 | Use-case test confirms valid input becomes a Draft record and reports success only after repository completion. |
| TC-JRN-010 | AC-JRN-003 | Use-case/domain tests confirm invalid input is rejected and no repository write occurs. |
| TC-JRN-011 | AC-JRN-004 | Use-case test confirms repository failure returns persistence failure without a saved result. |
| TC-JRN-012 | AC-JRN-002 | Repository unit test confirms deterministic sort order and mapping of nullable optional fields. |
| TC-JRN-013 | AC-JRN-001 | Repository unit test confirms user content is passed as SQL parameters rather than interpolated into query text. |

## Evidence

- `npm test`: PASS, 11 tests covering domain validation, application create/failure behavior, and repository SQL contract via a mock SQLite adapter.
- `tsc --noEmit`: PASS.
- `expo export --platform all`: PASS; Metro bundled Android and iOS JavaScript bundles.
- User reported `npm start` completed successfully.
- `expo install --check`: BLOCKED by restricted registry access (`EACCES`). Offline SDK metadata reports `react-native@0.88.1` as the expected version; the lockfile currently installs 0.88.0.
- SQLite/device UI behavior, offline operation on device, and force-close/relaunch persistence: NOT TESTED; user will perform manual phone validation.

## Acceptance criterion status

| Criterion | Status | Evidence / remaining validation |
|---|---|---|
| AC-JRN-001 | NOT TESTED | Use case has no network dependency; user will verify saving offline on a phone. |
| AC-JRN-002 | NOT TESTED | Ordered query is implemented and both platform bundles compile; user will verify list persistence after restart. |
| AC-JRN-003 | NOT TESTED | Invalid-input and no-write domain/use-case tests pass; user will verify rendered error and retained form values. |
| AC-JRN-004 | NOT TESTED | Persistence exception path is covered with a repository mock; runtime UI recovery remains for manual validation. |
