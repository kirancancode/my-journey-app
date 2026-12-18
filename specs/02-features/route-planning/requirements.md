# Route Planning — requirements

**Status:** Automatic journey map implemented; Android device validation pending.

## Scope and assumptions
- Planned coordinates belong to itinerary places and are stored offline in WGS84 decimal degrees.
- Existing route alternatives remain stored; the active route is a map fallback when no place coordinates are available.
- Planned lines connect stored points directly and do not represent road-following directions.

## Stories
- As a traveler, I can compare planned places, recorded arrivals and GPS tracks on a map.
- As a traveler, I can download a bounded map area for offline use.

## Functional requirements
- FR-RTE-001: Display planned place coordinates, recorded arrival coordinates, and recorded GPS track segments.
- FR-RTE-002: Use the existing active route as a fallback only when no planned place coordinates exist, without deleting saved route data.
- FR-RTE-003: Preserve track segment boundaries; do not present straight lines between planned points as road routes.
- FR-RTE-010: Let the user download the visible map area for offline use, show download progress/status, and remove saved areas.
- FR-RTE-011: Display map-data attribution and disclose that map tiles are requested from the selected provider when online.

## NFR
- NFR-RTE-001: Coordinate validation and persistence do not require network access.
- NFR-RTE-002: Place order and recorded track segment order are deterministic.
- NFR-RTE-003: Map provider and routing provider are replaceable adapters; attribution and licensing are displayed when supplied.
- NFR-RTE-004: Map region download is user-initiated, bounded to a small visible area, and remains optional; place planning continues offline without map data.

## Exclusions
Manual route-alternative editing, live navigation, turn-by-turn voice, automatic traffic-aware estimates, route synchronization, and route history on the map provider's servers.
