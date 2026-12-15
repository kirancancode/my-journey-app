# Vehicle management — technical design

**Status:** Implemented

## Persistence

Schema v4 adds `vehicles`, `odometer_records`, `fuel_records`, and `maintenance_records`. `journeys.vehicle_id` references `vehicles` with `ON DELETE SET NULL`; v1 does not expose hard-delete, only archive. Event tables reference a vehicle with cascade only after explicit vehicle deletion is later specified; v1 retains history by prohibiting deletion when events exist. Journey deletion sets optional event `journey_id` to null. Unique stable text IDs and ISO timestamps are used.

Migration 17 adds nullable `recorded_time` to odometer/fuel events and `serviced_time` to maintenance events. Existing date-only history remains valid; new event forms default to current local date/time.

Money uses integer minor units plus currency code. UI accepts decimal major units, validates against the currency exponent for the v1 supported set (all currencies default to 2 decimal places; zero- and three-decimal ISO exceptions are supported explicitly). Date-only values use YYYY-MM-DD; distances are kilometers; fuel volume is liters.

## Application contracts

`VehicleRepository` provides ordered vehicle/event reads, inserts/updates, atomic journey association, and archive/unarchive. Domain validators have no React Native or SQLite dependency. Service methods distinguish validation, not-found, read-only, conflict, and persistence errors.

## Screens and flow

Add a Vehicles section to primary navigation. List vehicles with mode and derived journey distance; open a vehicle detail view with separate odometer, fuel, and maintenance histories. Add/edit via modal forms. Vehicle selectors appear in journey create/edit forms. For non-motorized modes, omit fuel actions. Archive retains all associated journeys and history.

## Derived statistics

Vehicle travel distance sums actual journey-day kilometers for journeys linked to that vehicle. Fuel efficiency derives only over consecutive increasing odometer points and is presented as km/L. Missing or inconsistent points suppress the statistic rather than inventing values.

## Failure handling and privacy

No network or permissions are required. Database constraints backstop field validation. An unavailable vehicle association is shown as unavailable and does not block opening a journey. Never delete history as a side effect of unlinking a journey.
