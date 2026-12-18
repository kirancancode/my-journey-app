import test from 'node:test';
import assert from 'node:assert/strict';
import { journeyDaysForDisplay, mergeTimelineEntries, nextJourneyDayDefaults, placeLegMetrics, stopNextActionAnchor, summarizePlannedLegs, validateItineraryItem, validateJourneyDay, validatePlacePlanning } from './itinerary.ts';
import { formatItineraryEventTime } from './dates.ts';

test('shows local arrival date only when different from the itinerary day', () => {
  const arrival = new Date(2026, 11, 16, 7, 0).toISOString();
  assert.equal(formatItineraryEventTime(arrival, '2026-12-16'), '07:00 am');
  assert.equal(formatItineraryEventTime(arrival, '2026-12-15'), '16-12-2026, 07:00 am');
  assert.equal(formatItineraryEventTime(new Date(2026, 11, 16, 12, 5).toISOString(), '2026-12-16'), '12:05 pm');
});

test('validates paired place coordinates and nonnegative outgoing leg values', () => {
  assert.deepEqual(validatePlacePlanning({ latitude: '0', longitude: '-180', kilometers: '12.5', minutes: '90' }).value, { plannedLatitude: 0, plannedLongitude: -180, plannedLegKm: 12.5, plannedLegMinutes: 90 });
  assert.ok(validatePlacePlanning({ latitude: '1', longitude: '', kilometers: '', minutes: '' }).error);
  assert.ok(validatePlacePlanning({ latitude: '91', longitude: '0', kilometers: '', minutes: '' }).error);
  assert.ok(validatePlacePlanning({ latitude: '', longitude: '', kilometers: '-1', minutes: '' }).error);
});

test('aggregates recorded planned leg values independently', () => {
  assert.deepEqual(summarizePlannedLegs([{ plannedLegKm: 10 }, { plannedLegMinutes: 45 }, { plannedLegKm: 2, plannedLegMinutes: 15 }]), { kilometers: 12, minutes: 60 });
  assert.deepEqual(summarizePlannedLegs([{ plannedLegMinutes: 0 }]), { minutes: 0 });
  assert.deepEqual(summarizePlannedLegs([]), {});
});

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
    stops: [],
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

  test('assigns the next day number and date and rebases displayed dates from the journey start', () => {
    const days = [
      { id: 'day-1', journeyId: 'jrn-1', dayNumber: 1, travelDate: '2028-02-28', createdAt: '', updatedAt: '' },
      { id: 'day-2', journeyId: 'jrn-1', dayNumber: 2, travelDate: '2028-02-29', createdAt: '', updatedAt: '' },
    ];

    assert.deepEqual(nextJourneyDayDefaults(days, '2028-03-01', '2028-04-01'), {
      dayNumber: 3,
      travelDate: '2028-03-03',
    });
    assert.deepEqual(journeyDaysForDisplay(days, '2028-03-01').map((day) => day.travelDate), [
      '2028-03-01',
      '2028-03-02',
    ]);
    assert.deepEqual(journeyDaysForDisplay(days, '2028-03-01').map((day) => day.id), ['day-1', 'day-2']);
    assert.deepEqual(days.map((day) => day.travelDate), ['2028-02-28', '2028-02-29']);
  });

  test('derives the schedule start from the earliest numbered day when no start date is configured', () => {
    const days = [{ id: 'day-2', journeyId: 'jrn-1', dayNumber: 2, travelDate: '2028-02-29', createdAt: '', updatedAt: '' }];
    assert.deepEqual(nextJourneyDayDefaults(days, undefined, '2028-04-01'), {
      dayNumber: 3,
      travelDate: '2028-03-01',
    });

    test('interleaves timed activities with ordered places and keeps order when times are missing', () => {
      const ordered = mergeTimelineEntries(
        [{ kind: 'place', position: 0, timeMinutes: 9 * 60 }, { kind: 'place', position: 1 }],
        [{ kind: 'activity', position: 0, timeMinutes: 10 * 60 }],
      );
      assert.deepEqual(ordered.map((entry) => entry.kind), ['place', 'activity', 'place']);

      const untimed = mergeTimelineEntries(
        [{ kind: 'place', position: 0 }, { kind: 'place', position: 1 }],
        [{ kind: 'activity', position: 0 }, { kind: 'activity', position: 1 }],
      );
      assert.deepEqual(untimed.map((entry) => `${entry.kind}:${entry.position}`), [
        'place:0', 'activity:0', 'place:1', 'activity:1',
      ]);
    });

    test('shows the add-next anchor after departure and queued detours', () => {
      const stop = (id, status, isDetour = false, departedAt) => ({ id, journeyDayId: 'day-1', position: 0, placeName: id, status, isDetour, departedAt, createdAt: '', updatedAt: '' });
      assert.equal(stopNextActionAnchor([stop('planned', 'pending')]), undefined);
      assert.equal(stopNextActionAnchor([stop('current', 'arrived'), stop('planned', 'pending')]), undefined);
      assert.equal(stopNextActionAnchor([stop('current', 'arrived', false, 'now'), stop('detour-1', 'pending', true), stop('detour-2', 'pending', true), stop('planned', 'pending')])?.id, 'detour-2');
      assert.equal(stopNextActionAnchor([stop('current', 'completed', false, 'now'), stop('planned', 'pending')])?.id, 'current');
    });

    test('computes GPS distance and departure-to-arrival duration only from available data', () => {
      const previous = { departedAt: '2028-04-02T10:00:00.000Z' };
      const next = { arrivedAt: '2028-04-02T10:10:00.000Z' };
      const trackPoint = (id, recordedAt, longitude, segmentNumber = 0) => ({
        id, sessionId: 'session-1', sequenceNumber: Number(id), segmentNumber, recordedAt,
        latitude: 0, longitude,
      });
      const session = {
        id: 'session-1', journeyId: 'journey-1', journeyDayId: 'day-1', state: 'stopped',
        startedAt: previous.departedAt, endedAt: next.arrivedAt, pausedDurationSeconds: 0,
        points: [
          trackPoint('1', '2028-04-02T10:01:00.000Z', 0),
          trackPoint('2', '2028-04-02T10:09:00.000Z', 0.01),
        ],
      };
      const metrics = placeLegMetrics(previous, next, [session], 'day-1');
      assert.equal(metrics.seconds, 600);
      assert.ok(metrics.kilometers > 1 && metrics.kilometers < 1.2);

      const timeOnly = placeLegMetrics(previous, next, [{ ...session, points: [session.points[0]] }], 'day-1');
      assert.deepEqual(timeOnly, { seconds: 600 });
      assert.equal(placeLegMetrics({}, next, [session], 'day-1'), undefined);
      assert.equal(placeLegMetrics(previous, next, [{ ...session, journeyDayId: 'other-day' }], 'day-1')?.kilometers, undefined);
    });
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
