import test from 'node:test';
import assert from 'node:assert/strict';
import { createJourney, deleteJourney, duplicateJourney, updateJourney } from './journeys.ts';
import { journeySectionLifecycle } from './journeySections.ts';

test('creates a Draft record and returns success only after repository completion', async () => {
  const stored = [];
  const repository = {
    async create(journey) { stored.push(journey); },
    async list() { return stored; },
  };

  const result = await createJourney(repository, {
    title: '  Highlands  ',
    mode: 'car',
    plannedStartDate: '2027-05-12',
  });

  test('preserves selected vehicle for journey creation and allows clearing it on edit', async () => {
    let created;
    let updated;
    const repository = {
      async create(journey) { created = journey; },
      async updateDetails(_id, _lifecycle, fields) { updated = fields; return true; },
    };
    assert.equal((await createJourney(repository, { title: 'Trip', mode: 'car', vehicleId: 'veh_1' })).ok, true);
    assert.equal(created.vehicleId, 'veh_1');
    assert.equal((await updateJourney(repository, 'jrn_1', 'draft', { title: 'Trip', mode: 'car', vehicleId: null })).ok, true);
    assert.equal(updated.vehicleId, null);
  });

  assert.equal(result.ok, true);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].title, 'Highlands');
  assert.equal(stored[0].lifecycle, 'draft');
  assert.match(stored[0].id, /^jrn_/);
  assert.equal(result.journey.id, stored[0].id);
});

test('does not call the repository when validation fails', async () => {
  let writes = 0;
  const repository = {
    async create() { writes += 1; },
    async list() { return []; },
  };

  const result = await createJourney(repository, { title: '', mode: 'spaceship' });

  assert.deepEqual(result, {
    ok: false,
    kind: 'validation',
    errors: { title: 'Enter a journey title.', mode: 'Choose a travel mode.' },
  });
  assert.equal(writes, 0);
});

test('reports persistence failure without returning a saved journey', async () => {
  const repository = {
    async create() { throw new Error('disk full'); },
    async list() { return []; },
  };

  const result = await createJourney(repository, { title: 'Island loop', mode: 'bicycle' });

  assert.deepEqual(result, { ok: false, kind: 'persistence' });
});

