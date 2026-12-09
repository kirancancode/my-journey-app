# Media architecture

**Status:** Proposed baseline

Original gallery items remain in their existing user-controlled location. The app stores permission-dependent references when available and handles revoked access or moved/missing items as unavailable without deleting originals. Gallery selection is user initiated; no full-gallery scan/import is allowed.

When the user explicitly marks an item as a Journey Highlight, copy it into app-managed media storage and record a stable relative path, media type, size, checksum, capture time/GPS metadata when available, caption, tags, and associations. Removing an association never deletes the original; deletion of a managed copy requires an explicit, clearly scoped action and must account for other references.

Only selected highlights are included in complete backups or shared journey packages. Essential backup inclusion is TBD. Backup manifest entries identify media checksums and missing/unavailable sources. Restore verifies safe relative paths and checksums before materializing files.

Platform URI persistence, iCloud/Android provider behavior, video size limits, metadata privacy, and duplicate asset identity remain open for a dedicated feature specification.
