import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabaseBackup, inspectDatabaseBackup, previewDatabaseBackup } from './backups.ts';

const snapshot = Uint8Array.from([0x53,0x51,0x4c,0x69,0x74,0x65,0x20,0x66,0x6f,0x72,0x6d,0x61,0x74,0x20,0x33,0,...Array(32).fill(0)]);

test('creates portable database snapshot and previews duplicate journey IDs without replacing data', async () => {
  const database = {
    serializeAsync: async () => snapshot,
    getAllAsync: async () => [{ id: 'j1' }, { id: 'j2' }],
    getFirstAsync: async () => ({ user_version: 9 }),
    withTransactionAsync: async (operation) => operation(),
  };
  const bytes = await createDatabaseBackup(database, 'essential', '2027-01-01T00:00:00Z');
  const inspected = inspectDatabaseBackup(bytes);
  const preview = await previewDatabaseBackup({ getAllAsync: async () => [{ id: 'j2' }, { id: 'j3' }] }, inspected, async () => ['j1', 'j2']);
  assert.deepEqual(preview.matchingJourneyIds, ['j2']);
  assert.equal(preview.replacementRequired, true);
  assert.deepEqual(inspected.databaseBytes, snapshot);
});
