# Delete journey — acceptance criteria

- AC-JDL-001 (FR-JDL-001/002): Confirming deletion from any lifecycle removes the journey and displays the irreversible data scope first; cancel preserves all data.
- AC-JDL-002 (FR-JDL-003/NFR-JDL-002): Successful deletion removes journey child data; vehicle service history remains with no journey link; database failure preserves all rows.
- AC-JDL-003 (FR-JDL-004/005): Original provider files remain untouched; only managed highlight copies are removed after successful database deletion.
- AC-JDL-004 (FR-JDL-006): Missing journey or database failure does not remove managed files and reports an error.
- AC-JDL-005 (FR-JDL-007): Deleted journey disappears from the refreshed list and any failed managed-file cleanup is reported.
- AC-JDL-006 (NFR-JDL-001): User can complete the deletion offline.
