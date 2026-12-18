# Manual multi-stop day planning — technical design

**Status:** Implemented; physical-device acceptance remains pending.

## Interaction

The itinerary's add/edit day action opens a full-screen form above the app navigation. It contains day number, date, ordered place names, manual planned kilometers, and Save/Cancel. Places can be added, removed, and moved up/down.

## Components and contracts

- `JourneyItineraryScreen` owns the full-screen day form and loads saved stop lists.
- `validateJourneyDay` validates day fields, non-negative distances, and non-empty place names up to 160 characters.
- `saveJourneyDay` creates stable IDs and passes the day and ordered stops to `ItineraryRepository`.
- `SQLiteItineraryRepository` creates or updates the day and ordered places within one transaction, retaining existing stop IDs and associations.
- Place rows carry pending/arrived/completed status, arrival and separate physical departure timestamps. Completed is an untimed follow-up state.
- The first pending place across the itinerary is Up Next. Arrival captures time and GPS where available; multiple places may be arrived. Visit times can be corrected without changing GPS.
- Add stop next appears after the latest departed place and its queued detours, inserting a pending detour before the next planned place.
- A detour uses the same detail, progress, costs, media, and status operations as a planned place. Its only special presentation is a DETOUR badge in the timeline.
- Activities and other itinerary items are interleaved with places by planned/recorded time when available, preserving each source order when time is missing; there is no separate activities section.
- Each day shows its total journey-relative date and the itinerary's total day count. New day number/date defaults follow the timeline. Changing journey start date rebases displayed day dates without rewriting saved dates.
- Opening a timeline place presents editable place name/notes, stop-linked expenses, selected photos/videos, and status actions inside Itinerary. Details remain editable after completion.
- Stop costs are created and managed from the stop detail inside Itinerary, using existing expense category, currency, date, notes, and receipt behavior with both day and stop associations; day totals remain visible.
- Cost entry uses the shared local calendar and 24-hour time field; migration 17 stores `spent_time` while retaining the date-only `spent_on` value for daily reporting. Migration 18 stores optional journey `planned_start_time` and day `travel_time` fields.
- Days use a single-open accordion. Consecutive-place legs show GPS distance and departure-to-next-arrival time only when available; day summaries aggregate known transit legs.
- A past, uncompleted journey remains incomplete until the user explicitly marks it Completed; elapsed dates never auto-complete a journey.
- Selected media retain existing reference/highlight behavior and are associated with both day and stop. Removing an association never deletes the source file.
- Directions links open Google Maps externally; they do not call a paid directions API.
- Journey From/To locations and Started/Reached time, GPS, and odometer fields are stored on the journey, not on day-stop rows. The first and final day show those endpoints when days exist; deleting or reordering days cannot replace endpoint identity.
- Started/Reached event time corrections preserve the event's recorded coordinates. Changing an endpoint name clears that endpoint's old event and odometer data so it is not misattributed to a new location.
- Started and Reached events move a journey into Ongoing and Completed respectively. The Started-to-Reached interval is shown separately from the sum of GPS tracking sessions.
- A recorded endpoint odometer creates a typed vehicle-history row associated with both its vehicle and journey; endpoint opening/closing odometer difference remains separate from GPS distance.
- Available GPS and event-time legs include the first Started-to-place leg and the final place-to-Reached leg, and a leg crossing dates remains attributed to its departure day.

## Data and compatibility

Schema migration 20 adds the current visit status and a separate physical departure timestamp. Migration 21 adds journey-owned endpoints and typed journey odometer event records. Legacy completion timestamps are not interpreted as physical departures. Deleting a stop preserves day-linked expenses/media while clearing their optional stop associations.

## Failure behavior

Validation errors keep the form mounted. Day and stop persistence either both commit or both roll back. Archived journeys remain read-only.
