# Sharing and exports — test cases

**Status:** Package and PDF unit scenarios covered; Android file-provider acceptance pending.

| ID | Acceptance | Scenario | Expected result | Status |
|---|---|---|---|---|
| TC-SHR-001 | AC-SHR-001 | Create journey package | ZIP has manifest and journey JSON | Automated test |
| TC-SHR-002 | AC-SHR-002 | Export route and recorded track | Ordered GPX and GeoJSON files are included | Domain/package tests; phone parser validation pending |
| TC-SHR-003 | AC-SHR-003 | Select one highlight | Only the selected managed file is included | Archive tests cover selection policy; UI flow NOT TESTED |
| TC-SHR-004 | AC-SHR-004 | Generate summary longer than one page | Valid paginated PDF with xref and EOF | Automated PDF test |
| TC-SHR-005 | AC-SHR-005 | Cancel or choose export folder | Cancellation creates no report; save uses selected directory | Expo provider NOT TESTED on phone |
| TC-SHR-006 | AC-SHR-006 | Include Unicode content | ZIP preserves Unicode; PDF warns and substitutes unsupported glyphs | Automated PDF test |
