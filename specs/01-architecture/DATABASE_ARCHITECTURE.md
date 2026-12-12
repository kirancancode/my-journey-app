# Database architecture

**Status:** Schema v11 implemented for journeys, itinerary, vehicles, expenses, journal entries, GPS sessions/segmented track points, routes, media metadata, and receipt association triggers.

SQLite on device is authoritative for structured data. Repositories isolate SQL from domain logic. Migrations v1-v11 are transactional. Migration 11 adds session active-segment and per-point segment numbers with legacy points defaulted to segment zero. Day deletion clears optional references while preserving expense, journal, GPS, and media records. Journey deletion cascades journey-owned data. Media binaries remain outside SQLite; source URIs identify user-owned files and managed highlights use safe relative paths.

All essential record operations work offline. No synchronization or cloud account is required. Portable ZIP backup supports integrity checking, preview, selected highlight files, a pre-restore recovery archive, and explicit replacement. Native GPS capture, map tiles/routing, provider-specific file behavior, and Android device acceptance still require validation.
