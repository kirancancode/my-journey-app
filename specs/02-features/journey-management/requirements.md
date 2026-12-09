# Journey Management — requirements

**Status:** Proposed, awaiting explicit approval  
**Version:** 0.1  
**Traceability:** BR-001, BR-002, BR-011; NFR-001, NFR-002, NFR-006

## Overview and user problem

A traveler needs a durable place to begin recording a journey, including while offline. The first slice establishes a locally persisted journey and a way to find it again, without taking on route, tracking, itinerary, or media complexity.

## Business value

Creates the first useful unit of the lifetime travel journal and validates the proposed local persistence boundary before dependent features are built.

## Scope

- Create a journey with title and travel mode; optional description and planned start date.
- New records begin in Draft lifecycle state.
- List locally saved journeys in a simple most-recently-created ordering.
- Validate input and report persistence errors without losing the entered form during the current flow where feasible.
- Works without network access.

## Out of scope

Editing, deleting, duplicating, lifecycle transitions beyond initial Draft, planned/ongoing/completed/archive flows, dates beyond optional planned start, stops, maps, GPS, vehicles, itinerary, expenses, journal/media, dashboard, search/filter, sync, and export/import.

## User stories

- US-JRN-001: As a traveler, I want to create a named journey with its travel mode so I can begin keeping a record.
- US-JRN-002: As a traveler, I want to see journeys I have saved so I can confirm my record was kept.
- US-JRN-003: As an offline traveler, I want creation to work without internet so connectivity does not control my journal.

## Functional requirements

- FR-JRN-001: The user shall be able to enter a non-empty journey title.
- FR-JRN-002: The user shall select one supported travel mode: motorcycle, car, bicycle, walking, public transportation, or other.
- FR-JRN-003: The user may enter an optional description and planned start date.
- FR-JRN-004: A successfully created journey shall be assigned a stable identifier, creation timestamp, and Draft lifecycle state.
- FR-JRN-005: The application shall persist journey data locally and show saved journeys after returning to the list or restarting the app.
- FR-JRN-006: The journey list shall show title, travel mode, Draft status, and creation or planned date when available.
- FR-JRN-007: Invalid input shall be explained inline or in an accessible form-level error and shall not be saved.
- FR-JRN-008: If persistence fails, the application shall report failure and keep the user-provided form values available for retry where feasible.
- FR-JRN-009: The journey list shall order records by creation time, newest first, with a deterministic tie-breaker.

## Non-functional requirements

- NFR-JRN-001: Create and list shall not require network access.
- NFR-JRN-002: A journey write shall be atomic; users shall not see a partially created journey.
- NFR-JRN-003: Journey validation and lifecycle defaults shall be testable without UI or native service dependencies.
- NFR-JRN-004: The user shall receive a clear saved confirmation only after durable local persistence succeeds.

## Assumptions and dependencies

- Proposed supported modes and Draft default follow product requirements.
- Initial slice stores only fields required by this specification; schema expansion requires versioned migrations.
- SQLite, React Native, and TypeScript are preferred architecture choices but concrete libraries/runtime are not yet selected.
- No existing production database or user records are present in this repository.

## Open decisions

- Whether title normalization trims whitespace and whether maximum length is 120 or another value.
- Date-only versus timestamp semantics for planned start date and the chosen timezone representation.
- Supported device OS versions, accessibility requirements, and numeric performance targets.
- Exact empty-list, save-confirmation, and persistence-error copy.
