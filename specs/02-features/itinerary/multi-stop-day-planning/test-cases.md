# Manual multi-stop day planning — test cases

**Status:** Focused automated tests run; physical-device acceptance remains pending.

| ID | AC | Scenario |
|---|---|---|
| TC-MSD-001 | AC-MSD-001 | Open add and edit day on a phone; confirm the form is full screen above bottom app navigation. |
| TC-MSD-002 | AC-MSD-002 | Add three places, reorder, remove one, save, reopen, and check order. |
| TC-MSD-003 | AC-MSD-003 | Enter planned km, save, reopen, and confirm value is unchanged. |
| TC-MSD-004 | AC-MSD-004 | Turn off connectivity, save a day with multiple places, close/reopen the app, and confirm persistence. |
| TC-MSD-005 | AC-MSD-005 | Edit a pre-migration day and confirm its legacy endpoints and planned km appear. |
| TC-MSD-006 | AC-MSD-006 | Submit a blank place and correct it; confirm the form retains all other values. |
| TC-MSD-007 | AC-MSD-007 | Open an archived journey and verify day editing controls are unavailable. |
| TC-MSD-008 | AC-MSD-008 | Mark a pending place Arrived; verify ongoing state and arrival time display. |
| TC-MSD-009 | AC-MSD-009 | Mark it Complete, verify completion time, then Reopen and verify ongoing state. |
| TC-MSD-010 | AC-MSD-010 | Update/reorder the plan, restart the app, and verify timestamps remain on the same place. |
| TC-MSD-011 | AC-MSD-011 | Add stop-linked costs in two currencies from timeline details and verify both totals appear on the day timeline. |
| TC-MSD-012 | AC-MSD-012 | Complete a place with location permission; verify completion date/time and current coordinates display. |
| TC-MSD-013 | AC-MSD-013 | Deny location permission or disable location; verify completion still saves with a timestamp and no coordinates. |
| TC-MSD-014 | AC-MSD-014 | Confirm Add stop next appears only for an ongoing place and follows queued detours. |
| TC-MSD-015 | AC-MSD-015 | Open a place, add/edit notes, a cost, and selected photo; return/reopen and verify all remain attached to that place. |
| TC-MSD-016 | AC-MSD-016 | Add a detour from an ongoing place and verify it starts pending after existing detours and before Up Next. |
| TC-MSD-017 | AC-MSD-017 | Complete a planned place and a detour; verify completion data then edit their details after completion. |
| TC-MSD-018 | AC-MSD-018 | Verify planned route order, inserted detour order, and actual date/time stamps across the day's timeline. |
| TC-MSD-019 | AC-MSD-019 | Remove a place with linked cost/media; verify expense/media remain linked to the day and source files remain untouched. |
| TC-MSD-020 | AC-MSD-026 | Add/edit a cost, choose date and time, restart, and verify both persist while daily totals group by date. |
| TC-MSD-021 | AC-MSD-020 | While a place is ongoing, queue two Add stop next detours and verify their order before the next planned destination. |
| TC-MSD-022 | AC-MSD-021/022 | Edit place fields, test system Back Stay/Discard/Save, then delete a place and verify its day-linked records remain. |
| TC-MSD-023 | AC-MSD-023/024/025 | Expand/collapse days; inspect photo/video counts and previews; verify completed distance/time against available track data. |
| TC-MSD-024 | AC-MSD-027/028 | Create/edit journey and day date/time; restart to verify persistence; confirm journey aggregate Expenses/Journal/Media are read-only. |
| TC-MSD-025 | AC-MSD-029 | Open a detour and confirm its details/progress match planned places and only its timeline entry is labeled. |
| TC-MSD-026 | AC-MSD-030 | Mix timed and untimed places and activities; confirm timed interleaving and stable source order for untimed entries. |
| TC-MSD-027 | AC-MSD-031 | Change the journey start date; confirm displayed day dates shift while stored day dates remain unchanged. |
| TC-MSD-028 | AC-MSD-032 | Advance beyond an uncompleted itinerary; confirm it stays incomplete until explicitly completed. |
| TC-MSD-029 | AC-MSD-033 | Confirm between-place GPS distance and elapsed time appear only when their source data exists. |
