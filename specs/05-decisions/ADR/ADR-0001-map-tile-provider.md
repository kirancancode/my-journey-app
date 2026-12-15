# ADR-0001: Use OpenFreeMap as the optional MapLibre basemap

**Status:** Accepted under the user's authorization to implement all approved product specifications.
**Date:** 2026-12-12

## Context

Route planning and the photo map need an OSM-compatible style that does not require a paid token or hosted MyJourney backend. Offline map areas must be user-requested and remain on the device. Map tile requests disclose the approximate viewport to the tile provider, while route and journal records remain local.

## Decision

Use the OpenFreeMap Liberty style with MapLibre React Native. Display the style attribution and visible OpenStreetMap/OpenFreeMap credit. Send a MyJourney User-Agent. Let users download only the current visible region as a MapLibre native offline pack; cap the estimated area at 700 tiles over zoom 7–12, target a 45 MB app ceiling, show measured progress/size, and allow pause/delete. Keep route and media records usable without fetching map tiles. Offline map packs are not part of SQLite backup or journey exports.

## Consequences

- No API token, MyJourney server, or mandatory paid subscription is needed for the current map integration.
- OpenFreeMap's public instance is best effort and has no availability SLA; a user may self-host compatible tiles later.
- Its published per-download limits include 3,000 tiles and 50 MB. The app caps estimated tiles well below this and pauses when reported size reaches 45 MB. The installed MapLibre offline API does not expose a request-concurrency setting, so provider-side concurrent-request compliance still needs confirmation before broad release.
- A tile request reveals the area currently viewed/downloaded to the provider. No journey title, GPS track, or media metadata is sent.
- Road routing and geocoding remain separate optional integrations and are not inferred from straight waypoint lines.

## Sources

- [OpenFreeMap terms](https://openfreemap.org/tos/)
- [OpenFreeMap quick start](https://openfreemap.org/quick_start/)
- [MapLibre React Native Expo setup](https://maplibre.org/maplibre-react-native/docs/setup/expo/)
