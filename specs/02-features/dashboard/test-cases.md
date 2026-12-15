# Dashboard — test cases

**Status:** Automated checks pass; phone acceptance is NOT TESTED.

| Case | Criterion | Scenario |
|---|---|---|
| TC-DASH-001 | AC-DASH-001 | Verify total and lifecycle counts against mixed lifecycle fixture. |
| TC-DASH-002 | AC-DASH-002 | Sum present actual kilometer values and omit null/absent values. |
| TC-DASH-003 | AC-DASH-003 | Verify expense aggregation returns distinct currency groups. |
| TC-DASH-004 | AC-DASH-004 | Verify only future Draft/Planned journeys appear in date order. |
| TC-DASH-005 | AC-DASH-005 | Verify recent journeys are newest-first and limited to five. |
| TC-DASH-006 | AC-DASH-006 | Verify vehicle totals include archived linked journeys. |
| TC-DASH-007 | AC-DASH-007 | Verify duration is omitted when no stopped GPS sessions exist. |
| TC-DASH-008 | AC-DASH-008 | Inject repository failure then retry successfully. |
| TC-DASH-009 | AC-DASH-007 | Verify stopped-session durations sum and paused seconds are subtracted; recording, paused, and recovery-needed sessions are excluded. |


Evidence: Earlier dashboard query checks cover lifecycle counts, actual distance, currency grouping, future planned journey selection, recent ordering, and vehicle distance including archived journeys. GPS duration aggregation and native tracking UI are implemented; automated checks have not been rerun after the latest integration, and physical-device acceptance remains NOT TESTED.
