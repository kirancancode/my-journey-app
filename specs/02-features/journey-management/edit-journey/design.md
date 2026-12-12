# Journey Editing — design

**Status:** Approved implementation design, version 0.1 (2026-12-10)

## Proposed flow

Journey list → select a Draft journey → edit form prefilled from local storage → modify fields → validate → execute a local update → return to the list with updated details. Cancel returns to the list without a write. Validation errors remain attached to fields. Persistence or not-found errors leave the form open with entered values intact.

## Data and interface contracts

- `UpdateJourneyInput`: stable journey `id`, title, mode, optional description, optional date-only planned start.
- `UpdateJourneyResult`: success with updated summary; validation failure with field errors; not-found/not-editable; persistence failure.
- `JourneyRepository.getById(id)`: return saved summary or `undefined`.
- `JourneyRepository.updateDraft(id, validatedFields)`: parameterized single-statement update restricted to `lifecycle = 'draft'`; return whether exactly one row changed.
- List ordering remains `created_at DESC, id DESC`; editing does not reorder a journey because `created_at` is immutable.

## Boundaries

The list screen exposes an accessible edit action. The form owns only draft input and field errors. An application use case loads the selected journey, validates edits, and calls repository methods. The SQLite adapter owns SQL and distinguishes a zero-row update from a database error. UI code does not execute SQL.

## Failure and offline behavior

No network operation is added. Load failure is shown separately from an empty or missing journey. A not-found/not-editable result does not create a record. A failed update does not show success; the edit form retains entered values for retry. A single SQL `UPDATE` statement is atomic in SQLite.

## Data integrity and privacy

Use bound parameters. The update statement must leave `id`, `created_at`, and `lifecycle` unchanged. Do not log user-entered journey details. This feature adds no permissions or external services.

## Proposed implementation plan (after approval)

1. Add `getById` and `updateDraft` to the repository contract and SQLite adapter.
2. Add a typed update use case that reuses domain validation.
3. Make Draft list cards open the edit form and add a cancel/save flow.
4. Add unit tests for prefilled data contract, validation/no-write, missing row, persistence failure, and metadata preservation; add device acceptance checks.
5. Update the feature tasks and changelog with evidence.

Affected files: `src/application/journeys.ts`, `src/infrastructure/sqlite/SQLiteJourneyRepository.ts`, `src/features/journeys/JourneyListScreen.tsx`, `src/features/journeys/JourneyFormScreen.tsx`, and associated tests. No database migration or new package is proposed.

## Implementation status

The approved plan is implemented. Unit/use-case and repository mock tests pass, TypeScript checks pass, and the Android JavaScript bundle exports. Device UI, actual SQLite behavior, offline save, and restart persistence remain for the user's manual phone validation.
