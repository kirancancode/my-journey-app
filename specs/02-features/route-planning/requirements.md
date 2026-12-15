# Route Planning — requirements

**Status:** Approved under whole-application implementation authorization. Version 1.1.

## Scope and assumptions
- A journey may store multiple named route alternatives, each with ordered coordinate waypoints.
- Route plans are user-owned and stored offline. An active alternative is marked explicitly.
- Waypoint coordinates are WGS84 decimal degrees; optional place labels are user supplied.
- Road-following geometry, turn-by-turn routing, and geocoding require a replaceable routing/geocoding provider and remain separate integration work.

## Stories
- As a traveler, I can define a planned route and its origin, destination, and intermediate stops.
- As a traveler, I can reorder stops and preserve alternative plans.
- As a traveler, I can review and export route coordinates without a network connection.

## Functional requirements
- FR-RTE-001: Create, edit, and delete named route alternatives for a journey.
- FR-RTE-002: Store ordered origin, waypoint, and destination coordinates with optional labels.
- FR-RTE-003: Reorder waypoints while preserving their content.
- FR-RTE-004: Store optional planned distance and estimated duration.
- FR-RTE-005: Mark at most one route alternative active per journey.
- FR-RTE-006: Export stored route coordinates as GPX and GeoJSON.
- FR-RTE-007: Route data remains readable and editable offline.
- FR-RTE-008: If map/routing data is unavailable, preserve manual planning and clearly identify calculated road route details as unavailable.
- FR-RTE-009: Display ordered route coordinates on an interactive map and let the user place the selected waypoint by tapping the map.
- FR-RTE-010: Let the user download the visible map area for offline use, show download progress/status, and remove saved areas.
- FR-RTE-011: Display map-data attribution and disclose that map tiles are requested from the selected provider when online.

## NFR
- NFR-RTE-001: Coordinate validation and persistence do not require network access.
- NFR-RTE-002: Route edits are transactional and order is deterministic.
- NFR-RTE-003: Map provider and routing provider are replaceable adapters; attribution and licensing are displayed when supplied.
- NFR-RTE-004: Map region download is user-initiated, bounded to a small visible area, and remains optional; route data entry and editing continue offline without map data.

## Exclusions
Live navigation, turn-by-turn voice, automatic traffic-aware estimates, route synchronization, and route history on the map provider's servers.
