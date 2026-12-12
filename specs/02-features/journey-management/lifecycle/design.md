# Journey Lifecycle — design

**Status:** Implemented design, version 0.1 (2026-12-10)

## Proposed interaction

Each journey card shows its status and an accessible status action. Selecting the action shows only valid next states from the current transition table. Selecting a state requests confirmation for Archive, applies a compare-and-set update, then refreshes the list. Invalid/stale transitions show a non-destructive message. Status change does not update `created_at` or editable journey fields.

## Contracts

- `JourneyLifecycle`: `draft | planned | ongoing | completed | archived`.
- `transitionJourney(repository, id, expectedStatus, nextStatus)`: returns success, invalid-transition, not-found/stale, or persistence failure.
- Repository transition operation binds the target status, ID, and expected status; returns true only when one row changes.
- Domain transition matrix is pure and independently testable.

## Migration 1 → 2

Within one SQLite transaction: create a replacement `journeys` table with the expanded lifecycle check and all current columns/constraints; copy every column for every row; compare copied row count with source row count; drop the old table; rename the replacement; recreate the creation-order index; set `user_version = 2`. Any exception rolls back the transaction. Migration does not synthesize dates or alter Draft records.

Migration tests use a version-1 fixture with multiple Draft records and optional fields populated/empty, then verify version, row count, field equality, and constraints. A forced failure must retain the original schema/data and version.

## Failure behavior and privacy

Offline status writes use local SQLite only. A zero-row compare-and-set is reported as a stale or missing journey, not success. Migration errors block database startup and provide a safe retry/error state; never drop the existing database as an automatic recovery attempt. Status changes reveal no new data and require no permissions.

## Implementation status

- Implemented schema version 2 with transactional migration from version 1 and rollback coverage.
- Implemented lifecycle domain policy, compare-and-set use case/repository operation, and list status actions.
- No new package or network service was added.
- Manual status-action UI and offline behavior on an Android phone remain unverified.
