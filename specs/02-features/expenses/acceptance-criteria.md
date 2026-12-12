# Expenses — acceptance criteria

**Status:** Expense core implemented; automated checks pass, physical-device acceptance is NOT TESTED. Receipt association AC-EXP-010 awaits media integration.

- **AC-EXP-001:** Given the device is offline, when a valid expense is saved, then it remains after reload under the selected journey/day.
- **AC-EXP-002:** Given expenses use multiple currencies, when totals are shown, then amounts remain separated by currency.
- **AC-EXP-003:** Given an expense day is deleted, when the itinerary reloads, then the expense remains attached to the journey with no day association.
- **AC-EXP-004:** Given budgets and expenses share a currency, when the summary is shown, then budget, actual, and remaining values use integer minor-unit arithmetic; other currencies are separate.
- **AC-EXP-005:** Given actual kilometers are zero or absent, when the summary is shown, then cost/km is omitted; otherwise it is computed per currency.
- **AC-EXP-006:** Given invalid amount/date/currency/category, when submitted, then no database write occurs and a field error is shown.
- **AC-EXP-007:** Given an Archived journey, when expenses open, then records are readable and mutation controls are absent.
- **AC-EXP-008:** Given an expense references a day from another journey, when written, then the database rejects it.
- **AC-EXP-009:** Given a populated v4 database, when v5 migration runs, then all journey, itinerary, and vehicle records remain unchanged.
- **AC-EXP-010:** Given receipt media is unavailable, when an expense is viewed, then the expense remains usable and receipt absence is handled gracefully.
