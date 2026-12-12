# Dashboard — requirements

**Status:** Approved under whole-app authorization; stopped-session duration aggregate implemented. Runtime acceptance awaits GPS tracking and phone testing.

## Objective and stories

Provide a local overview of saved journeys, distance, spending, upcoming plans, recent activity, and vehicle use.

- US-DASH-001: See total journeys and recorded travel distance at a glance.
- US-DASH-002: Review spending grouped by currency and recent expenses.
- US-DASH-003: Open upcoming and recent journeys quickly.
- US-DASH-004: Review vehicle usage and see total tracked duration after GPS is available.

## Functional requirements

- FR-DASH-001: Show journey count and count by lifecycle.
- FR-DASH-002: Show total actual kilometers from journey-day actual distances; do not substitute planned distance.
- FR-DASH-003: Show total expenses grouped by currency, never cross-currency summed.
- FR-DASH-004: Show upcoming Draft/Planned journeys with a future planned start date, ordered by date.
- FR-DASH-005: Show five most recently created journeys.
- FR-DASH-006: Show per-vehicle recorded journey kilometers, including archived journeys.
- FR-DASH-007: Show tracked duration from completed GPS sessions when available; omit the metric until the tracking data source exists.
- FR-DASH-008: Refresh when the dashboard opens and when the user explicitly retries a failed read.
- FR-DASH-009: Work offline using only local SQLite data.

## Non-functional requirements

- NFR-DASH-001: Dashboard values are derived from canonical journey/day/expense/vehicle records and are not separately persisted.
- NFR-DASH-002: Missing source values are omitted or labeled unavailable, never presented as measured zero.
- NFR-DASH-003: A failed query displays an error and retry action; it is distinct from an empty dashboard.

## Out of scope

Cloud analytics, charts requiring remote services, route maps, and estimated duration before GPS tracking.
