# Duplicate journey — test cases

**Status:** Application use-case checks pass; phone confirmation/list refresh validation is NOT TESTED.

| ID | Acceptance | Scenario | Expected result |
|---|---|---|---|
| TC-JDU-001 | AC-JDU-001 | Duplicate source in Draft, Planned, Ongoing, Completed and Archived states | One new Draft row with unique ID each time |
| TC-JDU-002 | AC-JDU-002 | Duplicate source with Unicode title at 120 code points and optional fields | Suffix fits limit; mode/description/date are preserved |
| TC-JDU-003 | AC-JDU-003 | Source has vehicle, days/items, routes, expenses, journal, media and GPS rows | New journey has none; all source rows remain unchanged |
| TC-JDU-004 | AC-JDU-004 | Delete source before use case read; simulate create failure | Clear failure; no false success or source mutation |
| TC-JDU-005 | AC-JDU-005 | Duplicate with network unavailable | Saved duplicate appears from local repository |
