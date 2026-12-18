# Manual multi-stop day planning — implementation tasks

**Status:** Implemented; physical-device verification pending.

- [x] MSD-T01 Finalize manual-only scope and acceptance criteria; park Google integration.
- [x] MSD-T02 Add SQLite migration for ordered day places without rewriting existing rows.
- [x] MSD-T03 Add domain validation and transactional day/place persistence.
- [x] MSD-T04 Implement the full-screen form with place add/remove/reorder and manual distance.
- [x] MSD-T05 Display saved places in route order and retain legacy endpoint fallback.
- [x] MSD-T06 Add persistent pending/arrived/completed follow-up state, arrival timestamps, and a distinct physical departure event.
- [x] MSD-T07 Replace arrow-separated place summary with a progress timeline and place-adjacent remove icon.
- [x] MSD-T08 Manage existing expense records inside stop details, retain day totals, and add optional stop associations.
- [x] MSD-T09 Capture arrival GPS coordinates when permission/fix is available; preserve timestamp-only arrival when unavailable.
- [x] MSD-T10 Queue pending detours after the latest departed place and before Up Next.
- [x] MSD-T11 Add migration 15 for GPS/detour metadata and migration 16 for notes and stop-linked expenses/media.
- [x] MSD-T12 Integrate stop details for notes, costs, receipts, and selected photos within Itinerary.
- [x] MSD-T13 Add queued detours, Android Back unsaved-change prompt, place deletion, accordion days, media previews, read-only journey aggregates, and completed-progress summary.
- [x] MSD-T14 Add calendar/time picker defaults and persisted local time for journey starts, itinerary days, costs, journal entries, and vehicle records (migrations 17-18).
- [x] MSD-T15 Run focused Node tests, TypeScript, and Android bundle export; record full-suite fixture failures separately.
- [x] MSD-T16 Run focused automated tests, TypeScript, and Android bundle export.
- [x] MSD-T17 Unify place/activity timeline, limit Add stop next to ongoing groups, and use only a timeline detour badge.
- [x] MSD-T18 Add automatic day defaults, rebased displayed dates, itinerary day count, and available GPS leg metrics.
- [x] MSD-T19 Update journey status sections and reversible completion; keep past uncompleted journeys incomplete.
- [x] MSD-T20 Persist journey-owned endpoints and Started/Reached events, endpoint odometers, cross-day transit metrics, and planned-versus-actual summaries.
- [ ] MSD-T21 Verify acceptance criteria manually on Android phone; report results and update task status.
