# Vehicle management — requirements

**Status:** Implemented under the user's whole-app authorization

## Objective

Maintain local records for vehicles used on journeys and track their odometer, fuel, and maintenance history.

## Scope and stories

- US-VEH-001: Add and maintain multiple vehicles with mode, make, model, nickname, and optional registration identifier.
- US-VEH-002: Associate a journey with one vehicle; changing or removing a vehicle must not delete the journey.
- US-VEH-003: Record dated odometer observations, fuel fills, and maintenance services.
- US-VEH-004: Review per-vehicle journey distance, fuel efficiency where records allow it, and maintenance history offline.

## Functional requirements

- FR-VEH-001: Create, edit, list, and delete vehicles. Deleting a vehicle shall preserve journeys and unlink them.
- FR-VEH-002: A vehicle shall have a supported travel mode, display name, optional make/model/identifier, and timestamps.
- FR-VEH-003: A journey may refer to one vehicle; missing or deleted vehicles shall not hide or delete a journey.
- FR-VEH-004: Record odometer readings with date, non-negative kilometers, and optional journey association.
- FR-VEH-005: Record fuel events with date, odometer, positive liters, amount, and ISO 4217 currency.
- FR-VEH-006: Record maintenance with date, description, optional odometer, optional cost and currency.
- FR-VEH-007: Show chronological vehicle history and derived distance/fuel efficiency where enough compatible observations exist.
- FR-VEH-008: Reject invalid entries and preserve existing rows; all operations work offline.
- FR-VEH-009: A vehicle linked to any journey or history row cannot be hard deleted; remove it through an explicit archive action that preserves history.
- FR-VEH-010: Odometer, fuel, and maintenance event forms shall select a calendar date and HH:MM time, defaulted to the current local date/time; selected event times persist offline.
- FR-VEH-011: Fuel purchases and maintenance entries may be linked to a non-archived journey using the same vehicle. Journey details show purchased fuel volume, spend per currency, and linked maintenance entries.
- FR-VEH-012: Record dated accessory purchases linked to a matching non-archived journey and vehicle, with description and optional odometer and cost. Show these in journey details and vehicle history; deleting a journey retains vehicle history.
- FR-VEH-013: Journey details shall offer fuel, service/repair, and accessory entry for its selected active vehicle. Entries are linked to that journey and retained in vehicle history; archived journeys and vehicles cannot receive new entries.
- FR-VEH-014: Journey Started and Reached events may record opening and closing odometer readings linked to the journey and its selected vehicle; closing shall not be lower than opening.
- FR-VEH-015: Vehicle history shall distinguish journey opening/closing odometer records from manual readings, and journey details shall show odometer distance separately from GPS distance.
- FR-VEH-014: Journey Started and Reached events may record opening and closing odometer readings linked to the journey and its selected vehicle; closing shall not be lower than opening.
- FR-VEH-015: Vehicle history shall distinguish journey opening/closing odometer records from manual readings, and journey details shall show odometer distance separately from GPS distance.

## Data rules

- Vehicle types reuse `motorcycle`, `car`, `bicycle`, `walking`, `public_transportation`, `other` travel-mode identifiers, but only motor vehicles are eligible for fuel entries.
- Names are required, trimmed, 1–120 Unicode code points. Optional make/model/identifier are trimmed and limited to 120.
- Odometer values are non-negative decimal kilometers. Events are ordered by event date and creation time; recorded values may not decrease from the immediately previous dated observation unless the user explicitly marks a correction (correction flow deferred; decreasing readings are rejected in v1).
- Fuel liters must be positive. Monetary values are stored as integer minor units and currency as uppercase three-letter ISO code. Each fuel event has a currency; totals/efficiency do not combine currencies.
- Fuel efficiency is derived only between consecutive fuel events with increasing odometer values, using summed liters over distance. It is not shown until two valid fuel entries exist.
- Maintenance date/description are required; cost and odometer are optional.

## Non-functional and interaction requirements

- NFR-VEH-001: Reads/writes work without network; SQLite is authoritative.
- NFR-VEH-002: Vehicle edits, journey association, and event inserts use bound parameters and transactions where related rows change.
- NFR-VEH-003: Vehicle removal cannot cascade into journey or maintenance/fuel history deletion.
- NFR-VEH-004: All derived values are labeled and omitted when source data is insufficient.
- Vehicle and history forms show field errors, repository failures, and duplicate/conflict states without discarding typed values.

## Out of scope

Fuel price recommendations, automatic vehicle recognition, OBD integration, service reminders/notifications, cloud sync, cross-currency conversion, and automatic maintenance schedules.
