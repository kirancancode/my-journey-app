# Route Planning — test cases

**Status:** Coordinate logic scenarios were implemented earlier; MapLibre and offline region behaviors are awaiting Android phone validation.

| ID | Acceptance | Scenario | Expected result | Status |
|---|---|---|---|---|
| TC-RTE-001 | AC-RTE-001 | Save two alternatives and reload by journey | Both alternatives and active flag are preserved | Application/repository tests passed earlier |
| TC-RTE-002 | AC-RTE-002 | Save origin, waypoint, destination with WGS84 coordinates | Persisted order and coordinates match input | Domain/repository tests passed earlier |
| TC-RTE-003 | AC-RTE-003 | Reorder an intermediate waypoint | Only sequence changes; labels and coordinates remain | Domain tests passed earlier |
| TC-RTE-004 | AC-RTE-004 | Save optional distance and duration then reload | Values round-trip; negative values are rejected | Domain/repository tests passed earlier |
| TC-RTE-005 | AC-RTE-005 | Activate a second alternative | Exactly one alternative is active after transaction | Repository tests passed earlier |
| TC-RTE-006 | AC-RTE-006 | Export a route with XML-sensitive labels | GPX and GeoJSON parse with identical coordinate order | Route serializer tests passed earlier |
| TC-RTE-007 | AC-RTE-007 | Save and reload a route with network disabled | Route data remains available | Source-level local persistence; phone offline validation pending |
| TC-RTE-008 | AC-RTE-008 | Save a route with no router estimate | UI does not infer road distance from straight waypoint geometry | Implemented; manual phone check pending |
| TC-RTE-009 | AC-RTE-009 | Select a waypoint and tap the map | Draft fields receive the tapped WGS84 coordinate; ordered line redraws | Manual Android phone validation pending |
| TC-RTE-010 | AC-RTE-010 | Download a small visible area, leave map, return, then delete it | Native offline pack persists and can be removed | Development build and Android phone validation pending |
| TC-RTE-011 | AC-RTE-011 | Open the map with network access | Attribution control works and provider is disclosed in the UI | Manual Android phone validation pending |
