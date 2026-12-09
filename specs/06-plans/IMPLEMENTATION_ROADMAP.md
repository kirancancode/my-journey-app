# Implementation roadmap

**Status:** Proposed sequence, subject to approval and discovery

1. **SDD foundation (current):** product scope, architecture proposals, traceability, quality baseline, and first feature specification. No app code.
2. **Journey Management first slice:** local create/list of a minimally valid Draft journey, after explicit approval; select mobile/SQLite tooling in its technical plan.
3. **Journey record completion:** edit, lifecycle, dates/places, stops, deletion/duplication, and migration contract.
4. **Itinerary, journal, and expense records:** establish day-linked data and totals.
5. **Vehicles and dashboard:** derived statistics from validated local records.
6. **Backup/restore foundation:** agree archive format and data migration policy early enough to protect data before broad user data accumulation; verify round trip before release.
7. **GPS tracking:** perform Android/iOS background capability spikes, then specify recovery, battery, and track retention behavior.
8. **Route planning and offline maps:** decide tile/routing/geocoding sources, licensing/attribution, download/storage, and offline limitations.
9. **Media highlights and sharing:** implement permission-aware references and selected managed copies; add portable journey exports and reports.
10. **Hardening:** performance targets, security review, migration compatibility, device matrix, accessibility, and release quality gates.

Ordering is not a commitment to defer backup safety until late: define and validate the backup contract before users depend on accumulated data. Platform-risk spikes may change sequence, with documented ADR/spec updates and approval for significant changes.
