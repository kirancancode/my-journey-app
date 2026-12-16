# Itinerary — requirements

**Status:** Implemented under the user's whole-app authorization

**Version:** 1.0
**Traceability:** BR-002, BR-005; NFR-001, NFR-002, NFR-006

## User problem and value

Travelers need a day-by-day plan attached to a journey, with daily endpoints and distance alongside an ordered schedule of stops, activities, stays, and sightseeing.

## Scope

- Open an itinerary from a journey.
- Create, edit, and explicitly delete journey days with day number, date, starting/ending destinations, and planned/actual kilometers.
- Auto-number new days and derive their dates from the journey start; display saved day dates rebased to a changed journey start without rewriting saved dates.
- Show the total number of itinerary days.
- Create, edit, and explicitly delete ordered itinerary items of type Stop, Activity, Accommodation, or Sightseeing.
- Each item may have title, details, place, planned start time, and planned end time.
- Show places, detours, and itinerary items in one day timeline, interleaving by available planned/recorded time while preserving each list's order when time is unavailable.
- Show GPS-recorded distance and departure-to-arrival elapsed time between consecutive places only when the source data is available.
- Allow adding a next stop only from an ongoing place, after any queued detours. A detour uses the same detail view and operations as a planned place and is labeled only in the timeline.
- Allow at most one place to be ongoing across journeys.
- Derive Planned/Ongoing display from the journey start date and ongoing place status. A past, uncompleted journey remains incomplete until the user explicitly marks it Completed; elapsed dates do not auto-complete a journey.
- Allow planning for Draft/Planned/Ongoing/Completed journeys. Archived itineraries remain viewable but read-only.
- Work offline and use stable IDs so later expenses and journal entries can associate with a day.

## Out of scope

Automatic planned/overall route calculations; route-map editing; overnight time ranges; currency/expense records; journal/media; accommodation bookings; day templates; cross-journey copy; synchronization; export.

## User stories

- US-ITI-001: As a traveler, I want to divide a journey into dated travel days with daily endpoints and distance.
- US-ITI-002: As a traveler, I want an ordered list of stops and activities for each day.
- US-ITI-003: As a traveler, I want to correct or remove an itinerary item without deleting the journey.
- US-ITI-004: As an offline traveler, I want itinerary changes to save locally without connectivity.

## Functional requirements

- FR-ITI-001: A user shall be able to add a day with a positive unique day number and valid `YYYY-MM-DD` date within the journey.
- FR-ITI-002: A day may include starting/ending destinations and non-negative planned/actual kilometers.
- FR-ITI-003: The user shall be able to edit and explicitly delete a day; deleting a day shall warn that its itinerary items are also removed.
- FR-ITI-004: The user shall be able to add a Stop, Activity, Accommodation, or Sightseeing item to a day.
- FR-ITI-005: Places and itinerary items shall share one timeline. Available planned/recorded times shall interleave entries; missing times shall preserve each entry type's existing order.
- FR-ITI-006: The user shall be able to edit and explicitly delete an itinerary item.
- FR-ITI-007: Invalid day/item data shall be explained and shall not be written.
- FR-ITI-008: An Archived journey shall allow viewing but not changing its days or items.
- FR-ITI-009: Existing journey identity/status fields shall not be modified by itinerary operations.
- FR-ITI-010: Expense and journal modules shall be able to associate records through the stable journey-day ID.
- FR-ITI-011: A new day shall default to the next day number and its corresponding date; the itinerary shall show the total day count.
- FR-ITI-012: Changing a journey's planned start date shall rebase displayed itinerary day dates by day-number offset without rewriting saved day dates.
- FR-ITI-013: Add stop next shall appear only for an ongoing place and after its queued detours; no ongoing place means no add-stop action.
- FR-ITI-014: A detour shall use the same detail and progress behavior as any place and display its detour label only in the timeline.
- FR-ITI-015: Only one place may be ongoing across journeys. A second attempt shall be rejected with a clear message.
- FR-ITI-016: Consecutive places shall show GPS route distance and elapsed time from previous departure to next arrival when available; unavailable values shall be omitted.
- FR-ITI-017: Date-based classification shall not auto-complete a journey after its itinerary dates pass; explicit completion remains user-controlled.

## Non-functional requirements

- NFR-ITI-001: All itinerary reads and writes shall work offline.
- NFR-ITI-002: Day and item writes shall be atomic and use bound SQL parameters.
- NFR-ITI-003: Deleting a day shall cascade its items only after explicit user confirmation.
- NFR-ITI-004: Domain validation shall be independently testable.

## Data and validation decisions

- Day number is an integer greater than zero and unique per journey.
- Travel date is an ISO calendar date and unique per journey.
- Kilometers are non-negative decimal kilometers; blank is not recorded.
- Day destinations are optional trimmed text up to 160 Unicode code points.
- Item title is required and 1–160 Unicode code points; details/place are optional trimmed text.
- Optional times use local `HH:MM` (24-hour) strings. If both are supplied, end must be later than start; overnight items are not supported in this version.
- Item kinds are `stop`, `activity`, `accommodation`, and `sightseeing`.
- Days/items are editable for every lifecycle except Archived.

## Failure handling and security

Show database read failures separately from empty itineraries. Preserve form values when a write fails. Report duplicate day number/date as a conflict without replacing another day. Use bound SQL parameters. No permissions or network services are needed.

