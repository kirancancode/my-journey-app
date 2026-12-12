# Database schema

**Status:** Schema version 11 implemented; remote synchronization remains out of scope for the initial local-first release.

| Entity | Purpose | Relationships |
|---|---|---|
| Journey | Title, mode, description, lifecycle | Has days, vehicle, routes, sessions, expenses, journal, media |
| JourneyDay / ItineraryItem | Dated plan and ordered activities | Belongs to journey |
| Vehicle / Odometer / Fuel / Maintenance | Vehicle data and history | Belongs to vehicle; optionally journey |
| Expense / JourneyBudget | Currency-aware spending and budget | Belongs to journey; optionally day and receipt media |
| JournalEntry | Dated written travel memory | Belongs to journey; optionally day |
| GpsSession / GpsTrackPoint | Track state, current segment, and ordered timestamped coordinates with segment numbers | Session belongs to journey/day; points cascade with session; distance does not bridge segments |
| PlannedRoute / RouteWaypoint | Named alternatives and ordered WGS84 coordinates | Route belongs to journey; points cascade with route |
| MediaAsset | Reference/highlight metadata and provenance | Belongs to journey; optional day, journal entry, or expense |

## Migration history

Migrations 1-5 create journey, itinerary, vehicle, expense, and budget tables. Migration 6 adds journal entries. Migration 7 adds GPS sessions and ordered points. Migration 8 adds route alternatives and waypoints. Migration 9 adds media metadata, provenance, safe managed paths, and optional journey/day/journal/expense associations. Migration 10 synchronizes receipt media associations with the expense's receipt link. Migration 11 adds session active-segment and point segment markers, preserving existing points as segment zero. Triggers preserve dependent records and clear optional associations when a day, journal entry, expense, or receipt association is deleted. Journey deletion cascades journey-owned data.

Media binaries are not SQLite blobs. Portable backup uses a versioned ZIP manifest and SQLite snapshot. The archive codec, snapshot creation, document-provider handoff, preview, and explicit replacement restore are implemented. Platform round-trip validation remains outstanding.
