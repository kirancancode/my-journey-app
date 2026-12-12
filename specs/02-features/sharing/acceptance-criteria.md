# Sharing and exports — acceptance criteria

**Status:** Export formats implemented; physical file handoff NOT TESTED.

- AC-SHR-001 (FR-SHR-001): ZIP contains one journey JSON, all route/track files, manifest checksums, and only selected highlight binaries.
- AC-SHR-002 (FR-SHR-002): GPX and GeoJSON contain identical ordered WGS84 points for planned and recorded tracks; recorded segments remain distinct and no cross-segment line is emitted.
- AC-SHR-003 (FR-SHR-003): Unselected media files are absent from ZIP and its media metadata selection.
- AC-SHR-004 (FR-SHR-004): PDF begins with a valid PDF header, has xref/EOF, and paginates long summaries.
- AC-SHR-005 (FR-SHR-005): Export asks for a destination and works offline.
- AC-SHR-006 (FR-SHR-006): WinAnsi substitution is disclosed; structured ZIP preserves Unicode.
