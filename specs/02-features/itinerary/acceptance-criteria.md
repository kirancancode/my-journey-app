# Itinerary — acceptance criteria

**Status:** Implemented. Automated criteria pass; physical-device acceptance is NOT TESTED.

- **AC-ITI-001 — Add day offline:** Given a non-Archived journey and no network, when a valid day is saved, then it appears under that journey with its date, number, endpoints, and distances.
- **AC-ITI-002 — Day conflicts:** Given a journey already has a day with the same number or date, when another is saved, then the conflict is explained and the existing day remains unchanged.
- **AC-ITI-003 — Edit/delete day:** Given a day exists, when the user edits it or confirms deletion, then the day updates or is removed; deletion also removes its items after confirmation.
- **AC-ITI-004 — Ordered items:** Given a day exists, when items of supported kinds are added, then they appear in insertion order with their optional place/time details.
- **AC-ITI-005 — Edit/delete item:** Given an item exists, when it is edited or explicitly deleted, then only that item changes and neighboring items remain.
- **AC-ITI-006 — Validation:** Given invalid date, non-positive day number, negative distance, blank/overlong title, invalid time, or reversed time range, when saved, then errors appear and no write occurs.
- **AC-ITI-007 — Archived read-only:** Given a journey is Archived, when its itinerary opens, then existing data is visible and mutation controls are absent.
- **AC-ITI-008 — Schema migration:** Given a version-2 database with journeys, when migration 2?3 succeeds, then all journeys remain and itinerary tables/indexes exist.

