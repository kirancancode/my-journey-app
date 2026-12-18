# Journey Management — requirements

**Status:** Approved by user on 2026-12-10 for the first create/list slice

**Version:** 0.2

**Traceability:** BR-001, BR-002, BR-011; NFR-001, NFR-002, NFR-006

## Overview and user problem

A traveler needs a durable place to begin recording a journey, including while offline. The first slice establishes a locally persisted journey and a way to find it again, without taking on route, tracking, itinerary, or media complexity.

## Business value

Creates the first useful unit of the lifetime travel journal and validates the proposed local persistence boundary before dependent features are built.

## Scope

- Create a journey with title and travel mode; optional description and planned start date.
- New records begin in Draft lifecycle state.
- Journeys may store independent From/To endpoint names; the To value initially follows From and can be edited separately.
- A new journey may optionally select an active vehicle; journeys without a vehicle continue to use their selected travel mode.
- List locally saved journeys in a simple most-recently-created ordering.
- Validate input and report persistence errors without losing the entered form during the current flow where feasible.
- Works without network access.

## Out of scope

Search/filter, sync, and export/import.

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
- FR-JRN-016: Journey start date and local time shall use the shared calendar/time selector, default to the current local date and time, and persist in SQLite.
- FR-JRN-017: The journey form shall save optional From and To endpoint names independently, defaulting To to From until edited.
- FR-JRN-018: The Started event shall save its local event time and available GPS position; recording a first Started event moves a Draft or Planned journey to Ongoing.
- FR-JRN-019: The final Reached event shall save its local event time and available GPS position and move an Ongoing journey to Completed. Correcting a saved event time shall retain its captured GPS location.
- FR-JRN-020: Journey endpoints and event details shall be journey-owned and persist independently of itinerary-day creation, ordering, and deletion.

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

## Resolved slice decisions

- The title is trimmed before validation and persistence; it must contain 1–120 Unicode code points.
- The optional planned start is a calendar date in `YYYY-MM-DD` format, interpreted as a date rather than an instant or timezone-bearing timestamp.
- Description is trimmed; an empty result is stored as absent.
- This slice supports the Expo SDK's configured Android/iOS minimums; exact device/OS release certification remains part of platform validation.
- The initial empty state, confirmation, and persistence error use plain in-app copy; localization is not included in this slice.

## Open decisions

- Numeric performance targets, accessibility audit baseline, and release device matrix remain cross-cutting quality decisions.

## Journey list and details hub (approved UI evolution)

- FR-JRN-010: The journey list shall group records in Planned, Completed, Ongoing, Drafts, Archived order, hiding empty groups.
- FR-JRN-011: A journey row shall show its title, journey date or date range, distance, tracked duration, lifecycle status, and associated vehicle mode icon.
- FR-JRN-012: Selecting any part of a journey row shall open that journey's details hub.
- FR-JRN-013: Journey Details shall expose existing itinerary, routes, tracking, expenses, journal, media, export, edit, status, duplicate, and delete operations.
- FR-JRN-014: Journey subfeatures shall return to Journey Details through the bottom navigation action and Android system Back; Journey Details shall return to the list.
- NFR-JRN-005: Summary values shall be read from local SQLite-derived journey-day, GPS-session, and vehicle data without a network request or schema migration.
- FR-JRN-015: The user shall be able to choose or clear the optional planned start date using an in-app calendar while creating or editing a journey; the stored value shall remain a local-calendar `YYYY-MM-DD` date.
- NFR-JRN-006: Calendar selection shall work offline and avoid timezone conversion that can change the selected calendar date.
