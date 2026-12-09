# Database schema proposal

**Status:** Conceptual proposal; no migration is authorized by this document

| Entity | Purpose | Candidate relationships |
|---|---|---|
| Journey | Title, description, mode, lifecycle, dates, origin/destination, vehicle | Has days, stops, tracks, expenses, journal/media links |
| JourneyDay | Dated itinerary and actual/planned daily summary | Belongs to journey; has activities and day-linked records |
| Stop | Ordered planned or actual place | Belongs to journey/day as appropriate |
| Track / TrackPoint | Recording session and ordered timestamped fixes | Belongs to journey; points cascade only under explicit track deletion policy |
| Expense | Amount, currency, category, date, notes, receipt reference | Belongs to journey; optionally day |
| JournalEntry | Dated text entry | Belongs to journey; optionally day |
| MediaAsset | Gallery reference or managed highlight metadata | Linked to journey/day/entry; file ownership/provenance explicit |
| Vehicle | User-defined transport asset | Associated with journeys and records |
| OdometerRecord / MaintenanceRecord | Vehicle history | Belongs to vehicle; optionally journey |

Every table requires stable primary key, creation/update timestamps, constraints, and documented deletion behavior before schema approval. Coordinates, currency, units, time zones, lifecycle enums, uniqueness, indexes, and migration policy are unresolved. The first proposed feature may use a deliberately smaller Journey table after its specification and technical plan are approved.
