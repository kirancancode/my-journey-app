# Dependency design

**Status:** Expo Location, Task Manager, and MapLibre installed and wired; Android development-build validation remains pending.

The app uses Expo SDK 58, React Native 0.88, TypeScript 6, `expo-sqlite`, and `expo-file-system` v58. Expo FileSystem provides explicit document/file picking, binary reads/writes, app-managed media storage, and document-provider destinations. Archive ZIP STORE and SHA-256 are implemented in local TypeScript.

Installed native packages are Expo Location `~58.0.24`, Expo Task Manager `~58.0.15`, and MapLibre React Native `11.5.2`. `expo-location` configures foreground/background permission strings, Android background location and foreground-service permissions, and iOS location background mode. `@maplibre/maplibre-react-native` is installed through its Expo config plugin. MapLibre is not available in Expo Go; a custom development build is required.

Maps currently use the optional OpenFreeMap Liberty style, with OSM/OpenFreeMap attribution and a MyJourney User-Agent. User-started offline packs cover a bounded visible area; the implementation limits the estimated region to 700 tiles and pauses at 45 MB based on reported progress, below the provider's published 3,000-tile and 50 MB limits. Provider availability is best effort. No map request is required for route data entry, saving, or export. Road routing/geocoding remains unconfigured. No cloud account, analytics, or paid map token is required. Text PDF and local document-provider export are implemented; OS share-sheet handoff remains optional future work.
