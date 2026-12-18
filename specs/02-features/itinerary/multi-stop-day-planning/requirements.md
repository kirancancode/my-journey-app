# Manual multi-stop day planning — requirements

**Status:** Implemented; device validation pending
**Version:** 0.2  
**Traceability:** BR-002, BR-003, BR-005; NFR-001, NFR-002, NFR-006

## Problem and value

A travel day can include several places. The day editor needs enough room for a phone form and must let the traveler record the ordered places and planned distance without a network connection.

## Scope

- Add and edit travel days in a full-screen form.
- Enter any number of named places manually, remove places, and move them up or down.
- Enter planned day distance manually; derive available actual transit metrics from GPS and visit events.
- Track each place as pending, arrived, or completed; completion is untimed and departure is a separate event.
- Capture arrival GPS coordinates when available; GPS unavailability shall not block arrival.
- Add a next stop after the latest departed place and queued detours; new detours start pending before the next planned place.
- Review places in an ordered timeline instead of a single arrow-separated line.
- Open each timeline entry to manage its notes, stop-linked costs, and selected photos within Itinerary; details remain editable after completion.
- Record costs with existing expense category, currency, date, notes, and receipt behavior, but associate each expense with the stop as well as the day.
- Show the next pending place as Up Next. Planned places and detours retain event order and show recorded dates/times.
- Save places in order in local SQLite as part of the same transaction as their parent day.
- Show activities and other itinerary items in the same timeline as places and detours.
- Preserve existing start/end place values when editing older days.
- Keep the full flow offline; do not call mapping, search, geocoding, or routing services.

## Out of scope

Paid map services, turn-by-turn navigation inside the app, and route optimization.

## User stories

- US-MSD-001: As a traveler, I want a full-screen day form that is comfortable to use on a phone.
- US-MSD-002: As a traveler, I want to enter and order multiple named places for a travel day.
- US-MSD-003: As a traveler, I want to enter the day's planned distance myself.
- US-MSD-004: As an offline traveler, I want to create, edit, and view a day's places without a network connection.

## Functional requirements

