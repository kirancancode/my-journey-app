# GPS Tracking — technical design

**Status:** Core domain and SQLite contract implemented; app-start reconciliation invokes the repository recovery operation. Native adapter and screens pending.

Domain state transitions are pure functions. SQLite v7 stores `gps_sessions` and ordered `gps_track_points`; schema v11 adds a current session segment and per-point segment numbers, with existing points assigned segment zero. Session writes are transactional and point sequence numbers are unique. Resume after pause/recovery increments the segment number; distance sums great-circle distances only between adjacent points in the same segment (Earth radius 6,371,000 m). A platform adapter will use Expo Location and Task Manager with a named background task, foreground notification on Android, and explicit permission flow. App launch reconciles recording sessions to `recovery_needed`; user can resume or stop. Duration is wall-clock elapsed less accumulated paused seconds.

Initial filter: reject reported accuracy above 100 m, invalid coordinates, non-increasing sequence, or timestamps. Platform sampling requests a 10 s interval and accepts OS scheduling variance. Errors retain the last persisted state and points. When a day is deleted, a trigger detaches the session; journey deletion cascades. No cloud requests or location uploads.

Native behavior, battery impact, permission wording, and interruption recovery require physical Android validation before acceptance.
