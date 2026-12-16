# Journey Editing — design

**Status:** Implemented; editing is available for all non-archived journeys.

## Proposed flow

Journey list → select a non-archived journey → edit form prefilled from local storage → modify fields → validate → execute a local update → return to journey details with updated dates and summary. Cancel returns without a write. Validation errors remain attached to fields. Persistence or not-found errors leave the form open with entered values intact.

## Data and interface contracts

- `UpdateJourneyInput`: stable journey `id`, title, mode, optional description, optional local planned start date/time.
- `UpdateJourneyResult`: success; validation failure with field errors; not-found/read-only; persistence failure.
- `JourneyRepository.getById(id)`: return saved summary or `undefined`.
- `JourneyRepository.updateDetails(id, expectedLifecycle, validatedFields)`: parameterized update restricted to the expected, non-archived lifecycle; return whether exactly one row changed.
- List ordering remains `created_at DESC, id DESC`; editing does not reorder a journey because `created_at` is immutable.

## Boundaries

The details screen exposes an accessible edit action for non-archived journeys. The form owns input and field errors. The SQLite adapter owns SQL and distinguishes a zero-row update from a database error. Archived journeys remain read-only.

## Failure and offline behavior

No network operation is added. Load failure is shown separately from an empty or missing journey. A not-found/not-editable result does not create a record. A failed update does not show success; the edit form retains entered values for retry. A single SQL `UPDATE` statement is atomic in SQLite.

## Data integrity and privacy

Use bound parameters. The update statement must leave `id`, `created_at`, and `lifecycle` unchanged. Do not log user-entered journey details. This feature adds no permissions or external services.

## Implementation

1. Load a selected journey and enforce the expected lifecycle in the repository update.
2. Reuse shared validation and the save/discard/cancel flow.
3. Keep `id`, `created_at`, and lifecycle unchanged while updating journey details.

Affected files: `src/application/journeys.ts`, `src/infrastructure/sqlite/SQLiteJourneyRepository.ts`, `src/features/journeys/JourneyListScreen.tsx`, `src/features/journeys/JourneyFormScreen.tsx`, and associated tests. No database migration or new package is proposed.

## Implementation status

The approved plan is implemented. Unit/use-case and repository mock tests pass, TypeScript checks pass, and the Android JavaScript bundle exports. Device UI, actual SQLite behavior, offline save, and restart persistence remain for the user's manual phone validation.