- FR-MSD-001: Add and edit day shall open a full-screen form.
- FR-MSD-002: A day shall support an ordered list of manually entered place names.
- FR-MSD-003: The user shall be able to add, remove, and reorder places.
- FR-MSD-004: The user may enter planned distance; actual transit metrics derive from available visit events and GPS.
- FR-MSD-005: Saving a day and its places shall be atomic. Editing retains the identity and associations of existing places.
- FR-MSD-006: Existing day start/end values shall remain readable and populate the place list when no saved multi-stop list exists.
- FR-MSD-007: Validation or persistence errors shall leave entered form values available for correction or retry.
- FR-MSD-008: Archived journeys shall remain view-only.
- FR-MSD-009: Google Maps directions use external links without a paid directions API.
- FR-MSD-010: A place has pending, arrived, or completed follow-up status. Arrival records time, while completion is untimed. A completed place can be reopened.
- FR-MSD-011: Place progress and timestamps shall persist across app restarts and shall survive editing/reordering the day plan. Removed places may be deleted with their progress.
- FR-MSD-012: The day view shall present saved places as an ordered timeline with readable status and actual timestamps.
- FR-MSD-013: Costs shall use existing expense records with both day and stop associations rather than an additional per-place cost field; this preserves category, currency, notes, and receipt behavior.
- FR-MSD-014: Arrival saves current coordinates when available; permission denial or GPS failure shall not block arrival.
- FR-MSD-015: Departure is recorded separately from completion and may be corrected alongside arrival time.
- FR-MSD-016: An unplanned detour shall be queued as a pending next place after the latest departed place and before the next planned destination.
- FR-MSD-017: Timeline entry details shall support notes, stop-linked expenses, and stop-linked selected media within Itinerary, without navigation to separate Expenses, Journal, or Media screens.
- FR-MSD-018: A stop-linked expense shall retain existing category, currency, amount, date, notes, and receipt behavior and be associated with both its day and stop.
- FR-MSD-019: Only the next pending place may be marked Arrived. Arrival records date/time and GPS when available without requiring another place's follow-up to be completed.
- FR-MSD-020: Add stop next shall follow the latest departed place and its queued detours.
- FR-MSD-021: Complete is an untimed follow-up check; details remain editable before or after completion.
- FR-MSD-022: The timeline shall retain planned route order, place detours at their insertion point, and display recorded arrival/departure date/time.
- FR-MSD-023: The user shall be able to queue pending detours after the latest departed place and before the next planned destination.
- FR-MSD-024: Place details shall have one Save action for editable place fields; system Back with unsaved edits shall offer Save, Discard, or Stay.
- FR-MSD-025: The user shall be able to delete a place with confirmation; linked expenses/media remain at journey/day level and source files are never deleted.
- FR-MSD-026: Timeline days shall be collapsible, with one expanded day at a time.
- FR-MSD-027: Stop details shall show separate photo and video sections with counts and tappable previews; image receipts shall also preview.
- FR-MSD-028: Day summaries show available transit duration and GPS distance across departure-to-next-arrival legs.
- FR-MSD-029: Cost dates shall use a calendar and time field defaulting to the current local date/time; the selected date and time shall be stored locally.
- FR-MSD-030: Journey planned starts and travel days shall use the shared calendar and time selector, default to the current local date/time, and preserve the selected local time.
- FR-MSD-031: Journey-level Expenses, Journal, and Photos/Videos provide aggregate views; editable journeys may capture and preview receipts from Expenses.
- FR-MSD-032: Travel days shall be collapsible accordions with no more than one day expanded at once.
- FR-MSD-033: The timeline shall expose repeatable Add stop next after the latest departure, inserting each queued detour before the next planned destination.
- FR-MSD-034: A detour shall use the same place detail screen and operations as a planned place; only its timeline entry shall display a DETOUR label.
- FR-MSD-035: Multiple places may remain arrived while follow-up details are pending.
- FR-MSD-036: Activities and itinerary items shall be interleaved with places by available times while preserving source order where times are missing.
- FR-MSD-037: A past uncompleted journey shall remain incomplete until the user explicitly marks it Completed.
- FR-MSD-038: When itinerary days exist, the first day's timeline shall show the journey's From endpoint and Started event, and the final day's timeline shall show its To endpoint and Reached event; endpoint records remain stable when days are changed.
- FR-MSD-039: Journey Details shall show the actual Started-to-Reached duration only when both endpoint times exist, independently of GPS tracking time.
- FR-MSD-040: Available final-leg transit time and GPS distance shall run from the latest departed place to the Reached endpoint; the Started endpoint may likewise anchor the first actual leg.

## Non-functional requirements

- NFR-MSD-001: Create, edit, order, and view shall work without network access.
- NFR-MSD-002: Day and places shall be persisted in one SQLite transaction using bound parameters.
- NFR-MSD-003: The schema change shall be additive and retain all existing day fields and rows.
- NFR-MSD-004: The local list shall preserve the user's entered order.

## Data requirements

Add `journey_day_stops` with stable ID, parent day ID, position, place name, notes, planned/detour type, status, arrival/departure timestamps and coordinates, and create/update timestamps. Expenses and media assets gain nullable stop associations while retaining their journey/day associations. Existing records remain intact; migrated planned stops default to pending with no actual timestamps or coordinates.

## Acceptance criteria

