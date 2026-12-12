import test from 'node:test';
import assert from 'node:assert/strict';
import { savePlannedRoute } from './routes.ts';

const valid = { id: 'r1', journeyId: 'j1', name: 'Loop', active: true, createdAt: 'now', updatedAt: 'now', waypoints: [
  { id: 'o', routeId: 'r1', sequenceNumber: 0, kind: 'origin', latitude: 0, longitude: 0, createdAt: 'now' },
  { id: 'd', routeId: 'r1', sequenceNumber: 1, kind: 'destination', latitude: 1, longitude: 1, createdAt: 'now' },
] };

test('validates route contracts before saving and reports persistence failures', async () => {
  let saved = 0;
  const repository = { saveRoute: async () => { saved += 1; }, listRoutes: async () => [], deleteRoute: async () => true };
  assert.deepEqual(await savePlannedRoute(repository, { ...valid, waypoints: [] }), { ok: false, error: 'Add an origin and destination.' });
  assert.equal(saved, 0);
  assert.deepEqual(await savePlannedRoute(repository, valid), { ok: true });
  assert.match((await savePlannedRoute({ ...repository, saveRoute: async () => { throw new Error('db'); } }, valid)).error, /could not be saved/);
});
