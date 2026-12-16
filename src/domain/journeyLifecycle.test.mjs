import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedLifecycleTransitions, canTransitionJourney } from './journey.ts';

test('allows only the documented journey lifecycle transitions', () => {
  assert.deepEqual(allowedLifecycleTransitions('draft'), ['planned', 'ongoing', 'archived']);
  assert.deepEqual(allowedLifecycleTransitions('planned'), ['ongoing', 'completed', 'archived']);
  assert.deepEqual(allowedLifecycleTransitions('ongoing'), ['completed', 'archived']);
  assert.deepEqual(allowedLifecycleTransitions('completed'), ['ongoing', 'archived']);
  assert.deepEqual(allowedLifecycleTransitions('archived'), []);
});

test('rejects backward and no-op lifecycle transitions', () => {
  assert.equal(canTransitionJourney('draft', 'planned'), true);
  assert.equal(canTransitionJourney('draft', 'draft'), false);
  assert.equal(canTransitionJourney('completed', 'ongoing'), true);
  assert.equal(canTransitionJourney('archived', 'draft'), false);
});
