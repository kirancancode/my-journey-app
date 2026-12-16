import test from 'node:test';
import assert from 'node:assert/strict';
import { SQLiteJourneyRepository } from './SQLiteJourneyRepository.ts';

test('inserts journey fields as bound parameters', async () => {
  let statement;
  let parameters;
  const database = {
    async runAsync(sql, ...values) {
      statement = sql;
      parameters = values;
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  await repository.create({
    id: 'jrn_123',
    title: "A trip with 'quotes'",
    mode: 'car',
    lifecycle: 'draft',
    createdAt: '2026-12-10T10:30:00.000Z',
    plannedStartDate: '2027-01-15',
  });

  assert.match(statement, /VALUES \(\?, \?, \?, \?, \?, \?, \?, \?\)/);
  assert.equal(statement.includes("A trip with 'quotes'"), false);
  assert.deepEqual(parameters, [
    'jrn_123',
    "A trip with 'quotes'",
    'car',
    null,
    'draft',
    '2026-12-10T10:30:00.000Z',
    '2027-01-15',
    null,
  ]);
});

test('lists summaries in deterministic creation order and maps optional values', async () => {
  let statement;
  const database = {
    async getAllAsync(sql) {
      statement = sql;
      return [{
        id: 'jrn_456',
        title: 'Walkabout',
        mode: 'walking',
        description: null,
        lifecycle: 'draft',
        created_at: '2026-12-10T10:30:00.000Z',
        planned_start_date: null,
      }];
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  const journeys = await repository.list();

  assert.match(statement, /ORDER BY j\.created_at DESC, j\.id DESC/);
  assert.deepEqual(journeys, [{
    id: 'jrn_456',
    title: 'Walkabout',
    mode: 'walking',
    lifecycle: 'draft',
    createdAt: '2026-12-10T10:30:00.000Z',
  }]);
});

test('loads one journey by its bound identifier', async () => {
  let statement;
  let parameters;
  const database = {
    async getFirstAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return {
        id: 'jrn_789',
        title: 'Forest route',
        mode: 'bicycle',
        description: 'Greenway',
        lifecycle: 'draft',
        created_at: '2026-12-10T10:30:00.000Z',
        planned_start_date: '2027-04-01',
      };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  const journey = await repository.getById('jrn_789');

  assert.match(statement, /WHERE j\.id = \?/);
  assert.deepEqual(parameters, ['jrn_789']);
  assert.equal(journey?.description, 'Greenway');
  assert.equal(journey?.plannedStartDate, '2027-04-01');
});

test('updates non-archived journey details without changing lifecycle metadata', async () => {
  let statement;
  let parameters;
  const database = {
    async runAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return { changes: 1 };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  const updated = await repository.updateDetails('jrn_789', 'ongoing', {
    title: 'Forest route revised',
    mode: 'walking',
    description: 'New path',
    plannedStartDate: '2027-04-02',
  });

  assert.match(statement, /WHERE id = \? AND lifecycle = \? AND lifecycle <> 'archived'/);
  assert.match(statement, /SET title = \?, mode = \?, description = \?, planned_start_date = \?/);
  const updatedColumns = statement.match(/SET([\s\S]*?)WHERE/)?.[1] ?? '';
  assert.doesNotMatch(updatedColumns, /\b(created_at|lifecycle|id)\s*=/);
  assert.deepEqual(parameters, ['Forest route revised', 'walking', 'New path', '2027-04-02', null, 'jrn_789', 'ongoing']);
  assert.equal(updated, true);

  database.runAsync = async () => ({ changes: 0 });
  assert.equal(await repository.updateDetails('jrn_missing', 'planned', {
    title: 'Trip',
    mode: 'car',
  }), false);
});

test('compares the expected status atomically when transitioning lifecycle', async () => {
  let statement;
  let parameters;
  const database = {
    async runAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return { changes: 1 };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  assert.equal(await repository.transitionLifecycle('jrn_8', 'planned', 'ongoing'), true);
  assert.match(statement, /WHERE id = \? AND lifecycle = \?/);
  assert.deepEqual(parameters, ['ongoing', 'jrn_8', 'planned']);
});

test('deletes a journey inside a transaction with a bound identifier', async () => {
  let statement;
  let parameters;
  let transactional = false;
  const database = {
    async withTransactionAsync(task) { transactional = true; await task(); },
    async runAsync(sql, ...values) { statement = sql; parameters = values; return { changes: 1 }; },
  };
  const repository = new SQLiteJourneyRepository(database);
  assert.equal(await repository.delete('jrn_delete'), true);
  assert.equal(transactional, true);
  assert.match(statement, /DELETE FROM journeys WHERE id = \?/);
  assert.deepEqual(parameters, ['jrn_delete']);
});
