import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteExpense, saveExpense, setJourneyBudget } from './expenses.ts';

test('saves valid expenses offline and blocks archived mutation', async () => {
  const writes = [];
  const repository = { async createExpense(value) { writes.push(value); } };
  const result = await saveExpense(repository, 'jrn_1', 'planned', { category: 'food', amount: '23.50', currencyCode: 'INR', spentOn: '2027-01-01' });
  assert.deepEqual(result, { ok: true });
  assert.equal(writes[0].amountMinor, 2350);
  assert.deepEqual(await saveExpense(repository, 'jrn_1', 'archived', { category: 'food', amount: '2', currencyCode: 'INR', spentOn: '2027-01-01' }), { ok: false, kind: 'read-only' });
  assert.equal(writes.length, 1);
});

test('maps same-journey foreign key conflicts and missing expense updates', async () => {
  const conflictRepo = { async createExpense() { throw new Error('FOREIGN KEY constraint failed'); } };
  assert.deepEqual(await saveExpense(conflictRepo, 'jrn_1', 'draft', { category: 'fuel', amount: '1', currencyCode: 'INR', spentOn: '2027-01-01', journeyDayId: 'day_wrong' }), { ok: false, kind: 'conflict', message: 'The selected day must belong to this journey.' });
  const missingRepo = { async updateExpense() { return false; } };
  const result = await saveExpense(missingRepo, 'jrn_1', 'planned', { category: 'food', amount: '1', currencyCode: 'INR', spentOn: '2027-01-01' }, { id: 'exp_1', journeyId: 'jrn_1', category: 'food', amountMinor: 100, currencyCode: 'INR', spentOn: '2027-01-01', createdAt: 'old', updatedAt: 'old' });
  assert.deepEqual(result, { ok: false, kind: 'not-found' });
});

test('sets per-currency budgets and rejects invalid values without persistence', async () => {
  const budgets = [];
  const repository = { async saveBudget(value) { budgets.push(value); }, async deleteExpense() { return true; } };
  assert.deepEqual(await setJourneyBudget(repository, 'jrn_1', 'planned', { amount: '0', currencyCode: 'INR' }), { ok: true });
  assert.equal(budgets[0].budgetMinor, 0);
  assert.equal((await setJourneyBudget(repository, 'jrn_1', 'planned', { amount: '-1', currencyCode: 'INR' })).kind, 'validation');
  assert.deepEqual(await deleteExpense(repository, 'jrn_1', 'archived', 'exp_1'), { ok: false, kind: 'read-only' });
});
