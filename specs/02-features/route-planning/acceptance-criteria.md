# Route Planning — acceptance criteria

**Status:** Coordinate editor, persistence, MapLibre rendering, point placement, and bounded offline area controls implemented; Android map/offline behavior remains NOT TESTED. Road routing/geocoding remain unavailable.

- AC-RTE-001 (FR-RTE-001): A saved route alternative can be loaded by journey ID.
- AC-RTE-002 (FR-RTE-002): Waypoints persist in origin-to-destination order with valid WGS84 coordinates.
- AC-RTE-003 (FR-RTE-003): Reordering changes sequence only and retains waypoint values.
- AC-RTE-004 (FR-RTE-004): Optional non-negative planned distance and duration round-trip.
- AC-RTE-005 (FR-RTE-005): Activating one alternative deactivates the prior active alternative atomically.
- AC-RTE-006 (FR-RTE-006): Exported GPX parses as XML and GeoJSON parses as a LineString with the same ordered coordinates.
- AC-RTE-007 (FR-RTE-007): Route records can be created and loaded offline.
- AC-RTE-008 (FR-RTE-008): No road estimate is shown when no routing provider has supplied one.
- AC-RTE-009 (FR-RTE-009): The ordered route is drawn over the basemap; tapping after selecting a waypoint writes the tapped WGS84 coordinate into that waypoint.
- AC-RTE-010 (FR-RTE-010): User-selected map bounds start a visible offline-pack download, report its progress, and can be deleted; estimated areas above the app limit are rejected before download.
- AC-RTE-011 (FR-RTE-011): OpenStreetMap/OpenFreeMap attribution remains visible and the screen identifies the online map provider.
