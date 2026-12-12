# Duplicate journey — acceptance criteria

- AC-JDU-001 (FR-JDU-001/002): Duplicating an existing journey creates a new row with a distinct ID, current creation time, and Draft lifecycle for any source lifecycle.
- AC-JDU-002 (FR-JDU-003): Mode, description and planned date are copied; the title has a ` (copy)` suffix and stays within 120 Unicode code points.
- AC-JDU-003 (FR-JDU-004/005): No child records or vehicle association are copied, and all source data remains unchanged.
- AC-JDU-004 (FR-JDU-006): Missing source or persistence failure reports failure without adding a list row or modifying the source.
- AC-JDU-005 (NFR-JDU-001): Duplication succeeds offline using local persistence.
