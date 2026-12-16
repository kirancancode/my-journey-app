# Journey Editing — test cases

**Status:** Implemented; automated checks pass. Device acceptance is NOT TESTED pending user phone validation.

| Case | Related criterion | Scenario and expected result |
|---|---|---|
| TC-JED-001 | AC-JED-001 | Open a Draft with all optional fields populated; form fields match stored values. |
| TC-JED-002 | AC-JED-002 | Disable network; edit valid fields; updated list item persists after app restart, with ID, creation time, and lifecycle unchanged. |
| TC-JED-003 | AC-JED-003 | Submit empty/overlong title, missing mode, and malformed date; no repository update occurs and values remain in form. |
| TC-JED-004 | AC-JED-004 | Simulate a database write failure; original row remains and retry can succeed without re-entry. |
| TC-JED-005 | AC-JED-005 | Remove the row between load and save; update returns not-found and does not insert. |
| TC-JED-006 | AC-JED-006 | Change fields and cancel; list and stored row retain original values. |
| TC-JED-007 | AC-JED-002 | Edit one of two records; list order remains based on original creation timestamps. |
| TC-JED-008 | AC-JED-002/003 | Update use-case tests confirm shared validation and normalized editable values. |
| TC-JED-009 | AC-JED-003 | Invalid update is rejected without calling the repository. |
| TC-JED-010 | AC-JED-004/005 | Update use-case tests distinguish missing row from persistence failure and never insert a replacement. |
| TC-JED-011 | AC-JED-002 | Repository test confirms update binds editable fields and does not set ID, creation timestamp, or lifecycle; zero changes returns false. |
| TC-JED-012 | AC-JED-001/005 | Repository test confirms lookup uses a bound ID and maps saved optional fields. |
| TC-JED-013 | AC-JED-007 | Change a journey field and use form Back or Android system Back; Cancel stays with edits, Discard leaves without writing, and Save leaves only when persistence succeeds. |

## Evidence

- `npm test`: PASS, 17 tests across domain, create/edit use cases, and repository SQL contract.
- `tsc --noEmit`: PASS.
- `expo export --platform android`: PASS.
- Device UI, real SQLite update, offline edit, missing-record UI, cancel behavior, and restart persistence: NOT TESTED; user will validate manually on a phone.

## Acceptance criterion status

| Criterion | Status | Evidence / remaining validation |
|---|---|---|
| AC-JED-001 | NOT TESTED | Repository lookup tests pass; prefilled rendered form awaits phone validation. |
| AC-JED-002 | NOT TESTED | Use-case and repository contract tests pass; offline SQLite save and metadata preservation await phone validation. |
| AC-JED-003 | NOT TESTED | Validation/no-write tests pass; rendered errors and retained values await phone validation. |
| AC-JED-004 | NOT TESTED | Mocked repository failure path is covered; on-device form recovery awaits phone validation. |
| AC-JED-005 | NOT TESTED | Missing-row use-case is covered; missing-record UI awaits phone validation. |
| AC-JED-006 | NOT TESTED | Cancel path is implemented; no device UI test has been run. |
