# Mobile architecture

**Status:** Baseline selected for the first feature; broader architecture remains proposed

## Proposed stack

React Native 0.88 with TypeScript on Expo SDK 58 is selected for the first feature (ADR-0001). Core domain and application modules remain plain TypeScript. Native modules or a development build may be needed for reliable background location, MapLibre, file access, and platform document providers.

## Application structure

Feature-oriented presentation modules call application use cases. Use cases depend on repository and device-service interfaces. SQLite, location, media, map, and document-provider adapters implement those interfaces. UI state is not the authoritative journey store.

## Platform requirements

Android and iOS permissions, background execution limits, media URI lifetime, document picker behavior, and location accuracy/battery tradeoffs must be separately verified. The UI must report degraded capabilities clearly and must not imply tracking is active when the platform has suspended it.

Expo SDK 58 documents Android 7+ and iOS 16.4+ as its supported OS baseline. The release device matrix and accessibility baseline are still open.

## Open implementation decisions

Expo managed versus prebuild/development build, navigation library, and broader state management remain unselected. SQLite is `expo-sqlite` for the first feature. Background location and map native build needs require platform spikes before those features are specified.
