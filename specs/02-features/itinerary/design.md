# Itinerary — design

**Status:** Approved implementation design, version 1.0

## User flow

Journey card ? Itinerary ? add/edit day ? day card with ordered schedule ? add/edit item. The itinerary screen has a back path. Create/edit forms validate before saving and retain values after errors. Delete actions require confirmation; deleting a day also states that its items will be removed. Archived journeys show the same data without mutation controls.

## Version 3 schema

- `journey_days`: ID, journey ID, positive day number, ISO travel date, optional start/end destinations, optional planned/actual kilometers, created/updated timestamps. Unique `(journey_id, day_number)` and `(journey_id, travel_date)`. Foreign key to journey with cascade for an explicitly deleted journey.
- `itinerary_items`: ID, journey day ID, non-negative position, constrained kind, required title, optional details/place/local times, created/updated timestamps. Unique `(journey_day_id, position)`. Day deletion cascades items.
- Migration 2?3 creates these empty tables/indexes in one transaction and advances `user_version` only on commit. Existing journey rows remain untouched.

## Interfaces

`ItineraryRepository` provides ordered day/item lists, create/update/delete, and next position. Application use cases validate fields, forbid edits for Archived journeys, and distinguish not-found, duplicate/conflict, validation, and persistence errors. SQLite enforces foreign keys and uniqueness. All SQL values are bound.

## UI components

`JourneyItineraryScreen` loads a journey's days and each day's items. `JourneyDayForm` and `ItineraryItemForm` use plain text/date/time inputs with field errors. Day cards summarize destinations and kilometers; item rows show kind, title, place, and times. This slice uses a small number of days per journey and loads items per day for simplicity.

## Risks and assumptions

- No timezone is attached to a date or time; times are local wall-clock values for the journey day.
- Unique date/day-number constraints may surface as conflict errors; original rows must remain unchanged.
- Distance is user-entered and is not reconciled with GPS until the tracking feature.
- Mileage, currency, expense, journal, and media data are separate features linked by journey/day IDs.

