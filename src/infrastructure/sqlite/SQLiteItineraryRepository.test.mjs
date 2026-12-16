import test from 'node:test';
import assert from 'node:assert/strict';
import { SQLiteItineraryRepository } from './SQLiteItineraryRepository.ts';

function createRepository(existingOngoingStop) {
  const statements = [];
  const transaction = {
    async getFirstAsync(sql, ...parameters) {
      statements.push({ sql, parameters });
      return existingOngoingStop ? { id: existingOngoingStop } : null;
    },
    async runAsync(sql, ...parameters) {
      statements.push({ sql, parameters });
      return { changes: 1 };
    },
  };
  const database = {
    async withExclusiveTransactionAsync(task) { await task(transaction); },
  };
  return { repository: new SQLiteItineraryRepository(database), statements };
}

test('prevents starting a second ongoing place across journeys', async () => {
  const { repository, statements } = createRepository('active-stop');

  const result = await repository.updateStopProgress('day-2', 'new-stop', 'ongoing', '2028-04-02T10:00:00.000Z');

  assert.equal(result, 'ongoing-conflict');
  assert.match(statements[0].sql, /JOIN journey_days day/);
  assert.deepEqual(statements[0].parameters, ['new-stop']);
  assert.equal(statements.length, 1);
});

test('records an ongoing place when there is no other active place', async () => {
  const { repository, statements } = createRepository(null);

  const result = await repository.updateStopProgress('day-1', 'stop-1', 'ongoing', '2028-04-02T10:00:00.000Z');

  assert.equal(result, 'updated');
  assert.match(statements[1].sql, /SET status = 'ongoing'/);
  assert.deepEqual(statements[1].parameters, [
    '2028-04-02T10:00:00.000Z', null, null, '2028-04-02T10:00:00.000Z', 'stop-1', 'day-1',
  ]);
});
