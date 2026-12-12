import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteJourneyDay, saveItineraryItem, saveJourneyDay } from './itinerary.ts';

test('creates valid itinerary days and reports uniqueness conflicts', async () => {
  const created = [];
  const repository = {
    async createDay(day) { created.push(day); },
    async updateDay() { return true; },
  };
  const result = await saveJourneyDay(repository, 'jrn_1', 'planned', {
    dayNumber: '1', travelDate: '2027-05-01', startDestination: 'A', endDestination: 'B', plannedKilometers: '42',
  });
  assert.equal(result.ok, true);
  assert.equal(created[0].journeyId, 'jrn_1');
  assert.equal(created[0].plannedKilometers, 42);

  const conflict = await saveJourneyDay({ async createDay() { throw new Error('UNIQUE constraint failed: journey_days.journey_id'); } }, 'jrn_1', 'planned', {
    dayNumber: '1', travelDate: '2027-05-01',
  });
  assert.deepEqual(conflict, { ok: false, kind: 'conflict' });
});

test('rejects invalid data and archived changes without writing', async () => {
  let writes = 0;
  const repository = { async createDay() { writes++; } };
  assert.equal((await saveJourneyDay(repository, 'jrn_1', 'draft', { dayNumber: '0', travelDate: 'bad' })).kind, 'validation');
  assert.deepEqual(await saveJourneyDay(repository, 'jrn_1', 'archived', { dayNumber: '1', travelDate: '2027-01-01' }), { ok: false, kind: 'read-only' });
  await deleteJourneyDay(repository, 'jrn_1', 'archived', 'day_1');
  assert.equal(writes, 0);
});

test('appends itinerary items and preserves the position on edit', async () => {
  const saved = [];
  const repository = {
    async nextItemPosition() { return 3; },
    async createItem(item) { saved.push(item); },
    async updateItem(item) { saved.push(item); return true; },
  };
  assert.equal((await saveItineraryItem(repository, 'ongoing', 'day_1', { kind: 'stop', title: 'Fuel' })).ok, true);
  assert.equal(saved[0].position, 3);
  const existing = { ...saved[0], position: 7 };
  assert.equal((await saveItineraryItem(repository, 'ongoing', 'day_1', { kind: 'activity', title: 'Break' }, existing)).ok, true);
  assert.equal(saved[1].id, existing.id);
  assert.equal(saved[1].position, 7);
});
