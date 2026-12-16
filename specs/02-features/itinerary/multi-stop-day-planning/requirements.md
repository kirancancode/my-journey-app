# Manual multi-stop day planning — requirements

**Status:** Implemented; device validation pending
**Version:** 0.2  
**Traceability:** BR-002, BR-003, BR-005; NFR-001, NFR-002, NFR-006

## Problem and value

A travel day can include several places. The day editor needs enough room for a phone form and must let the traveler record the ordered places and planned distance without a network connection.

## Scope

- Add and edit travel days in a full-screen form.
- Enter any number of named places manually, remove places, and move them up or down.
- Enter planned and actual day distance manually in kilometers.
- Track each place as pending, ongoing, or completed; capture arrival and completion timestamps on device.
- Capture current device GPS coordinates and date/time on Arrived and Complete when permission and a fix are available; GPS unavailability shall not block progress.
- Add a next stop only from an ongoing place, after any queued detours; new detours start pending and appear before the next planned place.
- Review places in an ordered timeline instead of a single arrow-separated line.
- Open each timeline entry to manage its notes, stop-linked costs, and selected photos within Itinerary; details remain editable after completion.
- Record costs with existing expense category, currency, date, notes, and receipt behavior, but associate each expense with the stop as well as the day.
- Show the next pending planned place as Up Next. Planned places and detours retain event order and show recorded dates/times.
- Save places in order in local SQLite as part of the same transaction as their parent day.
- Show activities and other itinerary items in the same timeline as places and detours.
- Preserve existing start/end place values when editing older days.
- Keep the full flow offline; do not call mapping, search, geocoding, or routing services.

## Out of scope

Google Maps, Places, Routes, any other map provider, coordinate entry, automatic distance calculation, map display, turn-by-turn navigation, and route optimization. Google Maps integration is parked until the user completes manual app testing and customization.

## User stories

- US-MSD-001: As a traveler, I want a full-screen day form that is comfortable to use on a phone.
- US-MSD-002: As a traveler, I want to enter and order multiple named places for a travel day.
- US-MSD-003: As a traveler, I want to enter the day's planned distance myself.
- US-MSD-004: As an offline traveler, I want to create, edit, and view a day's places without a network connection.

## Functional requirements

