# GPS Tracking — test cases

**Status:** Earlier domain/repository tests passed; automated tests have not been rerun after native integration and schema v12. Android device acceptance remains NOT TESTED.

| ID | Acceptance | Scenario | Expected result | Status |
|---|---|---|---|---|
| TC-GPS-001 | AC-GPS-001 | Insert active session for a journey | Session is persisted; duplicate active session is rejected | Automated schema test covers session persistence/index |
| TC-GPS-002 | AC-GPS-002 | Pause, resume, subtract paused seconds | State transitions and duration exclude pause | Automated domain test |
| TC-GPS-003 | AC-GPS-003 | Stop and submit another point | Stopped state cannot transition and repository accepts points only while recording | Domain contract implemented; native integration pending |
| TC-GPS-004 | AC-GPS-004 | Submit invalid coordinate, low accuracy, duplicate order | Invalid fix rejected; valid fix accepted | Automated domain test |
| TC-GPS-005 | AC-GPS-005 | Measure one degree at equator | Distance is between 111 and 112 km | Automated domain test |
| TC-GPS-006 | AC-GPS-006 | Relaunch with active session | App initialization transitions recording sessions to recovery-needed with points retained | SQLite schema test and startup hook implemented; device validation pending |
| TC-GPS-007 | AC-GPS-007 | Deny location permission | User sees explanation and no session starts | Implemented; manual Android permission validation pending |
| TC-GPS-008 | AC-GPS-008 | Delete linked day | Session and points remain; day link becomes null | Automated schema test |
| TC-GPS-009 | NFR-GPS-004 | Background through screen lock and process interruption on Android | Tracking reflects OS permission/service constraints and recovery preserves saved points | NOT TESTED on phone |
| TC-GPS-010 | AC-GPS-009 | Record points, pause, resume, then add another point; recover and resume another session | Segment numbers advance at resume boundaries and calculated distance omits cross-segment jumps | Automated domain/migration/export tests pass; native validation pending |
| TC-GPS-011 | AC-GPS-010 | Link sessions to a day and another to journey only; reload itinerary | Day shows only linked GPS distance separately; manual actual km remains unchanged | Implemented; phone acceptance pending |
| TC-GPS-012 | AC-GPS-011 | Grant both permissions, start tracking, background the app, move, reopen | Ordered fixes persist locally and the foreground service indicates active tracking | Manual Android phone validation pending |
| TC-GPS-013 | AC-GPS-012 | Pause twice, wait during a pause, stop, and inspect elapsed time | Paused intervals are excluded before and after relaunch | Migration and physical-device validation pending |
| TC-GPS-014 | AC-GPS-013 | Start recording for one journey, then try to start another | Second stream is rejected and the first route is not duplicated | Manual Android phone validation pending |
