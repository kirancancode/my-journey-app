# Delete journey — test cases

**Status:** Use-case and SQLite cascade checks pass; managed-file cleanup and phone UI validation remain NOT TESTED.

| ID | Acceptance | Scenario | Expected result |
|---|---|---|---|
| TC-JDL-001 | AC-JDL-001 | Confirm and cancel delete in Draft and Archived states | Confirm deletes; cancel preserves row and children |
| TC-JDL-002 | AC-JDL-002 | Delete journey with itinerary, routes, expenses, journal, GPS, and vehicle service data; inject DB failure | Journey children cascade; service records remain detached; failed operation leaves all rows |
| TC-JDL-003 | AC-JDL-003 | Delete journey with original reference and managed highlight | Original URI is not deleted; managed copy is cleaned after DB success |
| TC-JDL-004 | AC-JDL-004 | Missing row, failed DB delete, and failed file cleanup | No premature file cleanup; successful DB delete reports failed file removal |
| TC-JDL-005 | AC-JDL-005/006 | Delete offline and refresh | Journey is absent; result message reflects success |
