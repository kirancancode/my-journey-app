# GPS tracking architecture

**Status:** Domain, SQLite session/point persistence, recovery reconciliation, pause-safe segment distance, and dashboard duration aggregate implemented; native platform adapter and device validation remain pending.

The tracking use case owns state transitions (stopped, recording, paused, recovery-needed) and elapsed-time accounting. A platform location adapter handles permission requests and foreground/background updates. Track points include stable ordering, timestamp, coordinates, and optional accuracy/altitude/speed metadata. Domain distance calculations use a documented geodesic method and reject or flag unusable fixes.

Persist session state and accepted points locally so process death does not erase a journey. SQLite v11 increments the active segment on resume and stores the segment on each point; distance never connects across pause/recovery boundaries. On relaunch, current app initialization marks recording rows recovery-needed; a future native adapter must reconcile this with the platform task and present recover/resume/stop choices. Pauses and breaks do not inflate elapsed tracking duration. Do not promise continuous tracking when permission, OS scheduling, or battery controls prevent it.

Sampling starts at 10 seconds, fixes above 100 m accuracy are rejected, and great-circle distance uses the mean Earth radius. Native foreground-service/background modes, permission UX, battery behavior, and final recovery semantics require implementation and real-device validation; simulator-only evidence is insufficient for background behavior.
