# Expenses — test cases

**Status:** Expense and camera-receipt flows implemented. Physical camera acceptance remains NOT TESTED.

| Case | Criterion | Scenario |
|---|---|---|
| TC-EXP-001 | AC-EXP-001 | Create/edit/delete expense offline and verify after reload. |
| TC-EXP-002 | AC-EXP-002 | Verify currency grouping never sums across currencies. |
| TC-EXP-003 | AC-EXP-003 | Delete a day and verify its expense remains linked to the journey only. |
| TC-EXP-004 | AC-EXP-004 | Set multiple currency budgets; verify actual, remaining, and over-budget values. |
| TC-EXP-005 | AC-EXP-005 | Derive cost/km for valid distance and omit for zero/unavailable distance. |
| TC-EXP-006 | AC-EXP-006 | Reject malformed amount, date, currency exponent, and category without a write. |
| TC-EXP-007 | AC-EXP-007 | Verify Archived journey controls are read-only. |
| TC-EXP-008 | AC-EXP-008 | Attempt cross-journey day link at repository/database level. |
| TC-EXP-009 | AC-EXP-009 | Migrate v4 fixture and compare parent tables. |
| TC-EXP-010 | AC-EXP-010 | View expense when referenced media is unavailable. |
| TC-EXP-011 | AC-EXP-011 | Capture a receipt from a place's cost card, verify it is linked and previewable, and verify canceling the camera leaves the expense unchanged. |


Evidence: Expense domain and repository scenarios are covered by automated checks. Camera capture and physical phone tests are NOT TESTED.
