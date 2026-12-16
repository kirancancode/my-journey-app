# Itinerary — test cases

**Status:** Focused automated validation complete; manual phone UI checks NOT TESTED.

| Case | Criterion | Scenario |
|---|---|---|
| TC-ITI-001 | AC-ITI-001 | Create a dated day offline with endpoints and distances; reload and verify fields. |
| TC-ITI-002 | AC-ITI-002 | Duplicate day number/date; save fails without changing the existing day. |
| TC-ITI-003 | AC-ITI-003 | Update a day; verify only its fields change. |
| TC-ITI-004 | AC-ITI-003 | Delete a day and confirm; verify day and child items are removed. Cancel deletion and verify both remain. |
| TC-ITI-005 | AC-ITI-004 | Add each item kind; verify position order and optional text/time display. |
| TC-ITI-006 | AC-ITI-005 | Update/delete an item; neighboring items remain. |
| TC-ITI-007 | AC-ITI-006 | Test invalid dates, number, distance, title, time, and reversed time range; verify no write. |
| TC-ITI-008 | AC-ITI-007 | Open an archived journey; verify content is readable and mutation controls absent. |
| TC-ITI-009 | AC-ITI-008 | Migrate v2 fixture; verify journey rows preserved and itinerary schema available. |
| TC-ITI-010 | AC-ITI-009 | Add days across a month boundary; verify sequential numbers, incremented dates, and day count. |
| TC-ITI-011 | AC-ITI-010 | Change the journey start date; verify displayed dates shift and repository day dates remain unchanged. |
| TC-ITI-012 | AC-ITI-011 | Combine timed and untimed places/items; verify timed interleaving and stable per-source fallback order. |
| TC-ITI-013 | AC-ITI-012 | Verify Add stop next is absent without an ongoing place and follows queued detours when present. |
| TC-ITI-014 | AC-ITI-013 | Add a detour; verify place details/progress match planned places and the badge appears only in the timeline. |
| TC-ITI-015 | AC-ITI-014 | Verify GPS distance and elapsed time for a complete leg, and omit each metric when its source is missing. |
| TC-ITI-016 | AC-ITI-015 | Advance beyond the final scheduled day without explicit completion; verify the journey remains incomplete. |



Automated evidence: focused itinerary/journey tests pass; TypeScript check and Android bundle export pass. The full suite reports five existing SQLite migration-fixture failures involving missing legacy columns (`travel_time`, `recorded_time`, `journey_day_stop_id`, `entry_time`, and `media_assets.journey_day_stop_id`). Phone interaction and offline behavior on a physical device remain NOT TESTED.
