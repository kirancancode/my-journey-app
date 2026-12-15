# Media Management — test cases

**Status:** Domain and SQLite migration scenarios implemented; Android provider scenarios remain NOT TESTED.

| ID | Acceptance | Scenario | Expected result | Status |
|---|---|---|---|---|
| TC-MED-001 | AC-MED-001 | Launch without selecting media | No gallery scan or import | Not instrumented; source review |
| TC-MED-002 | AC-MED-002 | Validate reference and managed highlight metadata | Correct provenance/path contract | Domain tests |
| TC-MED-003 | AC-MED-003 | Remove association | No source file delete is requested | Repository only deletes row |
| TC-MED-004 | AC-MED-004 | Mark missing/permission expired | Status remains representable | Schema and repository implemented; phone provider validation NOT TESTED |
| TC-MED-005 | AC-MED-005 | Select media eligible for backup | Only available managed highlight passes | Domain tests |
| TC-MED-006 | AC-MED-006 | Associate media to foreign journey row | Database rejects the mutation | Schema migration coverage implemented |
| TC-MED-007 | AC-MED-007 | Link receipt to same-journey expense | FK and trigger accept link | Schema migration coverage implemented |
| TC-MED-008 | AC-MED-009 | Pass traversal or absolute app path | Validation rejects it | Domain tests |
| TC-MED-009 | AC-MED-004 | Revoke provider permission on phone | Item reports unavailable and journal stays usable | NOT TESTED |
| TC-MED-010 | AC-MED-011 | Save valid capture time/coordinates, then try invalid time, out-of-range values, and a lone coordinate | Valid values persist; invalid updates leave the saved metadata unchanged | Implemented; manual phone validation pending |
| TC-MED-011 | AC-MED-012 | Select JPEG fixtures with GPS/date EXIF, without EXIF, and with malformed/truncated EXIF | Valid values are extracted; missing/bad metadata is ignored; selection still completes | Parser implemented; manual phone/provider validation pending |
| TC-MED-012 | AC-MED-013 | Open Photo map with items with and without coordinates; tap a marker | Only located items appear; marker reveals file name, caption, and coordinates | Manual Android phone validation pending |
