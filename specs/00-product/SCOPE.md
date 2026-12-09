# Product scope

**Status:** Initial proposal

## Initial product scope

- Local-first personal journey records and dashboard.
- Planning, route and itinerary capture, GPS tracking, expenses, journal/media, vehicles.
- Portable backup, restore, and user-initiated exports.
- Android and iOS clients, subject to native capability and permission review.
- No login or network service requirement for core journeys.

## Explicitly deferred

- Community, social feed, multi-user collaboration, and public hosted links.
- Automatic cloud backup or Google Drive API integration.
- Mandatory hosted routing, tiles, geocoding, analytics, or account services.
- Laptop Wi-Fi backup server (possible future optional enhancement).
- Automatic import of the full camera/gallery library.
- Fully specified alternative-route, routing-provider, or map-region download behavior until provider, licensing, storage, and offline constraints are reviewed.

## First implementation candidate

Journey Management proposes a minimal create-and-list journey slice with local persistence. Editing, deletion, duplication, complete lifecycle transitions, routes, GPS, and media are outside that first slice unless its approved scope is amended.
