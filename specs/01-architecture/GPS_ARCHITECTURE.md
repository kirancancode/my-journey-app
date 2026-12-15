# GPS tracking architecture

**Status:** Domain, SQLite persistence, recovery reconciliation, pause-safe distance/duration, Expo background task, and tracking UI implemented; Android device validation remains pending.

The tracking use case owns session transitions and elapsed-time accounting. Expo Location requests foreground/background permission and runs a Task Manager location task at module scope. Android uses a foreground location service with a persistent notification. The task opens SQLite and appends timestamped fixes incrementally; the repository assigns sequence and segment numbers inside a transaction and rejects invalid coordinates, timestamps, and reported accuracy above 100 m. There is one recording location stream globally so a device fix cannot be copied to multiple journeys.

SQLite v11 increments active segments when a session resumes and stores each point's segment; distance does not bridge pause/recovery boundaries. SQLite v12 records `paused_at`, so both active and completed pauses are excluded from duration. On a foreground app relaunch, recording sessions become `recovery_needed`, the native task is stopped, saved points remain, and the user can resume or stop. Resume begins a separate segment.

Sampling requests a 10-second interval, with OS scheduling variance. Permissions, battery behavior, process interruption, and recovery require physical Android validation. Continuous delivery is not guaranteed when OS policy or device settings stop background work.
