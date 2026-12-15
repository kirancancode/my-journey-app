# System architecture

**Status:** Approved baseline; current feature implementation is tracked in the roadmap and traceability matrix.

## Context and boundaries

MyJourney is a local-first mobile application. The mobile client owns local domain operations and persistence. Device services (location, media picker, filesystem, document provider, notifications) are adapters behind application-facing interfaces. No remote service is required for core use.

```text
Presentation (React Native screens)
        ↓ user intents / view models
Application use cases (journey, tracking, export)
        ↓ ports
Domain model and policies (platform independent)
        ↓ implemented by
Infrastructure adapters (SQLite, files, GPS, maps, document provider)
        ↔ OS services; optional user-directed file exchange
```

## Proposed modular boundaries

- **Presentation:** navigation, forms, accessible status, and rendering; no direct SQL or GPS business rules.
- **Application:** orchestrates use cases and transaction boundaries through interfaces.
- **Domain:** journey, itinerary, expense, vehicle, and track rules with no UI/native imports.
- **Persistence:** SQLite repositories and versioned migrations; managed media/file store.
- **Platform adapters:** permission-aware location, media picker, filesystem/document provider, and map rendering.
- **Export/import:** versioned serializers, archive verification, preview, conflict policy, and transactional application.

Modules should be introduced as code boundaries only where implementation warrants them. Avoid an early microservice or plugin framework.

## Runtime and data flow

User commands validate in application/domain code, commit related structured changes in SQLite transactions, then update the view. GPS sampling is handled by a platform adapter and buffered/persisted in bounded batches with recoverable tracking state. Media associations store provenance and a durable managed copy only when the user selects a highlight. Export builds a manifest and archive from a consistent data snapshot; import verifies and previews before applying.

## Quality attributes

Offline reliability, data integrity, portability, privacy, and maintainability take priority. Essential journey records, route editing, GPS persistence, and exports work locally. Online map tiles and background location behavior depend on platform policies and selected providers and require Android phone validation.

## Decisions and unresolved choices

- React Native, TypeScript, Expo SDK 58, and native development builds are selected.
- Expo SQLite is the source of truth; migrations are maintained in the repository.
- MapLibre is selected. OpenFreeMap Liberty provides an optional OSM-compatible basemap and bounded offline packs; routing/geocoding provider remains open.
- Optional laptop backup is future scope, not a dependency.
- Multi-user readiness means stable ownership boundaries and portable identifiers, not synchronization support.

Significant selections and remaining provider decisions belong in ADRs under `specs/05-decisions/ADR/`.
