# Manual multi-stop day planning — acceptance criteria

**Status:** Implemented; physical-device acceptance pending.

- AC-MSD-001: Given add or edit day is selected, the day form fills the available screen above app navigation.
- AC-MSD-002: Given multiple places are entered, add/remove/up/down controls change the ordered list and save/reload preserves it.
- AC-MSD-003: Given a planned kilometer value is entered, save stores that value without deriving it from places or calling a service.
- AC-MSD-004: Given the device is offline, a valid day and its places save to SQLite.
- AC-MSD-005: Given an old day has no stop rows, editing initializes places from its legacy start/end fields and preserves its planned distance unless changed.
- AC-MSD-006: Given invalid data or a persistence failure, the form remains open with entered values available.
- AC-MSD-007: Given a journey is archived, the day remains view-only.
- AC-MSD-008: Marking a pending place Arrived changes it to ongoing and stores/displays the local arrival time.
- AC-MSD-009: Marking an ongoing place Complete changes it to completed and stores/displays the local completion time; Reopen makes it ongoing again.
- AC-MSD-010: Closing/reopening the app or reordering the day does not detach progress and timestamps from their places.
- AC-MSD-011: Stop-linked costs are included in day totals on the timeline; their category, notes, currency, and receipt details are available from the stop detail view.
- AC-MSD-012: Given a place is completed and location permission/fix is available, its completion date, time, latitude, and longitude are saved and displayed.
- AC-MSD-013: Given location permission is denied or GPS fails, Complete still saves the completed state and timestamp without coordinates.
- AC-MSD-014: Given a place is ongoing, Add stop next appears after its queued detours; if no place is ongoing, the control is absent.
- AC-MSD-015: Opening a timeline entry allows notes, stop-linked costs/receipts, and selected photos to be added or edited without leaving Itinerary.
- AC-MSD-016: A newly queued detour starts pending and is inserted after existing detours before Up Next.
- AC-MSD-017: Completed planned places and detours retain editable details and display completion date/time/GPS when available.
- AC-MSD-018: The timeline preserves planned route order, inserts detours at their actual journey point, and displays recorded arrival/departure date/time.
- AC-MSD-019: Removing a place preserves linked expenses/media at the day level, removes only the optional stop link, and never deletes original media files.
- AC-MSD-020: Given a place is ongoing, Add stop next can be used repeatedly; each queued detour appears after the ongoing place and before the next planned place as pending.
- AC-MSD-021: Given place name or notes are edited, one Save action persists both; system Back with unsaved edits offers Save, Discard, or Stay.
- AC-MSD-022: Given a place is deleted after confirmation, it is removed while day-level expense/media records and original files are preserved.
- AC-MSD-023: Given multiple travel days exist, expanding one day collapses any previously expanded day.
- AC-MSD-024: Given media is attached, separate photo/video counts and thumbnails are shown; tapping an image opens a full-size preview.
- AC-MSD-025: Given completed places and GPS/time data exist, cumulative recorded distance and elapsed time through the last completed stop are shown; missing data is labeled unavailable.
- AC-MSD-026: Given a cost is added or edited, its calendar defaults to today and time defaults to now; selected local date/time persist and the cost remains in the correct daily total.
- AC-MSD-027: Given a journey start or travel day is created/edited, the shared calendar/time selector defaults to current local date and time, and both values persist after restart.
- AC-MSD-028: Given a journey-level Expenses, Journal, or Photos/Videos view is opened, it aggregates records read-only while edits remain available from place details in Itinerary.
- AC-MSD-029: Given a detour is opened, its details and status operations match a planned place and only the timeline shows its detour label.
- AC-MSD-030: Given a journey contains places and activities, the timeline interleaves available times and preserves source order for untimed entries.
- AC-MSD-031: Given a journey start date changes, displayed itinerary day dates shift by day-number offset without rewriting saved day dates.
- AC-MSD-032: Given an uncompleted journey's dates pass, it remains incomplete until the user marks it Completed.
- AC-MSD-033: Given place timestamps and GPS track points are available, consecutive places show departure-to-arrival elapsed time and GPS distance; missing values are omitted.
