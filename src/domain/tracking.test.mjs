import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptTrackPoint, calculateTrackDistance, elapsedTrackingSeconds, transitionTracking } from './tracking.ts';

test('tracking follows pause, resume, recovery, and stop transitions', () => {
  assert.equal(transitionTracking('recording', 'pause'), 'paused');
  assert.equal(transitionTracking('paused', 'resume'), 'recording');
  assert.equal(transitionTracking('recording', 'recover'), 'recovery_needed');
  assert.equal(transitionTracking('recovery_needed', 'stop'), 'stopped');
  assert.equal(transitionTracking('stopped', 'resume'), undefined);
});

test('rejects inaccurate, out-of-range, duplicate-order and invalid track points', () => {
  const prior = { id: 'p1', sessionId: 's1', sequenceNumber: 1, recordedAt: '2027-01-01T00:00:00Z', latitude: 12, longitude: 77 };
  assert.equal(acceptTrackPoint({ ...prior, id: 'p2', sequenceNumber: 2, recordedAt: '2027-01-01T00:00:01Z', latitude: 12.1 }, prior), true);
  assert.equal(acceptTrackPoint({ ...prior, latitude: 91 }, prior), false);
  assert.equal(acceptTrackPoint({ ...prior, accuracyMeters: 101 }, prior), false);
  assert.equal(acceptTrackPoint({ ...prior, sequenceNumber: 1, recordedAt: '2027-01-01T00:00:01Z' }, prior), false);
});

test('calculates geodesic route distance and excludes paused time from duration', () => {
  const points = [
    { id: 'p1', sessionId: 's1', sequenceNumber: 1, recordedAt: '2027-01-01T00:00:00Z', latitude: 0, longitude: 0 },
    { id: 'p2', sessionId: 's1', sequenceNumber: 2, recordedAt: '2027-01-01T00:00:01Z', latitude: 0, longitude: 1 },
  ];
  assert.ok(calculateTrackDistance(points) > 111_000 && calculateTrackDistance(points) < 112_000);
  assert.equal(elapsedTrackingSeconds({ startedAt: '2027-01-01T00:00:00Z', endedAt: '2027-01-01T01:00:00Z', pausedDurationSeconds: 600 }, '2027-01-01T01:00:00Z'), 3000);
});

test('does not infer distance across pause or recovery segment boundaries', () => {
  const points = [
    { id: 'p1', sessionId: 's1', sequenceNumber: 1, segmentNumber: 0, recordedAt: '2027-01-01T00:00:00Z', latitude: 0, longitude: 0 },
    { id: 'p2', sessionId: 's1', sequenceNumber: 2, segmentNumber: 0, recordedAt: '2027-01-01T00:00:10Z', latitude: 0, longitude: 1 },
    { id: 'p3', sessionId: 's1', sequenceNumber: 3, segmentNumber: 1, recordedAt: '2027-01-01T01:00:00Z', latitude: 40, longitude: 40 },
    { id: 'p4', sessionId: 's1', sequenceNumber: 4, segmentNumber: 1, recordedAt: '2027-01-01T01:00:10Z', latitude: 40, longitude: 41 },
  ];
  assert.equal(acceptTrackPoint(points[2], points[1]), true);
  assert.ok(calculateTrackDistance(points) > 190_000 && calculateTrackDistance(points) < 200_000);
});
