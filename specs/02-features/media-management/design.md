# Media Management — technical design

**Status:** Schema v9/v10, metadata domain/repository, Expo system pickers, explicit app-managed highlight copying, media/receipt UI, and backup/share payload selection implemented. Android provider acceptance and photo map remain.

`media_assets` stores one media association with explicit provenance (`gallery_reference`, `document_reference`, `managed_highlight`), file metadata, optional paired coordinates, tags JSON, availability, and optional journey/day/journal/expense links. SQL triggers enforce same-journey links and clear optional associations when a day, journal entry, or expense is removed. Gallery/document references store source URIs; managed highlights store safe relative paths only. Removing an association deletes metadata only and never deletes a source file. Backup eligibility is a pure domain predicate: only available managed highlights qualify.

The Expo FileSystem adapter uses explicit system-picker selection, copies only user-designated highlights into app-managed storage, handles provider permission loss, and updates availability after file access failures. Expense receipt association uses `expense_id`. Raw file bytes are never SQLite blobs. No media permission is requested before user selection. A photo map requires the pending MapLibre provider.

For explicitly selected JPEGs, the adapter reads at most the first 512 KiB through a sequential file handle and parses standard EXIF date/time and GPS IFD fields. It never reads image pixel data for extraction. Provider read failures, absent metadata, malformed EXIF, and non-JPEG formats do not block association; capture metadata remains user-editable. Other image/video metadata formats are not automatically extracted in v1.
