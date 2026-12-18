import test from 'node:test';
import assert from 'node:assert/strict';
import { SQLiteItineraryRepository } from './SQLiteItineraryRepository.ts';

test('arrival, completion and departure use distinct updates', async () => {
  const statements = [];
  const repository = new SQLiteItineraryRepository({
    async runAsync(sql, ...parameters) { statements.push({ sql, parameters }); return { changes: 1 }; },
  });
  const timestamp = '2028-04-02T10:00:00.000Z';
  assert.equal(await repository.updateStopProgress('day', 'one', 'arrived', timestamp, { latitude: 1, longitude: 2 }), 'updated');
  assert.equal(await repository.updateStopProgress('day', 'two', 'arrived', timestamp), 'updated');
  assert.equal(await repository.updateStopProgress('day', 'one', 'completed', timestamp), 'updated');
  assert.equal(await repository.recordDeparture('day', 'one', timestamp), true);
  assert.match(statements[0].sql, /visit_status = 'arrived'/);
  assert.deepEqual(statements[0].parameters.slice(0, 3), [timestamp, 1, 2]);
  assert.match(statements[2].sql, /visit_status = 'completed'/);
  assert.doesNotMatch(statements[2].sql, /departure|arrived_at =/);
  assert.match(statements[3].sql, /physical_departure_at =/);
});
