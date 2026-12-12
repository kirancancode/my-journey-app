import test from 'node:test';
import assert from 'node:assert/strict';
import { validateItineraryItem, validateJourneyDay } from './itinerary.ts';

test('validates and normalizes journey day details', () => {
  const result = validateJourneyDay({
    dayNumber: '2',
    travelDate: '2028-02-29',
    startDestination: '  Jaipur ',
    endDestination: 'Udaipur',
    plannedKilometers: '250.5',
    actualKilometers: '',
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, {
    dayNumber: 2,
    travelDate: '2028-02-29',
    startDestination: 'Jaipur',
    endDestination: 'Udaipur',
    plannedKilometers: 250.5,
  });
});

test('rejects invalid day number/date, excessive destination, and negative distances', () => {
  const result = validateJourneyDay({
    dayNumber: '1.5',
    travelDate: '2027-02-29',
    startDestination: 'A'.repeat(161),
    plannedKilometers: '-1',
    actualKilometers: 'Infinity',
  });

  assert.equal(result.value, undefined);
  assert.ok(result.errors.dayNumber);
  assert.ok(result.errors.travelDate);
  assert.ok(result.errors.startDestination);
  assert.ok(result.errors.plannedKilometers);
  assert.ok(result.errors.actualKilometers);
});

test('validates itinerary item type, title, and optional local time range', () => {
  const result = validateItineraryItem({
    kind: 'sightseeing',
    title: '  Museum visit ',
    details: '  Buy tickets  ',
    placeName: 'Old town',
    plannedStartTime: '09:30',
    plannedEndTime: '11:00',
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, {
    kind: 'sightseeing',
    title: 'Museum visit',
    details: 'Buy tickets',
    placeName: 'Old town',
    plannedStartTime: '09:30',
    plannedEndTime: '11:00',
  });
});

test('rejects invalid item kind, blank title, invalid times, and overnight ranges', () => {
  const result = validateItineraryItem({
    kind: 'flight',
    title: '  ',
    plannedStartTime: '24:30',
    plannedEndTime: '09:00',
  });

  assert.equal(result.value, undefined);
  assert.ok(result.errors.kind);
  assert.ok(result.errors.title);
  assert.ok(result.errors.plannedStartTime);
  assert.ok(result.errors.plannedEndTime);
});
