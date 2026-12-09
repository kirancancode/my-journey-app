# Backup and restore architecture

**Status:** Proposed baseline; archive contract requires approval before implementation

Backups are explicit user-directed portable archives, proposed as ZIP containers with a versioned JSON manifest, structured JSON and/or SQLite snapshot, route exports, and optional selected highlight files. Encryption is optional in product intent but algorithm, key derivation, recovery UX, and compatibility must be specified before adding it.

Creation validates a consistent snapshot, records format/schema versions and checksums, writes to a temporary destination, verifies the finished archive, then exposes it through a platform document provider. Import first inspects archive paths, versions, checksums, and content; presents a preview and duplicate/conflict summary; then applies selected records transactionally with a recoverable pre-restore state. Never silently overwrite local data.

Cross-platform portability must avoid assumptions about private application paths. Formats and migration support require version policy and compatibility tests. Individual exports (JSON, GPX, GeoJSON, PDF) are distinct from a full restore archive. Google Drive remains manual document export/import unless future policy review authorizes a specific integration. Laptop Wi-Fi backup is deferred.

Open contract decisions: essential versus complete archive contents, canonical JSON schema, database snapshot role, encryption defaults, password recovery limitations, duplicate identity, merge semantics, and compatibility window.
