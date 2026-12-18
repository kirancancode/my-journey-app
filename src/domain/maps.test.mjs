import test from 'node:test';
import assert from 'node:assert/strict';
import { googleMapsDirectionsUrl, parseSharedPlace, projectJourneyMap } from './maps.ts';

test('builds destination and ordered multi-stop directions without an API key', () => {
  const start = { latitude: 12.5, longitude: 77.5 };
  const middle = { latitude: -8, longitude: 0 };
  const end = { latitude: 13, longitude: 78 };
  assert.equal(googleMapsDirectionsUrl([start]), 'https://www.google.com/maps/dir/?api=1&destination=12.5%2C77.5');
  const url = new URL(googleMapsDirectionsUrl([start, middle, end]));
  assert.equal(url.searchParams.get('origin'), '12.5,77.5');
  assert.equal(url.searchParams.get('waypoints'), '-8,0');
  assert.equal(url.searchParams.get('destination'), '13,78');
});

test('rejects invalid and overlong directions instead of dropping destinations', () => {
  assert.throws(() => googleMapsDirectionsUrl([]));
  assert.throws(() => googleMapsDirectionsUrl([{ latitude: 91, longitude: 0 }]));
  assert.throws(() => googleMapsDirectionsUrl(Array(12).fill({ latitude: 0, longitude: 0 })));
});

test('projects planned places, arrivals and separate recorded track segments', () => {
  const stops = [{ placeName: 'A', plannedLatitude: 1, plannedLongitude: 2, arrivedLatitude: 1.1, arrivedLongitude: 2.1 }, { placeName: 'B', plannedLatitude: 3, plannedLongitude: 4 }];
  const sessions = [{ points: [{ sequenceNumber: 0, segmentNumber: 0, latitude: 1, longitude: 2 }, { sequenceNumber: 1, segmentNumber: 0, latitude: 2, longitude: 3 }, { sequenceNumber: 2, segmentNumber: 1, latitude: 3, longitude: 4 }] }];
  const fallback = [{ active: true, waypoints: [{ sequenceNumber: 0, latitude: 9, longitude: 9 }] }];
  const map = projectJourneyMap(stops, sessions, fallback);
  assert.equal(map.usingSavedRoute, false);
  assert.deepEqual(map.center, [2, 1]);
  assert.equal(map.arrivals.features.length, 1);
  assert.deepEqual(map.track.features.map((feature) => feature.geometry.type), ['LineString', 'Point']);
  const old = projectJourneyMap([], [], fallback);
  assert.equal(old.usingSavedRoute, true);
  assert.deepEqual(old.center, [9, 9]);
});

test('does not draw a planned line across a place with missing coordinates', () => {
  const map = projectJourneyMap([
    { plannedLatitude: 1, plannedLongitude: 2 },
    {},
    { plannedLatitude: 3, plannedLongitude: 4 },
    { plannedLatitude: 5, plannedLongitude: 6 },
  ], [], []);
  const lines = map.planned.features.filter((feature) => feature.geometry.type === 'LineString');
  assert.deepEqual(lines.map((line) => line.geometry.coordinates), [[[4, 3], [6, 5]]]);
});

test('projects recorded journey endpoints as arrival markers', () => {
  const map = projectJourneyMap([], [], [], {
    start: { latitude: -8.5, longitude: 0 },
    end: { latitude: 10, longitude: 20 },
  });
  assert.deepEqual(map.arrivals.features.map((feature) => feature.geometry.coordinates), [[0, -8.5], [20, 10]]);
});

test('parses supported shared place coordinates without opening untrusted links', () => {
  assert.deepEqual(parseSharedPlace('Park\nhttps://www.google.com/maps/place/Park/@12.5,77.5,15z'), { name: 'Park', latitude: 12.5, longitude: 77.5 });
  assert.deepEqual(parseSharedPlace('https://www.google.com/maps/place/Park/@12.5,77.5,15z/data=!3d13!4d78'), { name: 'Park', latitude: 13, longitude: 78 });
  assert.deepEqual(parseSharedPlace('https://maps.google.com/?q=-12.25,0'), { name: 'Shared place', latitude: -12.25, longitude: 0 });
  assert.deepEqual(parseSharedPlace('geo:0,180'), { name: 'Shared place', latitude: 0, longitude: 180 });
  assert.throws(() => parseSharedPlace('https://example.com/@12,77'));
  assert.throws(() => parseSharedPlace('https://maps.app.goo.gl/example'));
  assert.throws(() => parseSharedPlace('91,0'));
  assert.throws(() => parseSharedPlace('10,'.repeat(5000)));
});
