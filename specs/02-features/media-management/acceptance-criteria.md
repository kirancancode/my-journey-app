# Media Management — acceptance criteria

**Status:** UI, metadata, picker, photo-map implementations are complete; Android provider/map acceptance remains NOT TESTED.

- AC-MED-001 (FR-MED-001): No gallery enumeration occurs during app initialization.
- AC-MED-002 (FR-MED-002/003): A saved media item round-trips type, provenance, metadata, and associations.
- AC-MED-003 (FR-MED-004): Removing media metadata leaves the referenced source untouched.
- AC-MED-004 (FR-MED-005): Missing and permission-expired states remain displayable.
- AC-MED-005 (FR-MED-006): Only available managed highlights with safe paths are included in export selection.
- AC-MED-006 (FR-MED-007): Cross-journey day/journal/expense associations fail atomically.
- AC-MED-007 (FR-MED-008): Receipt media can reference an expense from its own journey.
- AC-MED-008 (FR-MED-009): Caption/tag update does not change provenance or URI/path.
- AC-MED-009 (NFR-MED-002): Absolute and traversal managed paths are rejected.
- AC-MED-010 (FR-MED-007): A user can change an item's travel-day association or return it to journey-level association; invalid cross-journey days are rejected without changing the saved association.
- AC-MED-011 (FR-MED-002/010): Valid capture time and paired coordinates can be saved and reloaded; invalid time, out-of-range coordinates, or a single coordinate are rejected without changing saved metadata.
- AC-MED-012 (FR-MED-011): A selected JPEG with valid EXIF capture time/GPS adds those values to its media metadata; malformed or absent EXIF is ignored and selection still succeeds.
- AC-MED-013 (FR-MED-012): Media with paired coordinates appears as a marker; selecting it displays its caption and saved coordinates, while items without coordinates are omitted.
