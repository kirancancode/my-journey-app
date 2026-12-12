import test from 'node:test';
import assert from 'node:assert/strict';
import { validateJournalEntry } from './journal.ts';

test('validates and trims a dated day-aware entry', () => {
  assert.deepEqual(validateJournalEntry({ entryDate: '2027-01-02', title: ' Morning ', body: ' Notes ', journeyDayId: ' day_1 ' }).value, {
    entryDate: '2027-01-02', title: 'Morning', body: 'Notes', journeyDayId: 'day_1',
  });
});

test('rejects invalid dates, blank body, and excess text', () => {
  const result = validateJournalEntry({ entryDate: '2027-02-30', title: 'T'.repeat(161), body: ' ' });
  assert.equal(result.value, undefined);
  assert.ok(result.errors.entryDate && result.errors.title && result.errors.body);
});
