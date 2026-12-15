# GPS Tracking — requirements

**Status:** Approved by user instruction to implement all product features. Version 1.1.

## Scope and assumptions
- Track one active session per journey using on-device location only.
- Store accepted points in SQLite; no network is required.
- Sampling begins at a 10-second platform interval, with platform discretion for battery/background limits.
- Reject fixes with reported horizontal accuracy worse than 100 m. Preserve timestamps and optional accuracy, altitude, and speed.
- OS permission, foreground/background operation, restart recovery, and user-visible status are required for production tracking.
- Automatic route snapping, live sharing, and cloud sync are out of scope.

## User stories
- As a traveler, I can start, pause, resume, and stop tracking for a journey.
- As a traveler, I can recover an interrupted session after relaunch without losing saved points.
- As a traveler, I can review the recorded route, distance, and active elapsed duration offline.

## Functional requirements
- FR-GPS-001: Start creates a persisted recording session associated with a journey and optional day.
- FR-GPS-002: Pause and resume change session state and exclude paused time from elapsed duration.
- FR-GPS-003: Stop records an end time and prevents further points.
- FR-GPS-004: Persist ordered timestamped coordinates and optional accuracy, altitude, and speed.
- FR-GPS-005: Reject invalid coordinates, non-monotonic timestamps/order, and fixes above 100 m reported accuracy.
- FR-GPS-006: Calculate route length from accepted points with the documented great-circle formula.
- FR-GPS-007: On restart, identify unfinished sessions as recovery-needed and retain points.
- FR-GPS-008: Tracking UI must explain and request foreground/background location permission and expose current state.
- FR-GPS-009: A deleted itinerary day clears the session day association while preserving the session and points.
- FR-GPS-010: Resuming after pause or recovery starts a new track segment; distance is summed only between adjacent points in the same segment.
- FR-GPS-011: The itinerary shall show distance from persisted GPS points linked to a day as a separate derived value and shall not overwrite the user's manually entered actual kilometers.

## Non-functional requirements
- NFR-GPS-001: Session state and point writes are local and usable offline.
- NFR-GPS-002: Persist points incrementally so process death loses at most the current platform callback batch.
- NFR-GPS-003: Permission denial or OS background limits must be reported without corrupting saved tracking data.
- NFR-GPS-004: GPS collection must stop on explicit stop and must not claim guaranteed OS delivery.
- NFR-GPS-005: A physical device location stream may be attributed to only one recording session at a time; starting or resuming another journey is rejected while one is recording.
- NFR-GPS-006: Record pause start and accumulated pause duration so active elapsed time excludes both completed and current pauses.

## Dependencies and risks
Expo native location and task packages, native configuration, platform permission text, and physical Android validation are required. Background execution is OS-controlled and cannot be proven by unit tests.
