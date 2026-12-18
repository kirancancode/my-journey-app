# Changelog

All notable project changes are recorded here. The first entry records the SDD foundation; current implementation status is listed under Unreleased.

## Unreleased

- Replaced the single ongoing-place restriction with independent arrival, departure, and untimed follow-up completion; added visit-time correction and day transit summaries.
- Added journey-owned From/To endpoints with Started/Reached time and GPS events, optional opening/closing odometer readings, and journey elapsed-time summaries.
- Added journey-specific fuel, service, and accessory entry directly from Journey Details.
- Added place-owned activities, planned coordinates and outgoing-leg estimates, preserving existing activity and place associations.
- Replaced the route editor with an automatic planned/arrived/GPS map, retaining saved routes and offline map downloads.
- Added Google Maps directions links and Android place sharing with explicit review; short links without coordinates are not supported.
- Added journey-linked accessory purchase history and accessible place edit/delete timeline controls.
- Captured receipts are copied into durable app-managed storage and can be attached from editable journey expense summaries.
- Added optional journey links to fuel purchases and maintenance records, with journey-level fuel totals and service history.
- Made status notices dismissible and applied dynamic safe-area insets to the main app and form sheets.
- Added separate place and detour counts beneath itinerary day headings.
- Opened newly added detours in their own place details and kept them ahead of the next planned place.
- Added an optional vehicle selector to journey creation and editing; vehicle changes are blocked when journey-linked vehicle history exists.
- Removed repeated place names from itinerary leg metric lines.
- Omitted the repeated itinerary day date from same-day arrival times while retaining the date for arrivals on a different day.
- Added counted Ongoing, Planned, and Completed sections with date/place-derived status, reversible completion, multiple arrived places, and incomplete journeys that never auto-complete from elapsed dates.
- Auto-filled itinerary day numbers/dates, rebased displayed day dates after journey-start edits, showed total itinerary days, merged activities and places into one timeline, and added available GPS leg distance/time.
- Unified detour behavior with planned places, restricted Add stop next to ongoing-place groups after queued detours, and limited detour labeling to timeline entries.
- Enabled editing for all non-Archived journeys and updated the journey-list caption to use “Travel” rather than “Ride”.

- Added camera capture for bill receipts from a place's cost card, with permission messaging and existing media linking/preview preserved.
- Replaced the custom Android date and time controls with native calendar and clock dialogs while preserving the custom picker on iOS and web.
- Added Save, Discard, and Cancel confirmation when leaving a journey form with unsaved edits.
- Added an offline calendar picker to the planned start date field, with month navigation, selectable dates, and a Clear date option. Manual date entry and local YYYY-MM-DD storage remain supported. TypeScript and Android bundle export pass; phone-side interaction is pending.
- Replaced the action-heavy journey feed with ordered Planned, Completed, Ongoing, Drafts, and Archived sections, concise summary cards, and a Journey Details hub for advanced operations. Removed redundant top back controls and routed bottom/system Back through journey details. Manual Android UI validation is pending.

- Added a centered plus button labeled Add journey to the bottom bar; removed duplicate add controls from the scrolling journey list.
- Added 48 dp Android bottom clearance to keep app navigation above three-button system controls.
- Moved primary app navigation to a bottom bar and added a large bottom return-to-Journeys action for sub-screens; Android system Back now returns to the journey list. TypeScript and Android bundle checks pass.
- Updated MapLibre React Native to 11.5.2 to fix Android compilation against React Native 0.88 (getReactTag() API); TypeScript, dependency-tree, and Android JS bundle checks pass. A full Android native rebuild is pending on the connected device.
- Established initial product, architecture, quality, roadmap, traceability, and feature specification documents.
- Implemented the approved Journey Management create/list slice with a versioned SQLite schema, offline-first form, and local journey list.
- Implemented the approved Journey Editing slice with prefilled Draft editing, guarded parameterized SQLite updates, and not-found handling.
- Implemented lifecycle transitions and schema version 2 with a transactional version-1 migration and rollback protection.
- Selected Expo SDK 58 / React Native 0.88 after checking the current stable Expo release; the target baseline is Android 7+ and iOS 16.4+.
- Added domain, use-case, repository, and migration tests; 26 tests pass, TypeScript checks pass, and the Android lifecycle bundle exports. Device acceptance remains pending; Expo recommends React Native 0.88.1 while this lockfile currently has 0.88.0.

## 0.1.0 � Itinerary feature

Added version-3 itinerary storage and offline journey-day and itinerary-item management. Automated test, type-check, and Android export evidence is recorded in `specs/02-features/itinerary/`.

## 0.1.0 � Expense management

Added version-5 expense and per-currency budget storage with offline expense entry, currency-aware reports, day-level totals, and cost per kilometer. Receipt selection depends on the media module.
