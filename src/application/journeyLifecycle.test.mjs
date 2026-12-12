import test from 'node:test';
import assert from 'node:assert/strict';
import { transitionJourney } from './journeys.ts';

test('transitions a journey when its expected current status matches', async () => {
  const calls = [];
  const repository = {
    async transitionLifecycle(...args) {
      calls.push(args);
      return true;
    },
  };

  const result = await transitionJourney(repository, 'jrn_1', 'draft', 'planned');

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(calls, [['jrn_1', 'draft', 'planned']]);
});

test('rejects invalid transition before calling the repository', async () => {
  let writes = 0;
  const repository = {
    async transitionLifecycle() {
      writes += 1;
      return true;
    },
  };

  const result = await transitionJourney(repository, 'jrn_1', 'completed', 'ongoing');

  assert.deepEqual(result, { ok: false, kind: 'invalid-transition' });
  assert.equal(writes, 0);
});

test('reports stale or missing journeys and persistence failures', async () => {
  assert.deepEqual(
    await transitionJourney({ async transitionLifecycle() { return false; } }, 'jrn_1', 'draft', 'ongoing'),
    { ok: false, kind: 'not-found-or-stale' },
  );
  assert.deepEqual(
    await transitionJourney({ async transitionLifecycle() { throw new Error('disk full'); } }, 'jrn_1', 'draft', 'archived'),
    { ok: false, kind: 'persistence' },
  );
});
