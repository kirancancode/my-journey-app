# Travel journal — technical design

**Status:** Text journal implemented; media extension reserved

Schema v6 adds `journal_entries` with stable IDs, journey/day links, date, optional title, required body, and timestamps. A composite FK enforces day ownership. A before-delete day trigger clears only the entry day ID. Journey deletion cascades entries. Timeline reads order by date then creation timestamp and ID.

The application layer validates text/date, enforces Archived read-only behavior, and maps constraint errors. The screen is opened from a journey card and provides timeline, add/edit modal, and explicit delete confirmation. Media references are not created here; a later media migration adds their association without changing body records.

All storage is local and parameterized. Entry updates/deletes are scoped to the selected journey. Errors leave entry form values available for retry.
