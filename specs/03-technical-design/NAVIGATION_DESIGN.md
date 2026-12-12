# Navigation design

**Status:** Implemented local screen state machine in `App.tsx`; a navigation library is not required for current flows.

The journey list links to Dashboard, Vehicles, Backup/Restore, Itinerary, Expenses, Journal, Route Plans, and Photos/Videos. Journey subfeatures receive the selected journey and return to the list. Archived journeys are read-only. Expense rows support receipt selection/removal. Backup/Restore is a global tool. Create/edit forms return to the list after save.

Native GPS tracking controls and a map screen remain unwired. Sharing/export handoff beyond GPX/GeoJSON generation is pending. Introduce a navigation library only if deep links, nested stacks, or back-stack requirements justify it.
