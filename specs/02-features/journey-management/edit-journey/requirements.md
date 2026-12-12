# Journey Editing — requirements

**Status:** Approved by user on 2026-12-10 to proceed with the product requirements  
**Version:** 0.1  
**Traceability:** BR-002; NFR-001, NFR-002, NFR-006

## Overview and user problem

After saving a Draft journey, a traveler may need to correct its title, mode, description, or planned start date. The current create/list slice has no way to change a saved record.

## Business value

Lets users maintain accurate Draft journey details locally before additional lifecycle, itinerary, and tracking features are added.

## Scope

- Open a saved Draft journey from the journey list for editing.
- Prefill the form with the saved title, mode, optional description, and optional planned start date.
- Allow the user to update those fields using the existing Journey Management validation rules: trimmed title of 1–120 Unicode code points; one supported travel mode; optional trimmed description; optional valid `YYYY-MM-DD` date.
- Persist the update locally and refresh the journey list after success.
- Preserve the journey ID, original creation timestamp, and Draft lifecycle.
- Support editing and validation without network connectivity.
- Handle a journey that disappears or becomes unavailable before save without creating a replacement record.

## Out of scope

Lifecycle transitions; editing non-Draft journeys; dates beyond the existing planned start date; origin, destination, stops, vehicles, routes, tracking, itinerary, expense, journal/media associations; delete, archive, or duplicate; synchronization; import/export; conflict resolution across devices.

## User stories

- US-JED-001: As a traveler, I want to reopen a Draft journey with its saved values so I can correct or complete its basic details.
- US-JED-002: As a traveler, I want valid edits to remain saved locally so my journey record stays accurate while offline.
- US-JED-003: As a traveler, I want invalid or failed edits to leave the original saved record intact and my current input available to correct or retry.

## Functional requirements

- FR-JED-001: The user shall be able to open an existing Draft journey from its journey list item.
- FR-JED-002: The edit form shall be prefilled with the selected journey's saved editable fields.
- FR-JED-003: The user shall be able to update title, travel mode, description, and planned start date.
- FR-JED-004: The application shall apply the same validation rules as journey creation and shall not persist invalid edits.
- FR-JED-005: A successful update shall preserve the journey identifier, `created_at`, and lifecycle, and shall show the updated values in the list.
- FR-JED-006: If the selected journey no longer exists or cannot be edited, the application shall show a clear error and shall not insert a new journey.
- FR-JED-007: If persistence fails, the application shall report failure and keep the edited input available for retry.
- FR-JED-008: Cancel shall return to the list without writing changes.

## Non-functional requirements

- NFR-JED-001: Editing shall work without network access.
- NFR-JED-002: An edit shall be atomic; readers shall observe either the previous full record or the updated full record.
- NFR-JED-003: Validation and edit use-case rules shall be testable without UI or native services.
- NFR-JED-004: A saved confirmation shall appear only after the local update succeeds.

## Data requirements

No schema change is expected. Update only `title`, `mode`, `description`, and `planned_start_date` for the matching Draft `id`. Do not modify `id`, `lifecycle`, or `created_at`. A zero-row update is a not-found/not-editable result and must not fall back to insert.

## Assumptions and open questions

- The journey list card is the entry point; it will become an accessible button that opens an edit form for the selected Draft.
- Existing creation validation, travel-mode labels, date-only semantics, and persistence adapter will be reused.
- This slice has no concurrent multi-device writes; last-write conflict policy is out of scope.
- Product accessibility and release-device baseline decisions remain cross-cutting requirements.
