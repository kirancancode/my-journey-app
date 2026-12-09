# Database architecture

**Status:** Proposed baseline; detailed schema is a design proposal, not yet approved for migration

SQLite on device is proposed as the authoritative store for structured data. Repositories isolate SQL from domain logic. Schema changes use ordered, versioned migrations executed transactionally where SQLite permits. Migration failures must leave the prior usable database intact or provide a recoverable backup path.

Proposed entity families: Journey, JourneyDay, Stop, Track, TrackPoint, Expense, JournalEntry, MediaAsset, Vehicle, OdometerRecord, MaintenanceRecord, and schema metadata. Stable IDs, UTC timestamps plus explicit local-time/zone context where needed, units, and enumerated values must be documented. Coordinates use a defined latitude/longitude datum and decimal representation.

Database writes involving dependent rows must be atomic. Foreign keys and indexes should reflect actual query patterns. Large media binaries should not be stored as SQLite blobs; managed files are referenced by stable relative identifiers and checked for existence. Backup/export obtains a consistent snapshot and includes schema/format version metadata.

Open questions include retention/deletion semantics, journey state transitions, date/time-zone representation, currency model, soft-delete needs for future synchronization, and track point retention/sampling. Resolve before an affected schema is approved.
