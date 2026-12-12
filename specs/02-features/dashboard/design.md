# Dashboard — technical design

**Status:** Approved; implementation in progress

## Data contract

`DashboardRepository` returns a read-only snapshot: journey/lifecycle counts, actual kilometer sum, expense totals grouped by ISO currency, upcoming summaries, five recent summaries, per-vehicle actual kilometers, and optional tracked duration. Tracked duration sums only stopped GPS sessions with an end time and subtracts saved paused seconds. The metric is omitted when no completed session exists. No snapshot table or aggregate cache is written.

## Query and UI behavior

Execute bounded aggregate queries and existing journey summary reads against SQLite. Dashboard opens from primary navigation and refreshes on entry. Each journey row links to journey detail/itinerary; expense totals navigate to expense screens. Failed reads display a retry action.

## Offline/privacy

All values derive from on-device records, with no analytics/network request. Cross-currency sums are prohibited. Planned and actual kilometers remain separate.
