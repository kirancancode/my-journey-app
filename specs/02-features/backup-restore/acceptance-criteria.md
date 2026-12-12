# Backup and Restore — acceptance criteria

**Status:** Defined; implementation pending.

- AC-BKP-001 (FR-BKP-001/002): Essential backup opens as ZIP and contains supported manifest and SQLite payload.
- AC-BKP-002 (FR-BKP-003): Complete backup contains only selected available managed highlights; original references are listed as metadata but their files are absent.
- AC-BKP-003 (FR-BKP-004): Any payload byte change fails SHA-256 or CRC validation.
- AC-BKP-004 (FR-BKP-005): Preview displays schema/format, journeys, highlight count, and matching IDs.
- AC-BKP-005 (FR-BKP-006/009): No replacement occurs until the user confirms the previewed replace operation.
- AC-BKP-006 (FR-BKP-007/008): Failed preflight or staging import leaves the current database unchanged and preserves pre-restore recovery file when replacement begins.
- AC-BKP-007 (FR-BKP-008): Traversal, duplicate paths, corrupt ZIP, unsupported version, and newer schema are rejected.
- AC-BKP-008 (FR-BKP-010): Export/import uses platform document picker and has no mandatory cloud account.
- AC-BKP-009 (FR-BKP-011): Backup UI discloses that v1 archive files are not encrypted.
