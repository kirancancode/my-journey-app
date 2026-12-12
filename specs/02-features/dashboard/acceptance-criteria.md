# Dashboard — acceptance criteria

**Status:** Core implemented and automated checks pass; phone acceptance remains NOT TESTED. GPS duration will appear after tracking integration.

- **AC-DASH-001:** Given journey records exist, when the dashboard opens offline, then total and lifecycle counts match SQLite.
- **AC-DASH-002:** Given actual day kilometers exist, when totals display, then the dashboard sums actual values only and omits unavailable distance.
- **AC-DASH-003:** Given expenses use multiple currencies, when totals display, then each currency is shown separately.
- **AC-DASH-004:** Given Draft/Planned journeys have future start dates, when upcoming journeys display, then they are date ordered and completed/past items are absent.
- **AC-DASH-005:** Given journey creation timestamps exist, when recent journeys display, then at most five appear newest first.
- **AC-DASH-006:** Given vehicles are associated with journeys, when vehicle statistics display, then actual kilometers include archived journeys and match linked journey-day totals.
- **AC-DASH-007:** Given no GPS session duration source exists, when the dashboard displays, then it does not report a false zero duration.
- **AC-DASH-008:** Given a dashboard read fails, when the user retries, then the dashboard retries and preserves existing data.
