import test from 'node:test';
import assert from 'node:assert/strict';
import { reorderWaypoint, toGeoJson, toGeoJsonTrack, toGpx, toGpxTrack, validateRoute, validateWaypoints } from './route.ts';

const route = { id: 'r1', journeyId: 'j1', name: 'Coast & hills', active: true, createdAt: 'now', updatedAt: 'now', waypoints: [
  { id: 'o', routeId: 'r1', sequenceNumber: 0, kind: 'origin', latitude: 10, longitude: 20, createdAt: 'now' },
  { id: 'a', routeId: 'r1', sequenceNumber: 1, kind: 'waypoint', label: 'Stop <A>', latitude: 11, longitude: 21, createdAt: 'now' },
  { id: 'b', routeId: 'r1', sequenceNumber: 2, kind: 'waypoint', latitude: 12, longitude: 22, createdAt: 'now' },
  { id: 'd', routeId: 'r1', sequenceNumber: 3, kind: 'destination', latitude: 13, longitude: 23, createdAt: 'now' },
] };

test('validates route summaries and ordered coordinates', () => {
  assert.equal(validateRoute({ name: '  Tour  ', plannedDistanceMeters: 200, estimatedDurationSeconds: 600 }), undefined);
  assert.equal(validateRoute({ name: ' ', plannedDistanceMeters: -1 }), 'Enter a route name using 1 to 120 characters.');
  assert.equal(validateWaypoints(route.waypoints), undefined);
  assert.match(validateWaypoints([{ ...route.waypoints[0], latitude: 91 }, { ...route.waypoints.at(-1), sequenceNumber: 1 }]), /valid latitude/);
});

test('reorders intermediate waypoints without moving route endpoints', () => {
  const reordered = reorderWaypoint(route.waypoints, 'a', 1);
  assert.deepEqual(reordered.map((point) => point.id), ['o', 'b', 'a', 'd']);
  assert.deepEqual(reordered.map((point) => point.sequenceNumber), [0, 1, 2, 3]);
  assert.deepEqual(reorderWaypoint(route.waypoints, 'a', -1).map((point) => point.id), ['o', 'a', 'b', 'd']);
});

test('exports valid GeoJSON and XML escaped GPX in coordinate order', () => {
  const geoJson = JSON.parse(toGeoJson(route));
  assert.deepEqual(geoJson.geometry.coordinates, [[20, 10], [21, 11], [22, 12], [23, 13]]);
  const gpx = toGpx(route);
  assert.match(gpx, /Coast &amp; hills/);
  assert.match(gpx, /Stop &lt;A&gt;/);
  assert.match(gpx, /lat="10" lon="20"/);
});

test('exports recorded GPS pauses as separate GPX and GeoJSON segments', () => {
  const points = [
    { id: 'p1', sequenceNumber: 0, segmentNumber: 0, recordedAt: '2027-01-01T00:00:00Z', latitude: 1, longitude: 2 },
    { id: 'p2', sequenceNumber: 1, segmentNumber: 0, recordedAt: '2027-01-01T00:00:10Z', latitude: 3, longitude: 4 },
    { id: 'p3', sequenceNumber: 2, segmentNumber: 1, recordedAt: '2027-01-01T01:00:00Z', latitude: 5, longitude: 6 },
  ];
  const gpx = toGpxTrack('Ride', points);
  const geojson = JSON.parse(toGeoJsonTrack('Ride', points));
  assert.equal((gpx.match(/<trkseg>/g) ?? []).length, 2);
  assert.deepEqual(geojson.features.map((feature) => feature.geometry.type), ['LineString', 'Point']);
  assert.deepEqual(geojson.features.map((feature) => feature.properties.segmentNumber), [0, 1]);
});