- FR-MSD-001: Add and edit day shall open a full-screen form.
- FR-MSD-002: A day shall support an ordered list of manually entered place names.
- FR-MSD-003: The user shall be able to add, remove, and reorder places.
- FR-MSD-004: The user shall enter planned and actual distance manually in kilometers; planned distance shall not be derived from place names.
- FR-MSD-005: Saving a day and its places shall be atomic. Editing the place list shall replace its saved ordered list.
- FR-MSD-006: Existing day start/end values shall remain readable and populate the place list when no saved multi-stop list exists.
- FR-MSD-007: Validation or persistence errors shall leave entered form values available for correction or retry.
- FR-MSD-008: Archived journeys shall remain view-only.
- FR-MSD-009: No external map, places, or routing request shall be made by this feature.
- FR-MSD-010: A place shall have progress status pending, ongoing, or completed. Marking Arrived sets ongoing and records local arrival time; marking Complete sets completed and records completion time. A completed place can be reopened.
- FR-MSD-011: Place progress and timestamps shall persist across app restarts and shall survive editing/reordering the day plan. Removed places may be deleted with their progress.
- FR-MSD-012: The day view shall present saved places as an ordered timeline with readable status and actual timestamps.
- FR-MSD-013: Costs shall use existing expense records with both day and stop associations rather than an additional per-place cost field; this preserves category, currency, notes, and receipt behavior.
- FR-MSD-014: Completing a place shall save current latitude/longitude when available. Permission denial or GPS failure shall not block completion; coordinates remain absent and the timestamp is saved.
- FR-MSD-015: A completed place shall display its completion date, time, and saved coordinates for later map rendering.
- FR-MSD-016: An unplanned detour shall be queued as a pending next place from an ongoing place and inserted before the next planned destination.
- FR-MSD-017: Timeline entry details shall support notes, stop-linked expenses, and stop-linked selected media within Itinerary, without navigation to separate Expenses, Journal, or Media screens.
- FR-MSD-018: A stop-linked expense shall retain existing category, currency, amount, date, notes, and receipt behavior and be associated with both its day and stop.
- FR-MSD-019: Only the next pending planned place may be marked Arrived, and only when no place is ongoing. Arrival records date/time and current GPS coordinates when available.
- FR-MSD-020: Add stop next shall appear only while a place is ongoing and shall follow its queued detours; no active place means no add-stop control.
- FR-MSD-021: Complete records departure date/time/GPS when available. Details remain editable before or after completion; missing permission or GPS shall not block the status change.
- FR-MSD-022: The timeline shall retain planned route order, place detours at their insertion point, and display recorded arrival/departure date/time.
- FR-MSD-023: The user shall be able to queue one or more pending detours after an ongoing place and before the next planned destination.
- FR-MSD-024: Place details shall have one Save action for editable place fields; system Back with unsaved edits shall offer Save, Discard, or Stay.
- FR-MSD-025: The user shall be able to delete a place with confirmation; linked expenses/media remain at journey/day level and source files are never deleted.
- FR-MSD-026: Timeline days shall be collapsible, with one expanded day at a time.
- FR-MSD-027: Stop details shall show separate photo and video sections with counts and tappable previews; image receipts shall also preview.
- FR-MSD-028: For completed places, the timeline shall show cumulative GPS-recorded distance through the latest completed departure and elapsed time from first arrival to that departure when data is available.
- FR-MSD-029: Cost dates shall use a calendar and time field defaulting to the current local date/time; the selected date and time shall be stored locally.
- FR-MSD-030: Journey planned starts and travel days shall use the shared calendar and time selector, default to the current local date/time, and preserve the selected local time.
- FR-MSD-031: Journey-level Expenses, Journal, and Photos/Videos destinations shall provide read-only aggregate views; editing remains in Itinerary place details.
- FR-MSD-032: Travel days shall be collapsible accordions with no more than one day expanded at once.
- FR-MSD-033: The timeline shall expose repeatable Add stop next while a place is ongoing, inserting each queued detour before the next planned destination.
- FR-MSD-034: A detour shall use the same place detail screen and operations as a planned place; only its timeline entry shall display a DETOUR label.
- FR-MSD-035: At most one place may be ongoing across all journeys.
- FR-MSD-036: Activities and itinerary items shall be interleaved with places by available times while preserving source order where times are missing.
- FR-MSD-037: A past uncompleted journey shall remain incomplete until the user explicitly marks it Completed.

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
- AC-MSD-008: Given a pending place, when Arrived is pressed, then it becomes ongoing and an arrival timestamp is stored and shown.
- AC-MSD-009: Given an ongoing place, when Complete is pressed, then it becomes completed and a completion timestamp is stored and shown; Reopen makes it ongoing again.
- AC-MSD-010: Given places are in a day timeline, when the app is closed and reopened or the plan is reordered, then progress and timestamps remain associated with the same places.
- AC-MSD-011: Given costs are added from a timeline place's detail view, they are associated with that place; day totals remain visible grouped by currency.
- AC-MSD-012: Given a place is completed and location permission/fix is available, then its completion date, time, latitude, and longitude are saved and displayed.
- AC-MSD-013: Given location permission is denied or GPS fails, when Complete is pressed, then the place still becomes completed with its timestamp and no coordinate value.
- AC-MSD-014: Given a place is ongoing, Add stop next appears after its queued detours; if no place is ongoing, the control is absent.
- AC-MSD-015: Given a stop is opened from the timeline, notes, costs, and photos can be added or edited without leaving Itinerary and remain linked to that stop.
- AC-MSD-016: Given a stop is added next, it is pending and inserted after any queued detours before Up Next.
- AC-MSD-017: Given a planned stop or detour is completed, its completion date/time/GPS are saved when available; stop details remain editable afterward.
- AC-MSD-018: Given a day has planned stops and detours, the timeline preserves route/event order and displays actual recorded arrival/departure date/time.
- AC-MSD-019: Given a stop is removed, its notes are removed with it while expenses/media retain their journey/day records and lose only the optional stop association; original files remain untouched.
- AC-MSD-020: Given a place is ongoing, when Add stop next is used repeatedly, then each pending detour appears after the ongoing place and before the next planned place.
- AC-MSD-021: Given place name or notes have unsaved edits, system Back offers Save, Discard, or Stay; one Save persists both fields.
- AC-MSD-022: Given a place is deleted after confirmation, then it is removed and day-level costs/media plus original files are preserved.
- AC-MSD-023: Given multiple travel days exist, expanding a day collapses the previously expanded day.
- AC-MSD-024: Given media exists, then separate photo/video counts and thumbnails are visible, and tapping a photo or image receipt opens a full-size preview.
- AC-MSD-025: Given completed places and GPS/time data exist, then completed distance and elapsed time through the latest completed departure are shown; missing sources are labeled unavailable.
- AC-MSD-026: Given a cost is added or edited, its calendar defaults to today and time defaults to now; the selected local date/time persist.
- AC-MSD-027: Given a journey or travel day is created/edited, its calendar defaults to today and time defaults to now; the selected local date/time persist.
- AC-MSD-028: Given Expenses, Journal, or Photos/Videos is opened from journey tools, the user sees journey-wide records as read-only and edits these records from Itinerary place details.
- AC-MSD-029: Given a detour is opened, its details and status operations match a planned place and only the timeline shows its detour label.
- AC-MSD-030: Given a journey contains places and activities, the timeline interleaves available times and preserves source order for untimed entries.
- AC-MSD-031: Given an uncompleted journey's dates pass, it remains incomplete until the user marks it Completed.
