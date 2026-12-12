# Journey Management — design

**Status:** Approved implementation design, version 0.2 (2026-12-10)

## Proposed flow

Journey list → Create journey → enter title, choose mode, optionally enter description/date → validate → commit local record → return to list with new journey visible. If the write fails, remain in the form and show a retryable error. Empty state offers the create action.

## Proposed data contract

`JourneyDraftInput`: title, mode, optional description, optional planned start date.  
`JourneySummary`: stable ID, title, mode, lifecycle (`draft`), created timestamp, optional planned start date.  
`CreateJourney` returns the persisted summary or a typed validation/persistence failure. Exact language-level types and serialization are part of the technical plan.

Candidate storage fields: id, title, mode, description nullable, planned_start_date nullable, lifecycle, created_at. Define date/time encoding and title constraints before implementation. A repository transaction inserts the entire record. List query sorts by created_at descending, then stable ID.

## Approved implementation plan

### Decisions

- Runtime: Expo SDK 58, React Native 0.88, and TypeScript; no navigation framework is needed for the two-screen slice.
- Persistence: `expo-sqlite`, with schema version 1 and a transactional migration. One SQL `INSERT` is the atomic create operation; parameter binding is required.
- Dates: ISO calendar date (`YYYY-MM-DD`) as entered by the user; created timestamp is UTC ISO 8601.
- Title: trim surrounding whitespace, then require 1–120 Unicode code points.
- IDs: locally generated stable text IDs; SQLite primary-key uniqueness is the final collision guard.
- List order: `created_at DESC, id DESC`.
- No network, GPS, media, or permissions are required by this slice.

### Source layout

- `App.tsx`: app startup, database initialization state, and create/list screen switching.
- `src/domain/journey.ts`: journey/mode types and platform-independent input validation.
- `src/application/journeys.ts`: create/list use-case contracts.
- `src/infrastructure/sqlite/database.ts`: database open, schema version, and migration.
- `src/infrastructure/sqlite/SQLiteJourneyRepository.ts`: parameterized insert and ordered query.
- `src/features/journeys/JourneyListScreen.tsx` and `JourneyFormScreen.tsx`: accessible React Native flows.
- `src/domain/journey.test.mjs`: Node built-in tests for validation and date rules.

### Error and recovery behavior

Database initialization failure blocks writes and displays a retry action. Create failure retains form state and displays a retryable error. A save returns to the list only after repository insert success. Database list failure is displayed distinctly from an empty list.

### Implementation risks

- Expo SDK 58 is the current stable release selected for a new project; Expo documents React Native 0.88, React 19.3, Android 7+, and iOS 16.4+ for this SDK ([SDK reference](https://docs.expo.dev/versions/v58.0.0/)).
- The environment now runs Node 26.15 and dependencies are installed. Expo CLI starts and Metro exports Android and iOS bundles.
- Expo's offline dependency check expects React Native 0.88.1, but the lockfile currently installs 0.88.0. The online check cannot reach the registry from this environment (`EACCES`), so that patch update remains pending.
- Expo SDK 58 and `expo-sqlite` bundle compatibility is verified; native database behavior still requires device validation.
- The SDK choice sets a minimum of Android 7 and iOS 16.4 for this implementation; verify the intended audience accepts that baseline.
- No simulator/device is currently configured; persistence across process restart and offline behavior need later device validation.

## Boundaries

Screen/form owns transient input and accessibility feedback. Application use case validates and coordinates. Domain policy owns title/mode/default-state rules. Repository interface owns persistence contract; SQLite adapter and migration implement it. UI never imports SQL.

## Failure behavior

Validation failure prevents write and identifies the field. Database unavailable, disk full, or transaction failure yields a non-destructive error with entered input retained where feasible. Empty database yields an explicit empty state. Invalid persisted enum values must not crash the list; migration/corruption handling requires platform-level technical design.

## Security and offline

No network call is part of the flow. Journey details are private local data. Do not log title or description content. Permissions are not required for this slice.
