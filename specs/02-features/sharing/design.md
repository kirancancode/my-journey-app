# Sharing and exports — technical design

**Status:** Journey ZIP package and text PDF summary implemented; Android provider behavior not yet tested.

The screen gathers journey-owned rows through local repositories. A journey ZIP contains `journey.json`, planned-route GPX/GeoJSON files, pause-segment-aware GPS-track GPX/GeoJSON files, and only user-selected available managed highlights. Each recorded segment is a separate GPX track segment and a separate GeoJSON feature, so exports never imply travel across a pause/recovery gap. A manifest records payload paths, sizes, and SHA-256 digests; ZIP STORE CRC is also present. No server is involved. The user chooses a destination folder via Expo FileSystem.

The PDF writer creates paginated A4 text using built-in Helvetica/WinAnsi, with escaped PDF strings and byte-correct xref offsets. Characters outside WinAnsi are substituted with `?`; the screen discloses this while the ZIP/JSON retains exact text. Interactive maps, media gallery pages inside PDF, and OS share-sheet handoff remain future work.
