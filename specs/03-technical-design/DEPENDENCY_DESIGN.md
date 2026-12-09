# Dependency design

**Status:** Initial proposal; no packages selected

Prefer platform APIs or small maintained libraries behind adapters. Candidate categories needing evaluation: React Native/Expo runtime, SQLite and migrations, navigation, MapLibre binding, background location, media/document pickers, ZIP/archive handling, and PDF export. Evaluate maintenance, native build requirements, offline behavior, data access, licensing, platform parity, and upgrade path. Avoid cloud SDKs, analytics SDKs, and large frameworks without approved requirements. Record selected dependencies and rationale in an ADR before integration.
