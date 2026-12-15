# GPS Tracking — implementation tasks

- [x] T01 Define session state, fix validation, distance and duration rules.
- [x] T02 Add v6→v7 session and track point schema migration.
- [x] T03 Add domain tests for state, filtering, distance and duration.
- [x] T04 Implement SQLite tracking repository and restart recovery.
- [x] T04a Add v10→v11 track segment migration so distance cannot bridge paused/recovered intervals.
- [x] T05 Install/configure Expo Location and Task Manager, background permissions, and Android foreground service.
- [x] T06 Implement module-scope task registration, transactional point capture, permission/recovery controls, and GPS history UI.
- [ ] T07 Validate background tracking and recovery on Android phone.
- [x] T08 Integrate stopped-session duration into dashboard aggregate.
- [x] T09 Display per-day GPS distance separately without overwriting manually entered day distance.
- [x] T10 Add v11→v12 pause clock migration; account for active and completed pause intervals.
