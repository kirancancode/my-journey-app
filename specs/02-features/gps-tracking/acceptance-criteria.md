# GPS Tracking — acceptance criteria

**Status:** Source implementation complete; Android physical-device criteria remain NOT TESTED.

- AC-GPS-001 (FR-GPS-001): Starting a session creates one persisted recording session for its journey.
- AC-GPS-002 (FR-GPS-002): Paused seconds are subtracted from elapsed duration; paused sessions accept no points.
- AC-GPS-003 (FR-GPS-003): A stopped session has an end timestamp and rejects subsequent points.
- AC-GPS-004 (FR-GPS-004/005): Valid ordered fixes persist; invalid coordinates and accuracy over 100 m are rejected.
- AC-GPS-005 (FR-GPS-006): A one-degree equatorial segment measures between 111 and 112 km.
- AC-GPS-006 (FR-GPS-007): App initialization marks unfinished sessions recoverable while preserving all points.
- AC-GPS-007 (FR-GPS-008): Permission denial leaves tracking stopped and explains the required setting.
- AC-GPS-008 (FR-GPS-009): Deleting the linked day retains session/points and clears only the day link.
- AC-GPS-009 (FR-GPS-010): Points before and after pause/recovery retain ordered sequence but are assigned to different segments; distance does not connect across segment boundaries.
- AC-GPS-010 (FR-GPS-011): Day-linked GPS distance is displayed separately from manually entered actual kilometers; a session with no day link does not contribute to any day.
- AC-GPS-011 (FR-GPS-008/NFR-GPS-002): With permissions granted, a background task appends timestamped fixes transactionally while the app is backgrounded; a stopped or paused session accepts no new fixes.
- AC-GPS-012 (NFR-GPS-006): Repeated pauses and a currently paused interval are excluded from elapsed session duration, including after relaunch and recovery.
- AC-GPS-013 (NFR-GPS-005): A second journey cannot start/resume its location stream while another session is recording; no fix is duplicated across sessions.
