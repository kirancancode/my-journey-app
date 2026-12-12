# Duplicate journey — requirements

**Status:** Approved for implementation under the user's whole-application authorization. Version 1.0.

## Objective

Let travelers reuse a journey's basic planning details without altering its saved history.

## Stories

- US-JDU-001: As a traveler, I can duplicate a journey to start a new plan from its basic details.

## Functional requirements

- FR-JDU-001: The user can duplicate any existing journey, including Archived journeys.
- FR-JDU-002: Duplication creates a new journey with a new stable ID, current creation timestamp, and Draft lifecycle.
- FR-JDU-003: Copy title with a ` (copy)` suffix, travel mode, description, and planned start date. Truncate the source title as needed to keep the resulting title within the existing 120 Unicode code point limit.
- FR-JDU-004: Do not copy vehicle association, itinerary days/items, route alternatives, expenses/budgets, journal entries, GPS sessions/points, or media. These remain associated only with the source journey.
- FR-JDU-005: Source journey fields and related records remain unchanged if duplication succeeds or fails.
- FR-JDU-006: If the source no longer exists or local persistence fails, explain the failure and do not show a duplicate as saved.

## Non-functional requirements

- NFR-JDU-001: Duplication works offline and commits atomically through the existing local journey repository.
- NFR-JDU-002: Duplicate IDs are generated locally and do not require network access.

## Out of scope

Cloning itinerary, routes, vehicle association, or any historical/actual data; customizing the generated title before save; duplicate detection across backups.
