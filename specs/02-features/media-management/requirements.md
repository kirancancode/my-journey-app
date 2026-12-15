# Media Management — requirements

**Status:** Approved under whole-application implementation authorization. Version 1.1.

## Stories
- US-MED-001: Select photos, videos, receipts, and documents explicitly from device providers.
- US-MED-002: Associate items with a journey/day/journal entry or expense and add captions/tags.
- US-MED-003: Preserve selected Journey Highlights independently in app-managed storage.
- US-MED-004: Continue using the journal when a referenced file permission expires or file disappears.

## Functional requirements
- FR-MED-001: Never scan or import the full device gallery automatically.
- FR-MED-002: Store file metadata, provenance, optional capture timestamp and paired GPS coordinates in SQLite.
- FR-MED-003: Distinguish gallery/document references from explicit managed highlights.
- FR-MED-004: Removing an association never deletes the original referenced item.
- FR-MED-005: Missing files and expired permissions are marked and presented without crashing or dropping journal text.
- FR-MED-006: Only available selected managed highlights are eligible for portable backup/shared package payloads.
- FR-MED-007: Validate same-journey associations for day, journal entry, and expense.
- FR-MED-008: Receipts can be linked to expenses while remaining separate metadata/files.
- FR-MED-009: Captions and tags can be edited without modifying the source item.
- FR-MED-010: The user can add or correct optional capture time and paired GPS coordinates when the picker does not provide them.
- FR-MED-011: When a selected JPEG contains standard EXIF capture time or GPS data, the app extracts it from the metadata header without decoding image pixels.
- FR-MED-012: Show media items with saved coordinates on a photo map; selecting a marker shows its file name, caption, and coordinates.

## Non-functional requirements
- NFR-MED-001: Media associations are stored offline and work without network access.
- NFR-MED-002: Managed media uses safe relative app-managed paths; never trust imported absolute paths.
- NFR-MED-003: Capture location is optional and is never inferred without source metadata or user consent.

Picker integrations, video-size limits, and native URI persistence depend on platform libraries; full-gallery enumeration is out of scope.
