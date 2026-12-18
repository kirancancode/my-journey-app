# Itinerary — design

**Status:** Implemented; physical-device acceptance remains pending.

## User flow

Journey card ? Itinerary ? add/edit day ? day card with a unified place/activity timeline ? add/edit item. New days receive the next day number and date by default. Displayed day dates follow the journey start date by day-number offset, without rewriting stored dates. The itinerary header shows the total day count. Archived journeys show the same data without mutation controls.

## Version 3 schema

- `journey_days`: ID, journey ID, positive day number, ISO travel date, optional start/end destinations, optional planned/actual kilometers, created/updated timestamps. Unique `(journey_id, day_number)` and `(journey_id, travel_date)`. Foreign key to journey with cascade for an explicitly deleted journey.
- `itinerary_items`: ID, journey day ID, non-negative position, constrained kind, required title, optional details/place/local times, created/updated timestamps. Unique `(journey_day_id, position)`. Day deletion cascades items.
- Migration 2?3 creates these empty tables/indexes in one transaction and advances `user_version` only on commit. Existing journey rows remain untouched.

## Interfaces

`ItineraryRepository` provides ordered day/place/item lists, create/update/delete, progress updates, and next position. Application use cases validate fields, forbid edits for Archived journeys, and distinguish not-found, duplicate/conflict, validation, and persistence errors. SQLite enforces foreign keys and uniqueness. All SQL values are bound.

## UI components

`JourneyItineraryScreen` loads a journey's days, places, items, expenses, and GPS sessions. The unified timeline interleaves activities and places by available planned/recorded time while preserving each source order when time is missing. Add stop next follows the latest departed place and queued detours. A detour uses the regular place detail operations and receives a DETOUR label only in the timeline. Consecutive places show GPS route distance and departure-to-arrival elapsed time only when available. Journey-owned From/To endpoints appear at the beginning/end of the itinerary when days exist; Started/Reached events can be corrected while retaining captured GPS.

## Risks and assumptions

- No timezone is attached to a date or time; times are local wall-clock values for the journey day.
- Unique date/day-number constraints may surface as conflict errors; original rows must remain unchanged.
- Planned/actual day distance remains user-entered; GPS leg metrics are independent recorded measurements.
- Mileage, currency, expense, journal, and media data are separate features linked by journey/day IDs.

