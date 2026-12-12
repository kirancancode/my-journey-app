import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeExpenses, summarizeExpensesByDay, validateBudget, validateExpense } from './expense.ts';

test('validates expense fields and stores integer minor units', () => {
  const valid = validateExpense({ category: 'food', amount: '12.99', currencyCode: 'inr', spentOn: '2027-01-01', notes: ' Lunch ' });
  assert.deepEqual(valid.value, { category: 'food', amountMinor: 1299, currencyCode: 'INR', spentOn: '2027-01-01', notes: 'Lunch' });
  const invalid = validateExpense({ category: 'other', amount: '0', currencyCode: 'JPY', spentOn: '2027-02-30' });
  assert.equal(invalid.value, undefined);
  assert.ok(invalid.errors.category && invalid.errors.amount && invalid.errors.spentOn);
});

test('validates zero and three decimal currency budgets', () => {
  assert.deepEqual(validateBudget({ amount: '0', currencyCode: 'INR' }), { budgetMinor: 0, currencyCode: 'INR' });
  assert.deepEqual(validateBudget({ amount: '2.125', currencyCode: 'KWD' }), { budgetMinor: 2125, currencyCode: 'KWD' });
  assert.ok(validateBudget({ amount: '2.1', currencyCode: 'JPY' }).error);
  assert.ok(validateBudget({ amount: '', currencyCode: 'INR' }).error);
});

test('keeps summaries separate by currency and computes budget and cost per kilometer', () => {
  const base = { journeyId: 'jrn_1', spentOn: '2027-01-01', createdAt: 'now', updatedAt: 'now' };
  const expenses = [
    { ...base, id: '1', category: 'food', amountMinor: 12000, currencyCode: 'INR' },
    { ...base, id: '2', category: 'fuel', amountMinor: 1000, currencyCode: 'USD' },
  ];
  const summary = summarizeExpenses(expenses, [{ journeyId: 'jrn_1', currencyCode: 'INR', budgetMinor: 15000, updatedAt: 'now' }], 100);
  assert.deepEqual(summary, [
    { currencyCode: 'INR', totalMinor: 12000, byCategory: { food: 12000 }, budgetMinor: 15000, remainingMinor: 3000, costPerKilometer: 1.2 },
    { currencyCode: 'USD', totalMinor: 1000, byCategory: { fuel: 1000 }, costPerKilometer: 0.1 },
  ]);
  assert.equal(summarizeExpenses(expenses, [], 0)[0].costPerKilometer, undefined);
  assert.deepEqual([...summarizeExpensesByDay(expenses)], [['2027-01-01', { INR: 12000, USD: 1000 }]]);
});
