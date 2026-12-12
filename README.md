# MyJourney

**Plan. Ride. Explore. Remember.**

MyJourney is an offline-first personal travel journal. SQLite on the device is the source of truth; portable backup and restore remain user-verifiable work.

Start with the [product vision](specs/00-product/PRODUCT_VISION.md), [system architecture](specs/01-architecture/SYSTEM_ARCHITECTURE.md), and [implementation roadmap](specs/06-plans/IMPLEMENTATION_ROADMAP.md).

## Current implementation

The app includes journey create/edit/duplicate/delete/lifecycle, itinerary, vehicles and records, expenses/budgets/receipts, dashboard including completed-session duration, day-linked text journal, explicit photo/video references and managed highlights, bounded JPEG EXIF capture metadata extraction, coordinate-based route alternatives, GPX/GeoJSON, per-journey ZIP and PDF exports, and versioned ZIP backup/restore flows. SQLite schema is version 11.

GPS session/domain storage exists, but native location collection and tracking controls are not integrated. Interactive MapLibre maps, downloadable offline map regions, road routing/geocoding, photo map, Android background tracking, and phone provider round-trip validation remain. Registry access prevented installing Expo Location/Task Manager in this environment. The user plans Android phone testing; no emulator or iOS testing has been performed.

Backup ZIP files are not encrypted. PDF uses the standard WinAnsi font and substitutes unsupported non-Latin glyphs; ZIP/JSON preserve source text.

Feature requirements, designs, tasks, acceptance criteria, and test cases are in `specs/02-features/`.

## Development

Use Node.js 22.13+, 24.3+, or 26+ for Expo SDK 58. Run `npm install`, `npm start`, `npm test`, and `npx tsc --noEmit`.
