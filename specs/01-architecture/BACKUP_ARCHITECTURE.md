# Backup and restore architecture

**Status:** Approved v1 archive contract; codec and snapshot/preview foundation implemented, native document handoff and replacement restore pending.

Backups are explicit user-directed portable ZIP STORE archives with a versioned JSON manifest and SQLite snapshot. Complete archives may include only selected, available app-managed highlights. Manifest payloads include byte length and SHA-256; ZIP CRC is checked during parsing. V1 archives are not encrypted and the UI must disclose this.

Creation serializes a consistent SQLite database snapshot, writes a temporary archive through a platform document provider, verifies it, and only then exposes the file. Import rejects unsafe/duplicate paths, unsupported compression, malformed headers, CRC or SHA mismatch, unsupported versions, and oversized entries. Preview displays schema/version/counts and overlapping journey IDs. V1 restore replaces the library only after explicit confirmation and a recoverable pre-restore snapshot; staging validation and migration happen before replacement. Record-level merge, key recovery/encryption, laptop Wi-Fi, and automatic cloud APIs are deferred.
