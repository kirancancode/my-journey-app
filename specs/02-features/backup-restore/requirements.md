# Backup and Restore — requirements

**Status:** Approved under whole-application implementation authorization. Version 1.0.

## Stories
- US-BKP-001: Save an essential portable backup to a location I choose.
- US-BKP-002: Preserve selected Journey Highlights in a complete archive.
- US-BKP-003: Inspect an archive and its conflicts before restoring.
- US-BKP-004: Verify a backup and restore data on Android or iOS without a service account.

## Functional requirements
- FR-BKP-001: Create a ZIP archive with a versioned JSON manifest and SQLite snapshot.
- FR-BKP-002: Essential archive includes structured SQLite data and schema/format metadata.
- FR-BKP-003: Complete archive additionally includes only available selected managed highlights; never package original gallery/document references.
- FR-BKP-004: Record byte length and SHA-256 for each archive payload and verify before restore.
- FR-BKP-005: Preview format/schema version, journey counts, media count, and IDs that overlap local data before restore.
- FR-BKP-006: Restore requires explicit user selection and confirmation; never silently overwrite.
- FR-BKP-007: Preserve a recoverable pre-restore snapshot before applying replacement.
- FR-BKP-008: Reject path traversal, unsupported versions, corrupt checksums, malformed data, oversized entries, and newer unsupported schemas without changing local data.
- FR-BKP-009: Use a replace-the-library restore operation for v1. Preview identifies overlap; user explicitly confirms replacement. Record-level merge is deferred.
- FR-BKP-010: Export remains local/document-provider based; Google Drive is manual file handoff only. No automatic cloud API integration.
- FR-BKP-011: Encryption is not included in v1 because portable key derivation/recovery UX is not yet specified; archive is an ordinary user-controlled file and UI must say so.

## Non-functional requirements
- NFR-BKP-001: Backup creation and validation operate offline.
- NFR-BKP-002: Archive is portable across supported platforms and uses documented UTF-8 paths.
- NFR-BKP-003: Snapshot creation is transactionally consistent and verified before exposing the output.
- NFR-BKP-004: A failed restore leaves the current database unchanged.

## Version 1 format
ZIP STORE entries: `manifest.json`, `database/myjourney.sqlite`, and optionally `media/<safe-relative-path>`. Manifest includes `formatId`, `formatVersion`, `databaseSchemaVersion`, creation timestamp, backup type, and per-file path/size/SHA-256. No device-private absolute paths.
