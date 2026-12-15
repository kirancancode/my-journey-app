# Expenses — technical design

**Status:** Expense core implemented

## Persistence and contracts

Schema v5 adds `expenses` and `journey_budgets`. `expenses` has a stable ID, journey ID, optional day and stop IDs, category, integer minor-unit amount, uppercase currency, date, optional time, note and media asset ID, timestamps. A composite foreign key checks `(journey_day_id, journey_id)` against the owning day. A `BEFORE DELETE` day trigger clears only expense day links; journey deletion cascades expenses. Budgets are unique per `(journey_id, currency_code)`. Migration 17 adds nullable `spent_time`, preserving `spent_on` for daily grouping.

The journey-level Expenses screen is a read-only report. Add/edit/delete occurs from the associated place details in Itinerary.

The application layer validates category, calendar date, positive amount, currency and amount exponent; repositories map between UI major-unit strings and integer minor units. Summaries use grouped SQL by currency/category/date. Dashboard and vehicle statistics query only compatible values.

## Interaction

Add an Expenses entry from a journey. The screen shows currency-grouped journey totals, budget rows and category breakdown. A date/day filter reveals daily totals. Add/edit uses an entry form and explicit delete confirmation. Archived journeys hide mutation controls. Budget edits are explicit and scoped to one currency.

Receipt selection is left to the media picker integration. The expense contract stores a nullable media asset ID so receipts can be added without rewriting the expense schema later.

## Failure, security, and offline behavior

All reads/writes are local. Validation errors are shown in the open form; failed writes preserve input. A database uniqueness/foreign-key error is surfaced without replacing data. No payment credentials or external services are handled. Deletion of an expense never deletes media; media association cleanup belongs to the media repository.
