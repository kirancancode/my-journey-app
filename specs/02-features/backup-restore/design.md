# Backup and Restore — technical design

**Status:** Approved v1 contract implemented in app flows; physical document-provider round-trip remains untested.

Backup separates pure archive/manifest validation from platform file handoff and SQLite snapshot operations. ZIP entries use the uncompressed STORE method and UTF-8 paths to avoid compression dependencies and preserve cross-platform bytes. Every payload has byte length, SHA-256, and ZIP CRC validation. Entry count and total uncompressed size are bounded; paths are normalized relative paths without absolute roots or `..` segments.

Creation serializes the opened SQLite database to a consistent byte snapshot, selects only available managed highlight files for complete archives, constructs manifest, writes a temporary archive through a document-provider adapter, validates the finished bytes, then shares/exports the completed file. Essential backup omits media.

Inspection is read-only: parse central directory, reject duplicate names/path traversal/unsupported compression/version, check CRC, manifest schema, sizes, SHA-256, SQLite header, and schema compatibility. Preview compares journey IDs with the local database and presents overlap plus full replacement impact. User confirmation is required. Before replacement, export a local pre-restore snapshot; deserialize/import to a staging database, run integrity check and supported migrations, then replace the current database only after successful validation. Any error discards staging and leaves the live database unchanged.

Restore v1 replaces the library; it does not attempt record-level merge. Encryption and automatic cloud integrations are excluded. File-system and document-provider adapters are replaceable; ZIP and manifest rules remain UI-independent.
