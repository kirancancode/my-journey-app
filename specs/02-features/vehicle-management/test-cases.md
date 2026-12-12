# Vehicle management — test cases

**Status:** Automated validation complete; manual phone checks NOT TESTED.

| Case | Criterion | Scenario |
|---|---|---|
| TC-VEH-001 | AC-VEH-001 | Create/reload vehicle while offline. |
| TC-VEH-002 | AC-VEH-002 | Associate/unlink vehicle and preserve journey fields. |
| TC-VEH-003 | AC-VEH-003 | Insert/read odometer, fuel, and maintenance events in chronological order. |
| TC-VEH-004 | AC-VEH-004 | Reject invalid amounts, decreasing odometer, dates, volume, and currency with no write. |
| TC-VEH-005 | AC-VEH-005 | Derive km/L for valid readings and omit for insufficient/invalid readings. |
| TC-VEH-006 | AC-VEH-006 | Archive a used vehicle; verify journeys and event history remain. |
| TC-VEH-007 | AC-VEH-007 | View journey linked to an archived vehicle. |
| TC-VEH-008 | AC-VEH-008 | Migrate v3 fixture; compare journey/day/item rows before/after and verify null vehicle IDs. |


Automated evidence: 44 tests pass. v3-to-v4 fixture retains journey/day/item records; injected failure verifies migration rollback. Domain validation, vehicle creation, mileage monotonicity, journey association, fuel persistence, archive, and km/L calculations are covered. TypeScript and Android export pass.
