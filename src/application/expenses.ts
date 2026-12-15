import { createLocalId } from '../domain/ids.ts';
import { summarizeExpenses, validateBudget, validateExpense, type Expense, type ExpenseDraftInput, type JourneyBudget } from '../domain/expense.ts';
import type { JourneyLifecycle } from '../domain/journey.ts';
import type { ExpenseRepository } from '../infrastructure/sqlite/SQLiteExpenseRepository.ts';

export type ExpenseResult = { ok: true } | { ok: false; kind: 'validation' | 'read-only' | 'not-found' | 'conflict' | 'persistence'; message?: string };

export async function saveExpense(repository: ExpenseRepository, journeyId: string, lifecycle: JourneyLifecycle, input: ExpenseDraftInput, existing?: Expense): Promise<ExpenseResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  const validation = validateExpense(input);
  if (!validation.value) return { ok: false, kind: 'validation', message: Object.values(validation.errors)[0] };
  const now = new Date().toISOString();
  const expense: Expense = {
    id: existing?.id ?? createLocalId('exp'), journeyId, ...validation.value,
    ...(!validation.value.journeyDayStopId && existing?.journeyDayStopId && existing.journeyDayId === validation.value.journeyDayId ? { journeyDayStopId: existing.journeyDayStopId } : {}),
    ...(existing?.receiptMediaId ? { receiptMediaId: existing.receiptMediaId } : {}),
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  };
  try {
    if (existing) return await repository.updateExpense(expense) ? { ok: true } : { ok: false, kind: 'not-found' };
    await repository.createExpense(expense);
    return { ok: true };
  } catch (error) {
    return isConstraintConflict(error) ? { ok: false, kind: 'conflict', message: 'The selected day must belong to this journey.' } : { ok: false, kind: 'persistence', message: 'The expense could not be saved. Your entries are still available.' };
  }
}

export async function deleteExpense(repository: ExpenseRepository, journeyId: string, lifecycle: JourneyLifecycle, expenseId: string): Promise<ExpenseResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  try { return await repository.deleteExpense(journeyId, expenseId) ? { ok: true } : { ok: false, kind: 'not-found' }; }
  catch { return { ok: false, kind: 'persistence', message: 'The expense could not be deleted.' }; }
}

export async function setJourneyBudget(repository: ExpenseRepository, journeyId: string, lifecycle: JourneyLifecycle, input: { amount: string; currencyCode: string }): Promise<ExpenseResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  const validation = validateBudget(input);
  if (validation.error || validation.budgetMinor === undefined || !validation.currencyCode) return { ok: false, kind: 'validation', message: validation.error };
  const budget: JourneyBudget = { journeyId, currencyCode: validation.currencyCode, budgetMinor: validation.budgetMinor, updatedAt: new Date().toISOString() };
  try { await repository.saveBudget(budget); return { ok: true }; }
  catch { return { ok: false, kind: 'persistence', message: 'The budget could not be saved.' }; }
}

export async function readExpenseSummary(repository: ExpenseRepository, journeyId: string) {
  const [expenses, budgets, kilometers] = await Promise.all([
    repository.listExpenses(journeyId), repository.listBudgets(journeyId), repository.actualKilometers(journeyId),
  ]);
  return { expenses, budgets, summary: summarizeExpenses(expenses, budgets, kilometers), actualKilometers: kilometers };
}

function isConstraintConflict(error: unknown): boolean {
  return error instanceof Error && /(constraint failed|foreign key constraint)/i.test(error.message);
}
