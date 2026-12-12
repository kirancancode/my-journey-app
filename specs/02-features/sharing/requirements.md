# Sharing and exports — requirements

**Status:** Approved under whole-application authorization. Version 1.0.

## Functional requirements
- FR-SHR-001: Export one journey as a portable versioned ZIP with journey, itinerary, expenses, journal, planned routes, recorded tracks, and selected managed highlights.
- FR-SHR-002: Include planned routes and recorded GPS tracks as GPX and GeoJSON when they contain at least two points; recorded pause/recovery boundaries must remain separate segments in each format.
- FR-SHR-003: Let the user select which managed Journey Highlights are included; never package original gallery/document files.
- FR-SHR-004: Export a readable PDF travel summary with journey, itinerary, expenses, and journal text.
- FR-SHR-005: Save exports through a user-selected local/document-provider destination without a hosted sharing service.
- FR-SHR-006: Preserve the original structured data and file bytes; disclose any PDF font glyph substitutions.

## Non-functional requirements
- NFR-SHR-001: Export works offline and is initiated by the user.
- NFR-SHR-002: Export errors leave journey records and source media unchanged.
- NFR-SHR-003: User-selected package paths are safe, stable, and checksummed.

PDF uses the built-in Helvetica WinAnsi typeface; characters outside WinAnsi are substituted in PDF output only. JSON and ZIP data preserve the original Unicode text.
