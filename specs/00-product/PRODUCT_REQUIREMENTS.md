# Product requirements

**Status:** Initial proposal. Requirement IDs are stable traceability keys; changes should be recorded, not silently redefined.

| ID | Requirement | Priority | Initial verification |
|---|---|---:|---|
| BR-001 | Essential journey data operations shall work offline, with local mobile storage as the source of truth. | Must | Offline acceptance tests |
| BR-002 | A user shall plan and manage journeys, including modes, dates, places, stops, vehicles, and lifecycle. | Must | Journey feature criteria |
| BR-003 | A user shall plan routes and use supported offline map regions. | Should | Route/map tests by platform |
| BR-004 | A user shall record GPS tracks and recover active tracking after app restart. | Must | Device tracking and recovery tests |
| BR-005 | A user shall organize multi-day itineraries and day-specific activities, journal entries, media, and expenses. | Must | Itinerary/journal/expense tests |
| BR-006 | A user shall manage expenses and compare actual spending with budgets. | Must | Expense totals and report tests |
| BR-007 | A user shall manage vehicles, odometer records, fuel use, and maintenance history. | Should | Vehicle scenarios |
| BR-008 | A user shall keep original gallery media in place and explicitly choose app-managed highlights. | Must | Media permission and backup tests |
| BR-009 | A user shall create portable, integrity-verifiable backups and restore without silent overwrites. | Must | Archive, integrity, conflict, migration tests |
| BR-010 | A user shall export a journey, itinerary, route, summary, or selected highlights without mandatory hosted sharing. | Should | Export format tests |
| BR-011 | No account, cloud backend, paid hosting, or subscription shall be required for core use. | Must | Architecture and offline review |
| BR-012 | Data formats and migrations shall support long-term preservation and future schema evolution. | Must | Migration and compatibility tests |
| BR-013 | The initial product shall support Android and iOS, subject to platform capability validation. | Must | Platform acceptance matrix |

## Cross-cutting quality requirements

- **NFR-001 Offline:** Journey, itinerary, expense, and journal operations shall not depend on network availability.
- **NFR-002 Integrity:** Related writes shall be atomic; migrations and restore shall detect invalid or conflicting data before applying changes.
- **NFR-003 Portability:** Backup content shall not depend on an app-private cloud service and shall have a documented versioned format.
- **NFR-004 Privacy:** Location and media data shall remain local unless the user explicitly exports or shares it.
- **NFR-005 Resilience:** Missing media references, permission revocation, interrupted tracking, and interrupted restore shall fail safely and explain recovery options.
- **NFR-006 Maintainability:** Domain rules shall be testable without rendering UI or invoking native services.
- **NFR-007 Performance:** Numeric thresholds are TBD in `specs/04-quality/PERFORMANCE_REQUIREMENTS.md` and must be agreed before performance sign-off.

## Traceability

The mapping from product requirements to proposed features and first-slice criteria is in [TRACEABILITY.md](../TRACEABILITY.md). Product requirements without a first-slice criterion are intentionally deferred to their feature specifications.
