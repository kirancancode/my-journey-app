# Journey Lifecycle — requirements

**Status:** Approved and implemented; device UI acceptance pending user phone validation
**Version:** 0.1  
**Traceability:** BR-002; BR-012; NFR-001, NFR-002, NFR-006

## Overview and user problem

Journeys currently remain Draft forever. Travelers need to distinguish an idea from a planned trip, an active trip, a completed record, and an archived record while retaining the same journey history.

## Business value

Lifecycle status makes the journal useful for both upcoming and completed travel and provides a base for upcoming-journey and active-tracking features.

## Scope

- Support the lifecycle values Draft, Planned, Ongoing, Completed, and Archived.
- Provide explicit user actions to make valid forward transitions.
- Permit a Draft journey to start directly as Ongoing for an unplanned journey.
- Permit an unfinished Draft, Planned, or Ongoing journey to be Archived; permit Completed to be Archived.
- Keep archived records in local storage and visible in the journey list with an Archived status.
- Preserve journey identity and creation timestamp when status changes.
- Support transitions offline.
- Add a transactional version-1-to-version-2 SQLite migration that preserves all existing journeys.

## Proposed transition rules

| Current status | Allowed next status |
|---|---|
| Draft | Planned, Ongoing, Archived |
| Planned | Ongoing, Archived |
| Ongoing | Completed, Archived |
| Completed | Archived |
| Archived | None (terminal) |

Returning a completed journey to Ongoing and unarchiving are not supported in this proposal. Status history/audit records are out of scope.

## Out of scope

GPS start/stop behavior, automatic status changes from tracking, start/end timestamps, planned/actual route or distance, editing non-Draft journey fields, deleting records, unarchiving, status history, dashboard counts, upcoming notifications, synchronization, and export changes.

## User stories

- US-JLC-001: As a traveler, I want to mark a Draft as Planned or Ongoing so its status reflects my intent.
- US-JLC-002: As a traveler, I want to complete or archive a journey while preserving its record.
- US-JLC-003: As an offline traveler, I want status changes and the migrated list to work without internet.
- US-JLC-004: As a traveler with existing records, I want a software update to preserve all my Draft journeys.

## Functional requirements

- FR-JLC-001: The application shall display the current lifecycle status on each journey list item.
- FR-JLC-002: The application shall offer only transitions allowed by the transition table.
- FR-JLC-003: A successful transition shall update the existing journey row, preserving ID, creation timestamp, and all other journey fields.
- FR-JLC-004: A transition shall be rejected if the journey is missing, its current status differs from the status observed by the user, or the transition is not allowed.
- FR-JLC-005: Archived journeys shall remain stored and visible in the list with Archived status.
- FR-JLC-006: The application shall migrate existing version-1 databases to version 2 without losing or silently changing journey rows.
- FR-JLC-007: Migration failure shall leave the prior version-1 database usable and unchanged.

## Non-functional requirements

- NFR-JLC-001: Status transitions and migration shall work offline.
- NFR-JLC-002: Each status update shall be an atomic compare-and-set operation.
- NFR-JLC-003: The schema migration shall be transactional and preserve record count and values.
- NFR-JLC-004: Domain transition rules shall be testable without UI or SQLite.
- NFR-JLC-005: No transition shall silently delete or overwrite journey data.

## Data requirements

Lifecycle storage is a constrained enum. Migration version 2 rebuilds the `journeys` table with the five allowed status values, copies every existing version-1 field unchanged, retains the creation-order index, and updates `PRAGMA user_version` only on successful commit. Status transition updates use both journey ID and expected current status in the `WHERE` clause.

## Assumptions and open questions

- This proposal treats Archived as terminal and keeps archived records in the normal list rather than hiding them.
- A Draft may transition directly to Ongoing to support unplanned trips.
- Status transition history is not retained; the current status is the source of truth.
- If these transition rules or archive visibility differ from expected product behavior, revise this proposal before implementation.
