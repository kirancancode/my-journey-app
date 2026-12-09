# Requirement traceability matrix

**Status:** Initial proposal. Acceptance IDs here identify the first proposed feature slice only; other feature criteria will be added with their specifications.

| Product requirement | Feature area | Proposed verification / acceptance |
|---|---|---|
| BR-001, BR-002, BR-011 | Journey Management | AC-JRN-001 offline save; AC-JRN-002 list persisted journeys; AC-JRN-003 validate required fields |
| BR-003 | Route Planning | Route planning and offline map region criteria TBD |
| BR-004 | GPS Tracking | Start/pause/resume/stop and restart recovery criteria TBD |
| BR-005 | Itinerary; Travel Journal | Day records, timeline, journal, and media criteria TBD |
| BR-006 | Expenses | Categories, totals, budget, reports criteria TBD |
| BR-007 | Vehicle Management | Vehicle and service history criteria TBD |
| BR-008 | Travel Journal; Backup and Restore | Gallery reference, highlight selection, no-delete, backup inclusion criteria TBD |
| BR-009, BR-012 | Backup and Restore | Version, integrity, migration, duplicate/conflict, and round-trip criteria TBD |
| BR-010 | Sharing | Individual exports and report criteria TBD |
| BR-013 | Cross-cutting | Platform acceptance matrix TBD |
| NFR-001–NFR-007 | Cross-cutting quality | Offline, integrity, portability, privacy, resilience, maintainability, and performance strategies |

## First-slice criterion links

- AC-JRN-001 covers BR-001, BR-002, BR-011 for offline creation of a valid draft journey.
- AC-JRN-002 covers persistence and local listing for the proposed first slice.
- AC-JRN-003 covers rejected invalid input without persistence.

The first slice does not claim full compliance with all requirements attached to Journey Management.