test('updates a non-archived journey through the repository using shared validation rules', async () => {
  let updatedId;
  let updatedFields;
  const repository = {
    async create() {},
    async list() { return []; },
    async getById() { return undefined; },
    async updateDetails(id, expectedLifecycle, fields) {
      updatedId = id;
      assert.equal(expectedLifecycle, 'ongoing');
      updatedFields = fields;
      return true;
    },
  };

  const result = await updateJourney(repository, 'jrn_existing', 'ongoing', {
    title: '  New title ',
    mode: 'bicycle',
    description: '  note  ',
    plannedStartDate: '2028-02-29',
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(updatedId, 'jrn_existing');
  assert.deepEqual(updatedFields, {
    title: 'New title',
    mode: 'bicycle',
    description: 'note',
    plannedStartDate: '2028-02-29',
  });
});

test('rejects invalid edits without writing', async () => {
  let writes = 0;
  const repository = {
    async create() {},
    async list() { return []; },
    async getById() { return undefined; },
    async updateDetails() {
      writes += 1;
      return true;
    },
  };

  const result = await updateJourney(repository, 'jrn_existing', 'draft', { title: '', mode: 'car' });

  assert.equal(result.ok, false);
  assert.equal(result.kind, 'validation');
  assert.equal(writes, 0);
});

test('reports a missing or stale journey without inserting a replacement', async () => {
  let inserts = 0;
  const repository = {
    async create() { inserts += 1; },
    async list() { return []; },
    async getById() { return undefined; },
    async updateDetails() { return false; },
  };

  const result = await updateJourney(repository, 'jrn_missing', 'planned', { title: 'Trip', mode: 'car' });

  assert.deepEqual(result, { ok: false, kind: 'not-found' });
  assert.equal(inserts, 0);
});

test('reports repository failure for an edit while preserving the form contract', async () => {
  const repository = {
    async create() {},
    async list() { return []; },
    async getById() { return undefined; },
    async updateDetails() { throw new Error('disk full'); },
  };

  const result = await updateJourney(repository, 'jrn_existing', 'completed', { title: 'Trip', mode: 'car' });

  assert.deepEqual(result, { ok: false, kind: 'persistence' });
});

test('keeps archived journeys read-only without calling the repository', async () => {
  let writes = 0;
  const repository = { async updateDetails() { writes += 1; return true; } };
  assert.deepEqual(await updateJourney(repository, 'jrn_archived', 'archived', { title: 'Trip', mode: 'car' }), { ok: false, kind: 'read-only' });
  assert.equal(writes, 0);
});

test('derives planned and incomplete sections from the journey start and active place', () => {
  const journey = { lifecycle: 'planned', plannedStartDate: '2028-05-10' };
  assert.equal(journeySectionLifecycle(journey, false, '2028-05-09'), 'planned');
  assert.equal(journeySectionLifecycle(journey, false, '2028-05-10'), 'ongoing');
  assert.equal(journeySectionLifecycle({ ...journey, plannedStartDate: '2028-05-01' }, false, '2028-05-10'), 'ongoing');
  assert.equal(journeySectionLifecycle({ ...journey, startedAt: '2028-05-09T08:00:00Z' }, false, '2028-05-09'), 'ongoing');
  assert.equal(journeySectionLifecycle({ ...journey, lifecycle: 'completed' }, false, '2028-05-10'), 'completed');
  assert.equal(journeySectionLifecycle({ ...journey, lifecycle: 'completed' }, true, '2028-05-10'), 'completed');
  assert.equal(journeySectionLifecycle({ ...journey, lifecycle: 'archived', startedAt: '2028-05-09T08:00:00Z' }, false, '2028-05-09'), 'archived');
  assert.equal(journeySectionLifecycle({ lifecycle: 'ongoing', plannedStartDate: '2028-05-20' }, false, '2028-05-10'), 'planned');
  assert.equal(journeySectionLifecycle({ ...journey, startedAt: '2028-05-09T10:00:00Z' }, false, '2028-05-09'), 'ongoing');
  assert.equal(journeySectionLifecycle({ ...journey, lifecycle: 'archived', startedAt: '2028-05-09T10:00:00Z' }, false, '2028-05-09'), 'archived');
  assert.equal(journeySectionLifecycle({ ...journey, lifecycle: 'completed', startedAt: '2028-05-09T10:00:00Z' }, false, '2028-05-09'), 'completed');
});

test('duplicates only basic journey details into a new Draft within the title limit', async () => {
  let saved;
  const source = { id: 'jrn_old', title: '🚙'.repeat(120), mode: 'car', description: 'Route idea', lifecycle: 'archived', plannedStartDate: '2027-04-01', vehicleId: 'veh_old', createdAt: 'old' };
  const repository = { async getById() { return source; }, async create(value) { saved = value; } };
  const result = await duplicateJourney(repository, source.id, '2027-01-01T00:00:00Z');
  assert.equal(result.ok, true);
  assert.notEqual(saved.id, source.id);
  assert.equal(saved.lifecycle, 'draft');
  assert.equal(saved.createdAt, '2027-01-01T00:00:00Z');
  assert.equal(Array.from(saved.title).length, 120);
  assert.match(saved.title, / \(copy\)$/);
  assert.equal(saved.mode, source.mode);
  assert.equal(saved.description, source.description);
  assert.equal(saved.plannedStartDate, source.plannedStartDate);
  assert.equal(saved.vehicleId, undefined);
  assert.equal(source.lifecycle, 'archived');
});

test('does not duplicate missing journeys or report success after persistence failure', async () => {
  assert.deepEqual(await duplicateJourney({ async getById() { return undefined; } }, 'jrn_missing'), { ok: false, kind: 'not-found' });
  assert.deepEqual(await duplicateJourney({ async getById() { return { id: 'jrn_1', title: 'Trip', mode: 'car', lifecycle: 'draft', createdAt: 'old' }; }, async create() { throw new Error('disk full'); } }, 'jrn_1'), { ok: false, kind: 'persistence' });
});

test('deletes only an existing journey and reports repository failure', async () => {
  const source = { id: 'jrn_1', title: 'Trip', mode: 'car', lifecycle: 'draft', createdAt: 'old' };
  assert.deepEqual(await deleteJourney({ async getById() { return undefined; } }, 'missing'), { ok: false, kind: 'not-found' });
  assert.deepEqual(await deleteJourney({ async getById() { return source; }, async delete() { return true; } }, 'jrn_1'), { ok: true, journey: source });
  assert.deepEqual(await deleteJourney({ async getById() { return source; }, async delete() { throw new Error('disk full'); } }, 'jrn_1'), { ok: false, kind: 'persistence' });
});
