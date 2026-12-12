# Duplicate journey — technical design

**Status:** Approved for implementation.

The application use case reads the source through `JourneyRepository.getById`, returns not-found when absent, then invokes the existing atomic `create` operation with a generated ID and current timestamp. It reuses `validateJourneyDraft` for title length and field validity, uses the source planned date/mode/description, and forces Draft lifecycle. The repository create operation omits `vehicle_id`; child records use foreign keys to the original journey and are not copied.

The journey list presents a Duplicate action on each card. Confirmation precedes creation. Success refreshes the list and reports the new Draft; failure leaves the source and form data untouched and reports a retryable error.
