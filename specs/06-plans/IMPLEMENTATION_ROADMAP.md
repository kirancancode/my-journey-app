# Implementation roadmap

**Status:** Active implementation under the user's whole-app authorization. Android physical-device testing is delegated to the user; untested runtime behavior is marked accordingly. iOS validation is intentionally skipped per user instruction.

1. **SDD foundation:** Product scope, architecture, quality baseline, feature specs, and traceability are established.
2. **Journey management:** Create/list, draft editing, duplication as a new Draft, lifecycle controls, and confirmed cascade deletion implemented with local migrations. Android phone acceptance NOT TESTED.
3. **Itinerary:** Offline day/activity CRUD and archived read-only behavior implemented. Android phone acceptance NOT TESTED.
4. **Vehicles:** Vehicle CRUD/archive, journey association, odometer, fuel, service history, distance and mileage implemented. Android phone acceptance NOT TESTED.
5. **Expenses:** Offline expense CRUD, per-currency budgets/reports, day totals, cost/km, and receipt association implemented. Android phone acceptance NOT TESTED.
6. **Dashboard:** Local journey counts, distance, expenses, upcoming/recent journeys, vehicle distance, and stopped GPS session duration implemented. Duration awaits native tracking records; Android phone acceptance NOT TESTED.
7. **Travel journal:** Offline dated/day-linked text entries, media references, photo/video selection, captions/tags, day reassociation, editable capture timestamp/coordinates, bounded JPEG EXIF extraction, and explicit app-managed highlights implemented. Photo map remains; phone provider behavior NOT TESTED.
8. **GPS tracking:** Schema v7/v11, domain state/fix rules, segment-aware distance/duration calculations, SQLite sessions/points, app-start recovery reconciliation, segmented GPX/GeoJSON export, dashboard duration aggregate, and per-day recorded-distance display implemented. Native background location task, permissions and controls, and Android phone validation remain. Native Expo Location/TaskManager dependencies are unavailable because package registry requests failed with EACCES.
9. **Route planning:** Schema v8, local alternatives, coordinate waypoint editing/reordering and GPX/GeoJSON serialization implemented. Interactive MapLibre map, offline regions, road routing/geocoding, attribution, and phone validation remain.
10. **Backup/restore:** Versioned ZIP STORE format, CRC32/SHA-256 integrity, consistent SQLite snapshot, import preview, staged DB checks/migrations, selected managed-media restore, pre-restore recovery and explicit replacement implemented. Android document-provider round-trip and damaged archive validation NOT TESTED.
11. **Sharing:** Per-journey ZIP, JSON itinerary/data, GPX/GeoJSON route/track files, selected highlight payloads, PDF summary and local document-provider save implemented. Photo/map PDF content, optional OS share-sheet handoff, and phone-side validation remain.
12. **Integration and acceptance:** Android phone checks for offline use, migration, permissions, provider behavior, backup/restore, exports, and (once implemented) background tracking/maps. iOS checks skipped. No feature is considered runtime-validated without device evidence.

**Verification evidence:** Automated tests, TypeScript compilation, and Android bundle export passed in the prior implementation turn. This does not establish physical-device acceptance. Re-run these checks after source changes.
