# Open questions, assumptions, and technical risks

**Status:** Initial review register, 2026-12-09

## Assumptions

- Initial release is single-user on one device; no account, synchronization, or hosted backend is needed for core use.
- Local SQLite and managed files are the local source of truth; user-directed portable archives are the recovery boundary.
- Android and iOS are targets, but exact OS versions and required native capabilities are not yet established.
- Expo SDK 58 is selected for the first mobile feature; background GPS and map requirements may still require native development builds.
- Only user-selected highlights are copied into managed media storage and included in complete backups.
- Feature specifications beyond Journey Management will be written and approved when prioritized; placeholder files do not authorize implementation.

## Product questions requiring decisions

| ID | Question | Affected areas |
|---|---|---|
| Q-001 | What are the supported OS versions, device baseline, accessibility target, and localization needs? | All mobile features |
| Q-002 | Are journey start/end values dates, local times, or instants, and how are timezone changes represented? | Journey, itinerary, GPS, reports |
| Q-003 | What are title/description length limits and normalization rules? | Journey Management |
| Q-004 | How are currencies handled, including multiple currencies, conversion rates, and rounding? | Expenses, dashboard, exports |
| Q-005 | What exactly counts as travel duration, moving duration, breaks, distance, and odometer delta? | GPS, dashboard, vehicle |
| Q-006 | Which map tile source, routing and geocoding provider, attribution/licensing terms, region download flow, and storage limits are acceptable? | Route Planning, offline maps |
| Q-007 | Which travel modes and lifecycle transitions are user-editable, and what are the deletion/archive semantics? | Journey Management |
| Q-008 | Which backup entities and metadata belong in Essential versus Complete backup? | Backup/Restore, Media |
| Q-009 | What are archive version compatibility, duplicate detection, merge/conflict choices, and encryption defaults/recovery expectations? | Backup/Restore |
| Q-010 | How long should older import/export schemas remain readable, and is forward compatibility required? | Backup/Restore |
| Q-011 | Which media providers and permission-persistence behavior must be supported, and may metadata be stripped on export? | Travel Journal, Sharing |
| Q-012 | Which PDF report content, page layout, and language requirements matter? | Sharing |
| Q-013 | What numeric startup, save, list, storage, export, and battery targets define acceptable performance? | Quality |
| Q-014 | Is optional laptop Wi-Fi transfer a future product requirement, and what threat model would apply? | Backup/Restore |

These questions should be answered when they affect an approved feature. The proposed first slice needs Q-001, Q-002, and Q-003 resolved or explicitly bounded before its technical implementation plan.

## Conflicts and requirement interactions

No direct contradiction is present in the initial product brief. Several requirements need scoped interpretation:

- Offline maps depend on previously downloaded data and provider licensing; an OSM-compatible source is not itself a tile or routing service commitment.
- Gallery references preserve originals but may expire or fail cross-platform portability; only explicitly managed highlights can be reliably packaged.
- Background tracking is constrained by mobile OS permissions, scheduling, battery optimization, and device restarts; continuous capture cannot be guaranteed under every setting.
- Portable SQLite/JSON archives and future migration support require a versioned contract; a raw database copy alone is insufficient for long-term interchange.
- Privacy and sharing require clear user control over location and media metadata included in exports.
- Future multi-user capability should not be mistaken for synchronization or conflict resolution in the initial single-device design.

## Technical risks and mitigations

| Risk | Impact | Proposed mitigation / evidence needed |
|---|---|---|
| OS background limits interrupt GPS | Missing route points or misleading duration | Android/iOS capability spikes, explicit permission/status UX, persisted session recovery, real-device tests |
| Map/routing data source changes terms or is unavailable offline | Maps/routes fail or become costly | Avoid mandatory hosted service; select provider only after licensing, attribution, storage, and offline review |
| Media URI permissions expire | Journal item appears lost | Track provenance/availability, explain missing references, allow explicit highlight copy, never delete original |
| Restore or migration damages local archive | Long-term data loss | Versioned manifest, checksum validation, preview, recoverable state, transactional apply, migration compatibility tests |
| Large track/media archives exceed device space or memory | Failed save/export/restore | Define size limits, streaming archive operations, storage preflight, representative large-data tests |
| Ambiguous time zones and currencies corrupt totals/timelines | Incorrect historical records | Resolve representation and arithmetic rules before relevant schemas/features are approved |
| Library/native-module churn raises upgrade cost | Build instability | Select minimal maintained dependencies, isolate behind adapters, record ADR and upgrade policy |
| Unclear privacy behavior exposes sensitive route data | User trust and privacy loss | Local-by-default policy, explicit export preview, minimize logs/permissions, review export metadata |

Risk mitigations are proposals; acceptance thresholds and technical choices belong in the applicable feature design and ADRs.
