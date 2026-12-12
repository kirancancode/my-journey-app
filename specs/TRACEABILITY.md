# Requirement traceability

**Status:** Active matrix linking product requirements to feature specs, implementation and remaining verification. Implementation columns distinguish source-level work from device acceptance.

| Product requirement | Feature | Acceptance criteria | Implementation status |
|---|---|---|---|
| BR-001, NFR-001 | Journey, itinerary, expenses, vehicles, journal, routes, backup | AC-JRN-001; AC-ITI-001..008; AC-EXP-001..010; AC-VEH-001..008; AC-JNL-001..008; AC-RTE-001..008; AC-BKP-001..009 | Core local data workflows implemented. Physical offline acceptance NOT TESTED. |
| BR-002 | Journey management, itinerary, vehicles | AC-JRN-001..003; AC-JED-001..006; AC-JLC-001..007; AC-JDU-001..005; AC-JDL-001..006; AC-ITI-001..008; AC-VEH-001..008 | Journey create/edit/lifecycle/duplicate/delete, itinerary, and vehicle flows implemented; Android phone UI acceptance NOT TESTED. |
| BR-003 | Route planning and maps | AC-RTE-001..008 | Offline coordinate alternatives, waypoint editor/reordering, GPX/GeoJSON implemented. MapLibre rendering, offline regions, routing/geocoding and attribution pending. |
| BR-004 | GPS tracking | AC-GPS-001..010 | Schema/domain/repository persistence, segment-aware distance and exports, app-start recovery, dashboard duration, and separate itinerary day-distance review implemented. Native location task, permissions/UI, and phone validation pending. |
| BR-005 | Itinerary, journal, media, expenses | AC-ITI-001..008; AC-JNL-001..008; AC-MED-001..012; AC-EXP-001..010 | Itinerary, text journal, media selection/metadata/highlights, day reassignment, editable capture metadata, bounded JPEG EXIF extraction, and receipt associations implemented. Photo map pending; provider behavior NOT TESTED. |
| BR-006 | Expenses | AC-EXP-001..010 | Offline CRUD, budgets, reports and receipt associations implemented; Android phone acceptance NOT TESTED. |
| BR-007 | Vehicle management | AC-VEH-001..008 | Implemented; Android phone acceptance NOT TESTED. |
| BR-008, NFR-005 | Media management | AC-MED-001..009 | Explicit picker, original-file references, managed highlights, availability checks and backup selection implemented. Android permission revocation/provider checks NOT TESTED; photo map pending. |
| BR-009, NFR-002/003 | Backup and restore | AC-BKP-001..009 | Versioned ZIP, checksum verification, SQLite snapshot/staging, preview, media restore, recovery archive and explicit replacement implemented. Android document-provider round-trip NOT TESTED. |
| BR-010 | Sharing | Sharing AC-SHR-001..008; AC-RTE-006 | Journey package, selected highlights, itinerary/data, route/track GPX/GeoJSON and PDF summary implemented. OS share-sheet handoff/photo map PDF optional work and phone-side validation pending. |
| BR-011 | Cross-cutting offline/local ownership | Offline acceptance criteria across feature specs | No account or mandatory cloud dependency; physical offline acceptance NOT TESTED. |
| BR-012 | Database and backup portability | AC-BKP-001..009 plus migration scenarios | Migrations v1-v11 implemented; long-term cross-version archive fixtures pending. |
| BR-013 | Platform support | Platform acceptance matrix | Android bundle export succeeds; physical Android runtime tests NOT DONE. iOS validation intentionally skipped. |
| NFR-004 | Location/media privacy | AC-GPS-008; AC-MED-001/003; AC-BKP-002 | Local-first and explicit user selection implemented in app flows; actual OS permission/storage behavior NOT TESTED. |
| NFR-006 | Maintainability | Architecture and domain test criteria | Domain modules separated from UI/native services; 87 automated tests pass. |
| NFR-007 | Performance | Performance requirements | Numeric budgets and device measurements remain outstanding. |

## First-slice criterion links

- AC-JRN-001 covers BR-001, BR-002, and BR-011 for offline draft creation.
- AC-JRN-002 covers local persistence and journey listing.
- AC-JRN-003 covers invalid input rejection without persistence.

Automated unit tests, type checking, and Android bundle export do not prove physical-device permissions, native background GPS, document-provider behavior, or offline map coverage. Those remain NOT TESTED or pending as listed above.
