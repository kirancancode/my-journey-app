# MyJourney

**Plan. Travel. Explore. Remember.**

MyJourney is an offline-first personal travel journal. SQLite on the device is the source of truth; portable backup and restore remain user-verifiable work.

Start with the [product vision](specs/00-product/PRODUCT_VISION.md), [system architecture](specs/01-architecture/SYSTEM_ARCHITECTURE.md), and [implementation roadmap](specs/06-plans/IMPLEMENTATION_ROADMAP.md).

## Current implementation

The app includes journey create/edit/duplicate/delete/lifecycle, itinerary, vehicles and records, expenses/budgets/receipts, dashboard including GPS session duration, day-linked journal, explicit photo/video references and managed highlights, bounded JPEG EXIF metadata, GPS background tracking/recovery, coordinate route alternatives with MapLibre/offline map packs, photo map, GPX/GeoJSON, per-journey ZIP/PDF exports, and versioned ZIP backup/restore. SQLite schema is version 12.

Expo Location, Expo Task Manager, and MapLibre are installed. GPS uses permission prompts, a module-scope location task, a foreground service on Android, transactional SQLite point writes, pause-aware duration, and recovery controls. Maps support tap-to-place waypoints, attribution, and user-started offline areas. Road routing/geocoding and Android phone acceptance remain open. MapLibre requires an Android development build; Expo Go does not include its native module. Emulator and iOS testing are skipped.

Backup ZIP files are not encrypted. PDF uses the standard WinAnsi font and substitutes unsupported non-Latin glyphs; ZIP/JSON preserve source text.

Feature requirements, designs, tasks, acceptance criteria, and test cases are in `specs/02-features/`.

## Development

Use Node.js 22.13+, 24.3+, or 26+ for Expo SDK 58. Run `npm install`, `npm start`, `npm test`, and `npm exec -- tsc --noEmit`.

## Android APK releases

The GitHub Actions workflow builds a standalone Android release-variant APK and attaches it to a prerelease. Push a version tag such as `v0.1.0`, or run **Build Android APK and Release** from the Actions tab and provide a tag. Download the APK from the resulting GitHub Release and allow installation from the browser or file manager when prompted. The APK includes the JavaScript bundle and is signed with a debug key for testing; it is not a production-signed Play Store build.
