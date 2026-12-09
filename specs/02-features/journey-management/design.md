# Journey Management — design

**Status:** Proposed design, pending feature approval and post-approval implementation plan

## Proposed flow

Journey list → Create journey → enter title, choose mode, optionally enter description/date → validate → commit local record → return to list with new journey visible. If the write fails, remain in the form and show a retryable error. Empty state offers the create action.

## Proposed data contract

`JourneyDraftInput`: title, mode, optional description, optional planned start date.  
`JourneySummary`: stable ID, title, mode, lifecycle (`draft`), created timestamp, optional planned start date.  
`CreateJourney` returns the persisted summary or a typed validation/persistence failure. Exact language-level types and serialization are part of the technical plan.

Candidate storage fields: id, title, mode, description nullable, planned_start_date nullable, lifecycle, created_at. Define date/time encoding and title constraints before implementation. A repository transaction inserts the entire record. List query sorts by created_at descending, then stable ID.

## Boundaries

Screen/form owns transient input and accessibility feedback. Application use case validates and coordinates. Domain policy owns title/mode/default-state rules. Repository interface owns persistence contract; SQLite adapter and migration implement it. UI never imports SQL.

## Failure behavior

Validation failure prevents write and identifies the field. Database unavailable, disk full, or transaction failure yields a non-destructive error with entered input retained where feasible. Empty database yields an explicit empty state. Invalid persisted enum values must not crash the list; migration/corruption handling requires platform-level technical design.

## Security and offline

No network call is part of the flow. Journey details are private local data. Do not log title or description content. Permissions are not required for this slice.
