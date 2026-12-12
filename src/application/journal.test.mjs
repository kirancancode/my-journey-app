import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteJournalEntry, saveJournalEntry } from './journal.ts';

test('saves a journal entry and blocks archived changes', async () => {
  const created = [];
  const repository = { async createEntry(entry) { created.push(entry); } };
  assert.deepEqual(await saveJournalEntry(repository, 'jrn_1', 'planned', { entryDate: '2027-01-01', body: 'A good day' }), { ok: true });
  assert.equal(created[0].body, 'A good day');
  assert.deepEqual(await saveJournalEntry(repository, 'jrn_1', 'archived', { entryDate: '2027-01-01', body: 'No changes' }), { ok: false, kind: 'read-only' });
  assert.deepEqual(await deleteJournalEntry(repository, 'jrn_1', 'archived', 'jnl_1'), { ok: false, kind: 'read-only' });
  assert.equal(created.length, 1);
});

test('maps day ownership failures without losing the form result', async () => {
  const repository = { async createEntry() { throw new Error('FOREIGN KEY constraint failed'); } };
  const result = await saveJournalEntry(repository, 'jrn_1', 'draft', { entryDate: '2027-01-01', body: 'Hello', journeyDayId: 'other_day' });
  assert.deepEqual(result, { ok: false, kind: 'conflict', message: 'Choose a travel day from this journey.' });
});
