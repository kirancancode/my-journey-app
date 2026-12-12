# ADR-0001: Expo SDK 58 for the initial mobile runtime

- **Status:** Accepted for Journey Management implementation
- **Date:** 2026-12-10
- **Context:** The repository had no mobile project. The approved product prefers React Native/TypeScript and Expo where suitable. SQLite persistence is required, and Expo provides a first-party SQLite module.
- **Decision:** Use Expo SDK 58, React Native 0.88, React 19.3, TypeScript, and `expo-sqlite`. Keep domain/application code platform-independent and avoid navigation dependencies for the initial two-screen feature.
- **Evidence:** Expo lists SDK 58 as its latest stable release, with React Native 0.88, React 19.3, Android 7+, and iOS 16.4+ ([SDK reference](https://docs.expo.dev/versions/v58.0.0/)). Expo documents persistent SQLite across app restarts and parameterized `runAsync` queries ([SQLite docs](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)).
- **Consequences:** Expo SDK 58 raises the implementation minimum to Android 7 and iOS 16.4. Expo tooling requires Node 22.13+, 24.3+, or 26+; the environment now runs Node 26.15. Android and iOS bundles compile. The offline SDK compatibility check expects React Native 0.88.1 while the lockfile has 0.88.0; network restrictions prevent updating it here. Native SQLite/device behavior remains unverified.
- **Alternatives considered:** Expo SDK 54 packages were present in local cache, but that older baseline would be an avoidable version choice for a new application. Bare React Native would add native setup without a requirement at this stage.
