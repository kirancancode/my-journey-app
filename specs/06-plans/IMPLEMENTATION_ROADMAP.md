# Implementation roadmap

**Status:** Active implementation under the user's whole-app authorization. Android physical-device testing is delegated to the user; untested runtime behavior is marked accordingly. iOS validation is intentionally skipped per user instruction.

1. **SDD foundation:** Product scope, architecture, quality baseline, feature specs, and traceability are established.
2. **Journey management:** Create/list, draft editing, duplication as a new Draft, lifecycle controls, and confirmed cascade deletion implemented with local migrations. Android phone acceptance NOT TESTED.
3. **Itinerary:** Offline day/activity CRUD and archived read-only behavior implemented. Android phone acceptance NOT TESTED.
4. **Vehicles:** Vehicle CRUD/archive, journey association, odometer, fuel, service history, distance and mileage implemented. Android phone acceptance NOT TESTED.
5. **Expenses:** Offline expense CRUD, per-currency budgets/reports, day totals, cost/km, and receipt association implemented. Android phone acceptance NOT TESTED.
6. **Dashboard:** Local journey counts, distance, expenses, upcoming/recent journeys, vehicle distance, and stopped GPS session duration implemented. Android phone acceptance NOT TESTED.
7. **Travel journal:** Offline dated/day-linked text entries, media references, photo/video selection, captions/tags, day reassociation, editable capture timestamp/coordinates, bounded JPEG EXIF extraction, explicit app-managed highlights, and coordinate photo map implemented. Phone provider behavior NOT TESTED.
8. **GPS tracking:** Schema v7/v11/v12, Expo background task, Android foreground service configuration, permission/recovery controls, transactional fix appends, segment-aware exports, pause-aware duration, dashboard duration, and per-day recorded-distance display implemented. Android phone validation remains.
9. **Route planning:** Schema v8, local alternatives, coordinate editing/reordering, GPX/GeoJSON, MapLibre rendering/tap-to-place, attribution, and bounded offline map packs implemented. Road routing/geocoding and phone validation remain.
10. **Backup/restore:** Versioned ZIP STORE format, CRC32/SHA-256 integrity, consistent SQLite snapshot, import preview, staged DB checks/migrations, selected managed-media restore, pre-restore recovery and explicit replacement implemented. Android document-provider round-trip and damaged archive validation NOT TESTED.
11. **Sharing:** Per-journey ZIP, JSON itinerary/data, GPX/GeoJSON route/track files, selected highlight payloads, PDF summary and local document-provider save implemented. Photo/map PDF content, optional OS share-sheet handoff, and phone-side validation remain.
12. **Integration and acceptance:** Android phone checks for offline use, migration, permissions, provider behavior, backup/restore, exports, and (once implemented) background tracking/maps. iOS checks skipped. No feature is considered runtime-validated without device evidence.

**Verification evidence:** TypeScript compilation passed after the GPS/MapLibre integration. Automated tests and Android bundle export have not been rerun after these source changes. This does not establish physical-device acceptance; Android background behavior, permission prompts, provider round-trip, map downloads, and offline coverage await the user's phone testing. Expo Go cannot run MapLibre; use a development build.

## Manual multi-stop day planning — implementation underway

- Full-screen manual day form, ordered places, Up Next, actual GPS/time, transit detours, and itinerary-owned notes/costs/media are implemented; SQLite migrations 13-16 add the supporting data. Google Maps remains parked; Android verification pending.
- Google Maps/Places/Routes integration is parked until manual device testing and UI customization are complete.
- TypeScript/build check and Android manual acceptance remain pending. See `specs/02-features/itinerary/multi-stop-day-planning/`.
