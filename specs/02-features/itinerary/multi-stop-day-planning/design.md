# Manual multi-stop day planning — technical design

**Status:** Approved scope; implementation underway. Google Maps integration is parked.

## Interaction

The itinerary's add/edit day action opens a full-screen form above the app navigation. It contains day number, date, an ordered list of place-name fields, manual planned and actual kilometers, and Save/Cancel. Places can be added, removed, and moved up/down. Existing itinerary items remain in their current editor.

## Components and contracts

- `JourneyItineraryScreen` owns the full-screen day form and loads saved stop lists.
- `validateJourneyDay` validates day fields, non-negative distances, and non-empty place names up to 160 characters.
- `saveJourneyDay` creates stable IDs and passes the day and ordered stops to `ItineraryRepository`.
- `SQLiteItineraryRepository` creates or updates the day and replaces its ordered stop rows within one transaction.
- Place rows carry pending/ongoing/completed status and actual arrival/completion timestamps. Plan edits update stable stop IDs in place, preserving progress through reorder and name edits.
- The first pending planned place is Up Next. Arrived captures local timestamp and GPS where available; Complete captures departure timestamp/GPS. Only one place may be ongoing.
- During transit after completing a place, Add detour captures current timestamp/GPS, inserts an ongoing detour before Up Next, and preserves later place progress by stable ID.
- Opening a timeline place presents editable place name/notes, stop-linked expenses, selected photos/videos, and status actions inside Itinerary. Details remain editable after completion.
- Stop costs are created and managed from the stop detail inside Itinerary, using existing expense category, currency, date, notes, and receipt behavior with both day and stop associations; day totals remain visible.
- Cost entry uses the shared local calendar and 24-hour time field; migration 17 stores `spent_time` while retaining the date-only `spent_on` value for daily reporting. Migration 18 stores optional journey `planned_start_time` and day `travel_time` fields.
- Journey-level Expenses, Journal, and Photos/Videos are aggregate read-only screens; edits occur from place details inside Itinerary. Days use a single-open accordion. Completed-so-far distance uses GPS points bounded by first completion arrival and latest departure for that date; elapsed time uses those completion timestamps.
- Selected media retain existing reference/highlight behavior and are associated with both day and stop. Removing an association never deletes the source file.
- No network service or map SDK participates in this feature.

## Data and compatibility

Schema migration 12 to 13 adds ordered `journey_day_stops`; migration 13 to 14 adds status and actual timestamps; migration 14 to 15 adds coordinates and planned/detour type; migration 15 to 16 adds stop notes, arrival coordinates, and nullable stop IDs on expenses/media. Older rows migrate as pending planned stops without actual data. Deleting a stop preserves day-linked expenses/media while clearing their optional stop associations. Existing day fields remain unchanged and planned distance remains manually entered.

## Failure behavior

Validation errors keep the form mounted. Day and stop persistence either both commit or both roll back. No provider failure exists because no provider is called. Archived journeys remain read-only.

## Deferred integration

Google Maps/Places/Routes work resumes only when requested after the user's manual device testing and UI customization. At that point, update the requirements and design first, including credentials, billing, offline fallback, retention, privacy, attribution, and backup behavior.
