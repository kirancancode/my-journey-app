# Specification changelog

## 2026-12-09 — Initial SDD foundation

- Added product vision, requirements, scope, glossary, traceability, architecture, technical design, quality strategy, and roadmap.

## 2026-12-10 — Journey management

- Implemented local SQLite journey create/list, Draft editing, lifecycle transitions, and v1-to-v2 data-preserving migration.
- Automated checks and Android bundle evidence are recorded in feature specifications. Physical-device acceptance remains NOT TESTED.

## 2026-12-10 — Itinerary

- Added schema v3 journey days and ordered itinerary items with offline CRUD and Archived read-only UI.
- Thirty-five automated tests, TypeScript, and Android export pass. Physical-device acceptance remains NOT TESTED.

## 2026-12-10 — Vehicle management

- Added schema v4 vehicles, journey associations, odometer/fuel/service history, archive, and derived vehicle distance/fuel efficiency.
- Forty-four automated tests, TypeScript, and Android export pass. Physical-device acceptance remains NOT TESTED.

## 2026-12-10 — Expense management core

- Added schema v5 expenses, currency-specific budgets, same-journey/day enforcement, and day-delete unlinking that preserves expenses.
- Added offline expense CRUD, currency-grouped reports, daily totals, budget comparison, and cost/km. Fifty-four automated tests, TypeScript, and Android export pass. Receipt attachment awaits media integration.

## 2026-12-10 — Dashboard core

- Added offline journey/lifecycle counts, actual distance, currency-grouped expenses, upcoming/recent journeys, and vehicle distance.
- Duration is omitted until GPS tracking provides a source. Fifty-four automated tests, TypeScript, and Android export pass. Physical-device acceptance remains NOT TESTED.
## 2026-12-10 — Text journal

- Added schema v6 day-aware journal entries, validation, offline create/edit/delete, chronological timeline, and Archived read-only view.
- Day deletion unlinks entries while preserving their text. Fifty-nine tests, TypeScript, and Android export pass; photo/video media remains pending.

## 2026-12-10 — Text journal

- Added schema v6 day-aware journal entries, validation, offline create/edit/delete, chronological timeline, and Archived read-only view.
- Day deletion unlinks entries while preserving their text. Fifty-nine tests, TypeScript, and Android export pass; photo/video media remains pending.

## 2026-12-10 — Text journal

- Added schema v6 day-aware journal entries, validation, offline create/edit/delete, chronological timeline, and Archived read-only view.
- Day deletion unlinks entries while preserving their text. Fifty-nine tests, TypeScript, and Android export pass; photo/video media remains pending.

## 2026-12-10 â€” GPS, routes, and media metadata

- Added GPS schema v7, session/point domain rules, persistence and restart recovery operation.
- Added route schema v8, offline coordinate alternatives, editable waypoint ordering, GPX and GeoJSON serialization.
- Added media schema v9, provenance and association metadata, safe managed paths, and managed-highlight export eligibility.
- 71 automated tests pass; TypeScript check and Android export are being revalidated. Native location, map, picker, file-copy, backup/restore, sharing UI and Android phone acceptance remain incomplete.

## 2026-12-10 â€” GPS, routes, media, and backup foundations

- Added GPS schema v7 and session/point domain, repository, and recovery operations.
- Added route schema v8, coordinate waypoint editing/reordering, and GPX/GeoJSON serializers.
- Added media schema v9, local metadata/provenance rules, and highlight backup eligibility.
- Added ZIP STORE codec, safe path/parser checks, CRC32/SHA-256 manifest validation, SQLite snapshot creation, and restore preview foundation.
- Automated tests, TypeScript, and Android export pass. Native GPS/maps/pickers, backup document handoff and replacement restore, sharing UI, and Android phone acceptance remain incomplete.

## 2026-12-10 â€” Media and backup flows

- Added schema v10 receipt link synchronization and local file picker/highlight/receipt UI using Expo FileSystem.
- Added essential/complete ZIP creation, document folder export, import selection, staged SQLite integrity/migration and overlap preview, pre-restore recovery archive, and explicit replacement restore.
- 77 automated tests and TypeScript passed before these final integrations; Android export and full checks are being rerun. Provider and restore behavior on Android phone remains NOT TESTED.

## 2026-12-10 — Journey sharing exports

- Added per-journey ZIP with journey/itinerary/expense/journal/route/GPS data, selectable managed highlights, and GPX/GeoJSON route files.
- Added paginated PDF summaries with clear disclosure for glyphs beyond the built-in font.
- 80 automated tests, TypeScript, and Android export pass. Physical Android file-provider and viewer acceptance remains NOT TESTED.


## 2026-12-10 — Media day links

- Added optional day selection for newly associated photos/videos and included day context in the media list.
- Added validation for edited captions and tags.

# Unreleased

- Added editing for media travel-day associations, including returning an item to journey-level association.
- Reconcile interrupted GPS recording rows to recovery-needed during app initialization.
- Synchronized implementation roadmap and requirement traceability with completed backup, restore, sharing, and media flows.
- Added editable capture timestamp and coordinate fields to media details with validation.
- Extract capture time and GPS coordinates from bounded JPEG EXIF metadata when available.
- Add journey duplication as a new Draft without copying trip history or child records.
- Add confirmed journey deletion with database cascades, preservation of original provider files, and cleanup of managed highlights.
- Aggregate completed GPS session duration into the offline dashboard.
- Add SQLite v11 segment markers for pause/recovery-safe track distance and preserve track segments in GPX/GeoJSON exports.
- Show linked GPS distance by itinerary day separately from manually entered actual kilometers.

