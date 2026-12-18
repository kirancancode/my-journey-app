import test from 'node:test';
import assert from 'node:assert/strict';
import { actualMetricStops, summarizeDayTransit, summarizeTrackDistance } from './itineraryMetrics.ts';

test('sums available transit legs without including time spent at places', () => {
  const stops = [
    { departedAt: '2027-01-01T10:00:00Z' },
    { arrivedAt: '2027-01-01T11:00:00Z', departedAt: '2027-01-01T13:00:00Z' },
    { arrivedAt: '2027-01-01T13:30:00Z' },
  ];
  assert.deepEqual(summarizeDayTransit(stops, [], 'day'), { seconds: 5400 });
  assert.deepEqual(summarizeDayTransit([{}, {}], [], 'day'), {});
});

test('aggregates GPS segments but does not connect separate sessions or pauses', () => {
  const point = (sequenceNumber, segmentNumber, longitude) => ({ sequenceNumber, segmentNumber, latitude: 0, longitude });
  const sessions = [{ points: [point(0, 0, 0), point(1, 0, 0.01), point(2, 1, 1)] }, { points: [point(0, 0, 5)] }];
  const km = summarizeTrackDistance(sessions);
  assert.ok(km > 1 && km < 1.2);
  assert.equal(summarizeTrackDistance([{ points: [point(0, 0, 0), point(1, 1, 1)] }]), undefined);
});

test('attributes a cross-day leg to its departure day and includes both days GPS sessions', () => {
  const first = { journeyDayId: 'day-1', departedAt: '2027-01-01T23:00:00Z' };
  const next = { journeyDayId: 'day-2', arrivedAt: '2027-01-02T01:00:00Z' };
  const point = (recordedAt, longitude) => ({ recordedAt, latitude: 0, longitude });
  const sessions = [
    { journeyDayId: 'day-1', points: [point('2027-01-01T23:10:00Z', 0), point('2027-01-01T23:20:00Z', 0.01)] },
    { journeyDayId: 'day-2', points: [point('2027-01-02T00:10:00Z', 1), point('2027-01-02T00:20:00Z', 1.01)] },
    { journeyDayId: 'other-day', points: [point('2027-01-03T00:10:00Z', 0), point('2027-01-03T00:20:00Z', 20)] },
  ];
  const summary = summarizeDayTransit([first], sessions, 'day-1', next);
  assert.equal(summary.seconds, 7200);
  assert.ok(summary.kilometers > 2.2 && summary.kilometers < 2.3);
  assert.deepEqual(summarizeDayTransit([], sessions, 'empty-day', next), {});
  assert.deepEqual(summarizeDayTransit([next], sessions, 'day-2'), {});
});

test('includes journey Started and Reached endpoints in actual day transit intervals', () => {
  const start = { journeyDayId: 'day-1', departedAt: '2027-01-01T08:00:00Z' };
  const stop = { journeyDayId: 'day-1', arrivedAt: '2027-01-01T09:00:00Z', departedAt: '2027-01-01T10:00:00Z' };
  const end = { journeyDayId: 'day-1', arrivedAt: '2027-01-01T12:00:00Z' };
  assert.deepEqual(summarizeDayTransit([stop], [], 'day-1', end, start), { seconds: 10800 });
  assert.deepEqual(summarizeDayTransit([], [], 'day-1', stop, start), { seconds: 3600 });
});

test('skips pending planned places when finding the final actual Reached leg', () => {
  const start = { id: 'start', journeyDayId: 'day-1', status: 'arrived', departedAt: '2027-01-01T08:00:00Z' };
  const departed = { id: 'visited', journeyDayId: 'day-1', status: 'arrived', departedAt: '2027-01-01T10:00:00Z' };
  const pending = { id: 'not-visited', journeyDayId: 'day-1', status: 'pending' };
  const reached = { id: 'endpoint', journeyDayId: 'day-2', status: 'arrived', arrivedAt: '2027-01-01T12:00:00Z' };
  const actualStops = actualMetricStops([start, departed, pending, reached]);
  assert.deepEqual(actualStops.map((stop) => stop.id), ['start', 'visited', 'endpoint']);
  assert.deepEqual(summarizeDayTransit([actualStops[1]], [], 'day-1', actualStops[2], actualStops[0]), { seconds: 7200 });
  assert.deepEqual(actualMetricStops([start, pending, reached]).map((stop) => stop.id), ['start', 'endpoint']);
  assert.deepEqual(summarizeDayTransit([start], [], 'day-1', reached), { seconds: 14400 });
});
