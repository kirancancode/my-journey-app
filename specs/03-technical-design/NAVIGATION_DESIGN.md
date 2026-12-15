# Navigation design

**Status:** Implemented local screen state machine in `App.tsx`; a navigation library is not required for current flows.

## Thumb-reachable navigation

Main destinations (Journeys, Dashboard, Vehicles, and Backup) appear in a persistent bottom navigation bar rather than as links at the top of the journey list. A raised terracotta plus action labeled **Add journey** sits at the center of that bar and opens the existing create form. Subscreens have no redundant bottom or top return-to-Journeys button. On Android, system Back returns through the hierarchy: place details to itinerary, journey tools to Journey Details, then Journey Details to Journeys. Bottom targets provide at least 52 dp of touch height and expose their labels and selected state to accessibility services.

On Android, the bottom bar reserves 48 dp below its controls so it remains above the three-button system navigation region on devices using that mode.

- AC-NAV-001: Given any primary screen, the four main destinations are available in the bottom navigation bar.
- AC-NAV-002: Given a sub-screen is open, no redundant Back to Journeys button is displayed.
- AC-NAV-003: Given a journey sub-screen, Android system Back returns to Journey Details; from Journey Details it returns to Journeys; from other screens it returns to Journeys.
- AC-NAV-004: Given the Journeys screen, the prior top-row navigation links are absent.
- AC-NAV-005: Given an Android device using three-button system navigation, the app navigation controls remain above the system buttons with a 48 dp lower clearance.
- AC-NAV-006: Given any primary screen, a centered, labeled Add journey action opens the existing journey creation form.
- AC-NAV-007: Given the Journeys screen, journey creation is provided by the bottom action instead of a duplicate add button in the scrolling list.

The journey list is grouped in this order: Planned, Completed, Ongoing, Drafts, Archived. Empty groups are hidden. Planned items sort by journey date ascending; Completed items sort by date descending; remaining items sort newest first. Each compact card shows the journey name, date range, distance, tracked duration, lifecycle status, and associated vehicle travel-mode icon. Tapping any part of a card opens Journey Details.

Journey Details is the action hub for itinerary, route plans, GPS tracking, expenses, journal, media, journey export, edit, lifecycle transition, duplicate, and delete. Journey tool screens are entered from this hub. Android system Back follows the hierarchy; place details return to their itinerary. Journey aggregates for Expenses, Journal, and Media are read-only. No navigation schema is required; list values are computed by repository queries from journey-day, GPS session, and vehicle records.

- AC-NAV-008: Given journeys exist in multiple lifecycle states, when the list opens, then non-empty sections appear in Planned, Completed, Ongoing, Drafts, Archived order, with Planned before Completed.
- AC-NAV-009: Given a journey appears in the list, when its card renders, then it shows the title, date or date range, distance, tracked duration, lifecycle, and vehicle mode icon, with unavailable totals shown as an em dash.
- AC-NAV-010: Given any journey card, when the user taps it, then Journey Details opens for that journey and exposes its existing advanced operations.
- AC-NAV-011: Given a journey subfeature is open, when the user presses Android system Back, then Journey Details reopens; place details return to Itinerary; from Journey Details, Back returns to Journeys.
- AC-NAV-012: Given a screen has bottom navigation, then redundant top back-to-Journeys controls are absent.

Archived journeys remain view-only where feature specifications require. Backup/Restore is a global tool. Create forms return to the list after save; editing an existing journey returns to its details screen.

GPS Tracking controls are exposed from each journey. The task is registered at module load so background location events can run without mounted UI. Route planning embeds MapLibre for tap-to-place waypoint editing and offline areas; the media screen embeds the coordinate photo map. Introduce a navigation library only if deep links, nested stacks, or back-stack requirements justify it.
