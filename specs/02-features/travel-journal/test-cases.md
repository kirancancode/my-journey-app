# Travel journal — test cases

**Status:** Text/media data contracts implemented; Android media provider and photo-map acceptance are NOT TESTED/pending MapLibre.

| Case | Criterion | Scenario |
|---|---|---|
| TC-JNL-001 | AC-JNL-001 | Create/reload an entry offline. |
| TC-JNL-002 | AC-JNL-002 | Verify timeline ordering and day context. |
| TC-JNL-003 | AC-JNL-003 | Edit/delete one entry while neighboring entries remain. |
| TC-JNL-004 | AC-JNL-004 | Delete a day and verify associated entries remain. |
| TC-JNL-005 | AC-JNL-005 | Attempt to bind an entry to a day from another journey. |
| TC-JNL-006 | AC-JNL-006 | Reject invalid dates and text lengths without writes. |
| TC-JNL-007 | AC-JNL-007 | Verify Archived journal read-only behavior. |
| TC-JNL-008 | AC-JNL-008 | Migrate populated v5 fixture and preserve data. |


Evidence: 59 tests pass, including v5-to-v6 migration, cross-journey day rejection, and day-delete unlink that preserves journal entries. TypeScript and Android export pass. Physical-phone acceptance and media-selection scenarios remain NOT TESTED.
