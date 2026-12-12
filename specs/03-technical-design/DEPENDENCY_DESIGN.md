# Dependency design

**Status:** Runtime dependencies selected for current slices; native GPS and map providers remain pending.

The app uses Expo SDK 58, React Native 0.88, TypeScript 6, `expo-sqlite`, and the SDK-bundled `expo-file-system` v58. Expo FileSystem provides explicit document/file picking, binary reads/writes, app-managed media storage, and platform document directory selection. Archive ZIP STORE and SHA-256 are implemented in local pure TypeScript to avoid extra compression/crypto services.

Expo Location and Task Manager are not installed because registry access failed in this environment (`EACCES`). The installed Expo SDK 58 compatibility manifest specifies `expo-location ~58.0.24` and `expo-task-manager ~58.0.15`; install them with `npx expo install expo-location expo-task-manager` when registry access is available. Background tracking also needs native permission configuration and an Android device check. MapLibre is not installed; offline regions, map rendering, road-routing/geocoding provider, and photo map remain open implementation work. Text PDF generation and local document-provider export are implemented; an OS share-sheet handoff is optional future work. No cloud, analytics, or account SDK is used.
