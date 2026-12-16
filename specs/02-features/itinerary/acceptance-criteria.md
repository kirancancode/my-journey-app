# Itinerary — acceptance criteria

**Status:** Implemented. Focused criteria pass; five unrelated SQLite migration-fixture failures remain in the full suite. Physical-device acceptance is NOT TESTED.

- **AC-ITI-001 — Add day offline:** Given a non-Archived journey and no network, when a valid day is saved, then it appears under that journey with its date, number, endpoints, and distances.
- **AC-ITI-002 — Day conflicts:** Given a journey already has a day with the same number or date, when another is saved, then the conflict is explained and the existing day remains unchanged.
- **AC-ITI-003 — Edit/delete day:** Given a day exists, when the user edits it or confirms deletion, then the day updates or is removed; deletion also removes its items after confirmation.
- **AC-ITI-004 — Ordered items:** Given a day exists, when items of supported kinds are added, then they appear in insertion order with their optional place/time details.
- **AC-ITI-005 — Edit/delete item:** Given an item exists, when it is edited or explicitly deleted, then only that item changes and neighboring items remain.
- **AC-ITI-006 — Validation:** Given invalid date, non-positive day number, negative distance, blank/overlong title, invalid time, or reversed time range, when saved, then errors appear and no write occurs.
- **AC-ITI-007 — Archived read-only:** Given a journey is Archived, when its itinerary opens, then existing data is visible and mutation controls are absent.
- **AC-ITI-008 — Schema migration:** Given a version-2 database with journeys, when migration 2?3 succeeds, then all journeys remain and itinerary tables/indexes exist.
- **AC-ITI-009 ï¿½ Day defaults and count:** Given days exist, when another day is added, then its number and date are prefilled as the next timeline day and the total day count reflects the saved number of days.
- **AC-ITI-010 ï¿½ Rebased dates:** Given the journey start date changes, then displayed day dates shift by day-number offset without updating the saved day-date values.
- **AC-ITI-011 ï¿½ Unified timeline:** Given places and itinerary items have planned or recorded times, then they appear interleaved by time while each source's original order is retained where time is missing.
- **AC-ITI-012 ï¿½ Active-place add action:** Given a place is ongoing, Add stop next appears after its queued detours; when no place is ongoing, the action is absent.
- **AC-ITI-013 ï¿½ Detour parity:** Given a detour is added, then it uses the regular place details and operations and has a detour badge only in the timeline.
- **AC-ITI-014 ï¿½ Place leg metrics:** Given GPS track points and previous-departure/next-arrival times exist, then route distance and elapsed time appear between consecutive places; missing values are omitted.
- **AC-ITI-015 ï¿½ Incomplete journeys:** Given an uncompleted journey's scheduled dates pass, then it remains incomplete until explicitly marked Completed.

