# Journey Management — implementation tasks

**Status:** Approved and in progress, 2026-12-10

- [x] JRN-T01 Resolve slice requirements: title normalization/limit and date semantics. Platform release matrix remains a release concern.
- [x] JRN-T02 Select Expo SDK 58, React Native 0.88, TypeScript, `expo-sqlite`, SQL migration, and Node built-in domain test tooling.
- [x] JRN-T03 Define domain types, repository interface, error contract, and schema version 1.
- [x] JRN-T04 Implement SQLite repository and atomic create/list use cases.
- [x] JRN-T05 Implement accessible list, empty state, and create form with retryable errors.
- [ ] JRN-T06 Validate AC-JRN-001 through AC-JRN-004 on device with Expo/SQLite and document platform evidence. Bundles/type checks pass; user will complete device/UI persistence validation manually. See test-cases.md.
- [x] JRN-T07 Synchronize design, test cases, task status, and changelog; record environment limitation.

Affected source files and selected dependencies are listed in the approved design.

## Journey list and details UI evolution

- [x] JRN-T08 Add repository projections for journey dates, day distance, tracked duration, and associated vehicle details without a schema change.
- [x] JRN-T09 Replace action-heavy rows with ordered lifecycle sections and compact tappable journey summaries.
- [x] JRN-T10 Add Journey Details hub for existing advanced journey operations.
- [x] JRN-T11 Route bottom/system back through Details to Journeys and remove duplicate top back controls.
- [x] JRN-T12 Synchronize requirements, design, acceptance criteria, navigation design, traceability, and changelog.
- [ ] JRN-T13 Validate the revised layout and journey navigation manually on the user's Android phone.
- [x] JRN-T14 Add a shared offline calendar and time selector with current local date/time defaults for planned starts.
- [x] JRN-T15 Persist selected journey start date/time using migration 18 and display time in journey summaries.
- [x] JRN-T16 Synchronize date-picker requirements, design, acceptance criteria, and manual test cases.
- [ ] JRN-T17 Validate calendar interactions and date persistence manually on the user's Android phone.
- [ ] JRN-T18 Validate current-time defaults, time selection, and persistence manually on the user's Android phone.
