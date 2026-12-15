# Travel journal — technical design

**Status:** Text journal implemented; media extension reserved

Schema v6 adds `journal_entries` with stable IDs, journey/day links, date, optional title, required body, and timestamps. A composite FK enforces day ownership. A before-delete day trigger clears only the entry day ID. Journey deletion cascades entries. Timeline reads order by date then creation timestamp and ID.

The application layer validates text/date, enforces read-only behavior, and maps constraint errors. The journey-level screen aggregates existing journal entries and non-empty stop notes. Stop notes are editable in Itinerary. Migration 17 adds nullable `entry_time` to preserve selected local time.

All storage is local and parameterized. Entry updates/deletes are scoped to the selected journey. Errors leave entry form values available for retry.
