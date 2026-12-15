# Travel journal — requirements

**Status:** Text journal and media association integration implemented; coordinate photo map is implemented, with Android map/provider validation pending.

## Objective and stories

Preserve a chronological, day-aware written account of each journey offline.

- US-JNL-001: Add a dated note to a journey or a specific itinerary day.
- US-JNL-002: Review entries in chronological order and correct/delete a written memory.
- US-JNL-003: Continue reading journal entries for Archived journeys without changing them.

## Functional requirements

- FR-JNL-001: Create, edit, and explicitly delete a journal entry with date, optional title, required body, and optional day association.
- FR-JNL-002: An associated day must belong to the same journey.
- FR-JNL-003: Deleting a day clears its journal association but preserves the entry.
- FR-JNL-004: Display entries ordered by date, creation time, and stable ID.
- FR-JNL-005: Archived journeys are read-only.
- FR-JNL-006: Validate date/title/body lengths and retain input after failures.
- FR-JNL-007: Work offline and use stable IDs and parameterized SQL.
- FR-JNL-008: Media associations may be added in a later migration; deleting an entry must not delete original photos/videos.
- FR-JNL-009: The journey-level notes screen shall show existing journal entries and all non-empty place notes as read-only chronological content; stop notes remain editable from Itinerary.
- FR-JNL-010: Journal entry dates shall use a local calendar and HH:MM time field defaulted to the current local date/time; both persist offline.

## Data rules

- Entry date is a valid ISO calendar date (YYYY-MM-DD).
- Title is optional, trimmed, up to 160 Unicode code points.
- Body is required, trimmed, 1–20,000 Unicode code points.
- Journey/day references are stable IDs, and day deletion preserves the entry without day association.
- Entry day association is read-only for Archived journeys.

## NFRs and out of scope

- NFR-JNL-001: SQLite local storage is authoritative; no network is needed.
- NFR-JNL-002: Journey/day relationships are validated at the database boundary; writes are atomic.
- NFR-JNL-003: Original media remains user-owned and is not deleted by journal operations.
- Photos, videos, metadata extraction, tags, photo maps, highlight copies, and export are handled in the media feature specification.
