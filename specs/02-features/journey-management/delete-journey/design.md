# Delete journey — technical design

**Status:** Approved for implementation.

The list action confirms the scope before calling `deleteJourney`. The use case looks up the journey and calls the repository's transactional delete. SQLite foreign keys cascade journey-owned rows; vehicle histories use `ON DELETE SET NULL` and are retained. Before the database deletion, the app captures only safe relative paths for `managed_highlight` assets. It removes those files only after the cascade succeeds. Original references are metadata only and their source URIs are never passed to delete operations. File cleanup failures do not roll back a successful database delete; the UI reports how many managed copies could not be removed.

No cleanup occurs when the journey is missing or the database operation fails. Confirmation is required for Draft and Archived journeys alike.
