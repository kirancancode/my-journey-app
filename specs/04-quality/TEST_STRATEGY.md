# Test strategy

**Status:** Initial proposal

Tests trace to acceptance criteria. Domain policies and serializers should have deterministic unit tests; repositories and migrations need SQLite integration tests; use cases need transaction and failure tests; UI flows need targeted platform tests. Location, media permissions, document providers, background execution, and restore should include real-device checks where OS behavior is material.

Evidence must identify platform/device or environment, scenario, expected result, and observed result. A criterion is PASS only with evidence; otherwise report FAIL, BLOCKED, or NOT TESTED. Do not claim a feature complete with critical criteria untested. Specific test cases live with each feature.
