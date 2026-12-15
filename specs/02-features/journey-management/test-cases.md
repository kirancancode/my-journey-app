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
- Current dependency state: Expo SDK 58 with React Native 0.88.2, expo-location 58.0.24, expo-task-manager 58.0.15, and MapLibre 11.5.2; Expo prebuild config resolves. Registry version-check was not rerun.
- SQLite/device UI behavior, offline operation on device, and force-close/relaunch persistence: NOT TESTED; user will perform manual phone validation.

## Acceptance criterion status

| Criterion | Status | Evidence / remaining validation |
|---|---|---|
| AC-JRN-001 | NOT TESTED | Use case has no network dependency; user will verify saving offline on a phone. |
| AC-JRN-002 | NOT TESTED | Ordered query is implemented and both platform bundles compile; user will verify list persistence after restart. |
| AC-JRN-003 | NOT TESTED | Invalid-input and no-write domain/use-case tests pass; user will verify rendered error and retained form values. |
| AC-JRN-004 | NOT TESTED | Persistence exception path is covered with a repository mock; runtime UI recovery remains for manual validation. |

## Journey list and details UI validation

| Criterion | Status | Manual scenario |
|---|---|---|
| AC-JRN-010 | NOT TESTED | Create journeys in multiple states and verify visible sections are ordered Planned, Completed, Ongoing, Drafts, Archived, with empty groups omitted. |
| AC-JRN-011 | NOT TESTED | Verify date, distance, tracked duration, status, and associated vehicle icon on both populated and missing-data rows. |
| AC-JRN-012 | NOT TESTED | Tap each journey card and verify it opens that journey's details and each advanced action routes to the matching screen. |
| AC-JRN-013 | NOT TESTED | Use bottom return and Android system Back from journey tools and details; verify the details/list hierarchy. |
| AC-JRN-014 | NOT TESTED | Inspect list, details, and subfeatures to confirm redundant top back links are absent. |
| AC-JRN-015 | NOT TESTED | Open the calendar while creating and editing; select a date and verify the field and saved journey show the same `YYYY-MM-DD` value. |
| AC-JRN-017 | NOT TESTED | Navigate across month/year boundaries and February in a leap year; select dates and verify no day shifts on device. |
| AC-JRN-018 | NOT TESTED | Create/edit a journey, verify calendar/time default to today and now, adjust both, restart, and confirm local values persist. |
