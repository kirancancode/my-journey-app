# GPS tracking architecture

**Status:** Proposed direction; platform validation required

The tracking use case owns state transitions (stopped, recording, paused, recovery-needed) and elapsed-time accounting. A platform location adapter handles permission requests and foreground/background updates. Track points include stable ordering, timestamp, coordinates, and optional accuracy/altitude/speed metadata. Domain distance calculations use a documented geodesic method and reject or flag unusable fixes.

Persist session state and accepted points locally in bounded transactions so process death does not erase a journey. On relaunch, reconcile persisted state with platform capability and present a recover/resume/stop choice where safe. Pauses and breaks must not inflate moving duration. Do not promise continuous tracking when permission, OS scheduling, or battery controls prevent it.

Before implementation, define sampling policy, accuracy filters, distance thresholds, foreground-service/background modes, permission UX, battery targets, retention, and recovery behavior on each supported OS. Validate using real devices; simulator-only evidence is insufficient for background behavior.
