# Delete journey — requirements

**Status:** Approved for implementation under the user's whole-application authorization. Version 1.0.

## Objective

Allow the owner to permanently remove a journey and its journey-specific records with explicit confirmation and predictable media ownership behavior.

## Functional requirements

- FR-JDL-001: The user can delete a journey in any lifecycle state.
- FR-JDL-002: Deletion requires explicit confirmation describing the permanent removal of journey details and associated itinerary, routes, expenses/budgets, journal entries, GPS sessions/points, and media associations.
- FR-JDL-003: The database deletes journey-owned child records transactionally according to foreign-key cascade rules. Vehicle maintenance/service records survive and lose only their journey link.
- FR-JDL-004: Removing media associations never deletes referenced original gallery/document files.
- FR-JDL-005: App-managed Journey Highlight copies for the journey are deleted after the database deletion succeeds. Failed file cleanup is reported as a partial cleanup; no source reference is deleted.
- FR-JDL-006: If journey lookup or database deletion fails, do not delete any managed media files; keep the journey visible and report a retryable error.
- FR-JDL-007: On success, remove the journey from the list and report completion, including any managed-file cleanup failures.

## Non-functional requirements

- NFR-JDL-001: Confirmation and deletion work offline.
- NFR-JDL-002: Database deletion is atomic; a failed transaction leaves the journey and child rows unchanged.

## Out of scope

Undo, trash/recycle bin, deletion of original provider files, deleting a vehicle because a journey is deleted, or syncing deletion to a service.
