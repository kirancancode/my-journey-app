# Mobile architecture

**Status:** Proposed baseline

## Proposed stack

React Native with TypeScript, with Expo where suitable. Core domain and application modules should be plain TypeScript. Native modules or a development build may be needed for reliable background location, MapLibre, file access, and platform document providers.

## Application structure

Feature-oriented presentation modules call application use cases. Use cases depend on repository and device-service interfaces. SQLite, location, media, map, and document-provider adapters implement those interfaces. UI state is not the authoritative journey store.

## Platform requirements

Android and iOS permissions, background execution limits, media URI lifetime, document picker behavior, and location accuracy/battery tradeoffs must be separately verified. The UI must report degraded capabilities clearly and must not imply tracking is active when the platform has suspended it.

## Open implementation decisions

Expo managed versus prebuild/development build, navigation library, SQLite binding, state management, and supported OS versions remain unselected pending the first technical plan and platform spike.
