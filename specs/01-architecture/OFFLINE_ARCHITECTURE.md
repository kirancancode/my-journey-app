# Offline architecture

**Status:** Proposed baseline

All core structured records are read from and written to local SQLite. Network availability must not gate journey creation, editing, itinerary, journal, expenses, vehicle records, or local GPS capture. Remote map tiles, if used, are a replaceable enhancement; offline maps require an explicitly available local region package and visible coverage status.

The initial product has no synchronization protocol. Do not imply conflict-free multi-device editing. Import is an explicit user operation with preview, duplicate detection, conflict choices, and no silent overwrite. Queued or retried operations should be introduced only for a defined optional integration.

Offline verification should disable networking, cold start the app, exercise core reads/writes, and inspect data after restart. Map and geocoding limitations should be visible without blocking non-map journey recording.
