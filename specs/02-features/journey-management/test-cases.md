# Journey Management — test cases

**Status:** Proposed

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

No tests have been run: the application and selected tooling do not yet exist.
