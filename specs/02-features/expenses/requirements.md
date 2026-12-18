# Expenses — requirements

**Status:** Expense and camera receipt capture/linking implemented; physical camera acceptance remains NOT TESTED.

## Objective and stories

Keep a portable, offline record of journey spending, optionally linked to a travel day, and compare spending with user budgets.

- US-EXP-001: Add, edit, and delete an expense associated with a journey and optionally a journey day.
- US-EXP-002: Review totals by journey, day, category, and currency.
- US-EXP-003: Set a budget per journey and currency and compare it with matching-currency spending.
- US-EXP-004: Review cost per kilometer where a matching currency total and actual distance exist.
- US-EXP-005: Attach a receipt and preserve the original file through the media module.

## Functional requirements

- FR-EXP-001: Support Fuel, Food, Accommodation, Toll, Parking, Maintenance, Tickets, and Miscellaneous categories.
- FR-EXP-002: Create, edit, and explicitly delete an expense with amount, currency, category, date, notes, optional day, and optional receipt association.
- FR-EXP-003: An expense day must belong to the same journey; deleting a day clears the day association while preserving the expense.
- FR-EXP-004: Set and update a separate non-negative budget for each ISO 4217 currency used in the journey.
- FR-EXP-005: Show journey and daily totals grouped by currency, plus category breakdowns.
- FR-EXP-006: Show budget-versus-actual and cost per kilometer only for matching currencies; omit cost/km if actual distance is zero or unavailable.
- FR-EXP-007: Archived journeys expose expense history read-only.
- FR-EXP-008: Reject invalid amount/date/currency/category; retain the form and explain persistence/conflict failures.
- FR-EXP-009: Work offline and use bound parameters and transactional updates.
- FR-EXP-010: Receipt association must not grant the app ownership of an original gallery file; removing the association does not delete originals.
- FR-EXP-011: The journey-level Expenses screen shall be a read-only summary of spending across places; add/edit/delete shall be available from the associated place in Itinerary.
- FR-EXP-012: Expense entry shall offer a local calendar date and editable HH:MM time, defaulting to the current local date/time; both values shall persist offline.
- FR-EXP-013: Add or replace a receipt from a place's cost card by capturing an image with the device camera; do not open the gallery or file picker.
- FR-EXP-014: Editable journey expense summaries may capture or unlink a receipt; receipt previews are available even when no place is associated. Copy captured images from the camera cache into app-managed storage before linking them; complete backups include the managed copy.

## Data decisions

- Amount is accepted as a decimal major-unit string and stored as integer minor units. Currency is a three-letter uppercase ISO 4217 code with its standard 0/2/3 minor digit exponent. No conversion occurs.
- Amount must be positive. Budget may be zero. Date is an ISO calendar date. Notes are optional trimmed text up to 1000 Unicode code points.
- Expenses remain attached to their journey if their day is deleted; only the day link is cleared.
- Receipt capture is delegated to the device camera and media module; expense references a stable media asset ID, never an arbitrary path or gallery-wide scan.
- Archived journeys permit reading only.

## Non-functional requirements

- NFR-EXP-001: Expense and budget CRUD works offline.
- NFR-EXP-002: Monetary arithmetic uses integer minor units and never adds different currencies.
- NFR-EXP-003: A day association is enforced as belonging to the same journey at the database boundary.
- NFR-EXP-004: Failed writes do not partially modify records.

## Out of scope

Automatic exchange rates, tax calculations, recurring transactions, card/bank integrations, cloud sync, PDF export (sharing module), and receipt file selection before media integration.
