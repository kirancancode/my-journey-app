# Route Planning — technical design

**Status:** Route domain/persistence, coordinate editor, waypoint ordering, and GPX/GeoJSON exports implemented. MapLibre UI, road routing, and offline map packages pending.

Schema v8 adds `planned_routes` and ordered `route_waypoints`. Each route belongs to a journey and may contain several alternatives; a partial unique index enforces only one active route per journey. Coordinates use decimal WGS84. Domain functions validate bounds, normalize labels, and produce GPX/GeoJSON from saved waypoint data. No route service is called implicitly. Manual route entries work offline. A future MapLibre adapter supplies tiles and a routing/geocoding adapter supplies road geometry and estimates; missing network/map coverage must not block editing.

Route deletion cascades only its waypoints. Journey deletion cascades its routes. IDs and route ordering are stable. Export escaping must preserve valid XML/JSON for arbitrary user labels.