- AC-MSD-001: Given add day is selected, when the form opens, then it fills the available screen above the app navigation.
- AC-MSD-002: Given a day has multiple places, when the user adds, removes, or reorders them and saves, then the list is restored in that order after reload.
- AC-MSD-003: Given a planned distance is entered, when the day is saved, then that exact numeric value is stored without a route lookup or calculation.
- AC-MSD-004: Given no network connection, when a valid day with places is saved, then the day and places are stored locally.
- AC-MSD-005: Given a day created before this migration, when it is edited, then its saved endpoints populate the form and existing planned distance remains intact unless changed.
- AC-MSD-006: Given a save fails validation or persistence, when the form remains open, then the user's typed values are retained.
- AC-MSD-007: Given the journey is archived, when the day screen is shown, then editing remains unavailable.
- AC-MSD-008: Given the next pending place, Arrived records and displays its arrival time.
- AC-MSD-009: Given an arrived place, Complete records an untimed follow-up check; Reopen returns it to arrived.
- AC-MSD-010: Given places are in a day timeline, when the app is closed and reopened or the plan is reordered, then progress and timestamps remain associated with the same places.
- AC-MSD-011: Given costs are added from a timeline place's detail view, they are associated with that place; day totals remain visible grouped by currency.
- AC-MSD-012: Given a location fix is available on arrival, coordinates are saved with the arrival.
- AC-MSD-013: Given location permission is denied or GPS fails, arrival still saves its time without coordinates.
- AC-MSD-014: Given the latest visited place has a departure, Add stop next appears after its queued detours.
- AC-MSD-015: Given a stop is opened from the timeline, notes, costs, and photos can be added or edited without leaving Itinerary and remain linked to that stop.
- AC-MSD-016: Given a stop is added next, it is pending and inserted after any queued detours before Up Next.
- AC-MSD-017: Given a planned stop or detour is completed, its visit events remain visible and details remain editable.
- AC-MSD-018: Given a day has planned stops and detours, the timeline preserves route/event order and displays actual recorded arrival/departure date/time.
- AC-MSD-019: Given a stop is removed, its notes are removed with it while expenses/media retain their journey/day records and lose only the optional stop association; original files remain untouched.
- AC-MSD-020: Given the latest visited place has a departure, repeated Add stop next actions queue pending detours before the next planned place.
- AC-MSD-021: Given place name or notes have unsaved edits, system Back offers Save, Discard, or Stay; one Save persists both fields.
- AC-MSD-022: Given a place is deleted after confirmation, then it is removed and day-level costs/media plus original files are preserved.
- AC-MSD-023: Given multiple travel days exist, expanding a day collapses the previously expanded day.
- AC-MSD-024: Given media exists, then separate photo/video counts and thumbnails are visible, and tapping a photo or image receipt opens a full-size preview.
- AC-MSD-025: Given visit events and GPS data, day summaries show available transit time and distance, excluding time spent at places.
- AC-MSD-026: Given a cost is added or edited, its calendar defaults to today and time defaults to now; the selected local date/time persist.
- AC-MSD-027: Given a journey or travel day is created/edited, its calendar defaults to today and time defaults to now; the selected local date/time persist.
- AC-MSD-028: Given Expenses, Journal, or Photos/Videos is opened from journey tools, the user sees journey-wide records.
- AC-MSD-029: Given a detour is opened, its details and status operations match a planned place and only the timeline shows its detour label.
- AC-MSD-030: Given a journey contains places and activities, the timeline interleaves available times and preserves source order for untimed entries.
- AC-MSD-031: Given an uncompleted journey's dates pass, it remains incomplete until the user marks it Completed.
- AC-MSD-032: Given Started and Reached events exist, Journey Details shows their elapsed time including stops, not GPS tracking duration.
- AC-MSD-033: Given an endpoint name changes after its event was saved, that endpoint's old event time, GPS, and odometer are cleared; correcting only event time retains GPS.
- AC-MSD-034: Given a leg crosses itinerary days, it appears after its departing place and contributes to that day's transit summary using GPS points within the event interval.
- AC-MSD-035: Given From/To endpoints and itinerary days, the first and final day show the respective journey endpoints without duplicating or deleting stop records.
- AC-MSD-036: Given a Started event and journey vehicle, entering an opening odometer creates a journey-linked vehicle history record; a lower closing reading is rejected.
