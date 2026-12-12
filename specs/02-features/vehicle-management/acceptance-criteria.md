# Vehicle management — acceptance criteria

**Status:** Implemented; automation and Android export pass. Manual phone validation remains NOT TESTED.

- **AC-VEH-001:** Given the user is offline, when a valid vehicle is created and the app reloads, then it remains listed locally.
- **AC-VEH-002:** Given a journey and vehicle exist, when the user associates/unlinks them, then only the journey association changes.
- **AC-VEH-003:** Given valid odometer, fuel, or maintenance details, when saved, then the record appears in the correct vehicle history in date order.
- **AC-VEH-004:** Given invalid negative/decreasing distance, invalid fuel volume, amount, currency, or date, when saved, then no row is written and the error is explained.
- **AC-VEH-005:** Given fewer than two increasing fuel odometer observations, when the vehicle is viewed, then fuel efficiency is omitted; with valid consecutive entries, km/L is derived from distance and fuel volume.
- **AC-VEH-006:** Given a vehicle has journey or event history, when the user attempts removal, then destructive deletion is unavailable; archive preserves all linked data.
- **AC-VEH-007:** Given a vehicle is archived, when a journey is opened, then the journey remains accessible and its historical association is identifiable.
- **AC-VEH-008:** Given a populated v3 database, when migration to v4 runs, then all existing journey and itinerary records remain unchanged and `vehicle_id` is null.
