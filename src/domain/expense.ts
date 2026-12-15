import { isIsoCalendarDate } from './journey.ts';
import { currencyExponent, parseMajorAmount } from './money.ts';

export const EXPENSE_CATEGORIES = ['fuel', 'food', 'accommodation', 'toll', 'parking', 'maintenance', 'tickets', 'miscellaneous'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string; journeyId: string; journeyDayId?: string; journeyDayStopId?: string; category: ExpenseCategory; amountMinor: number;
  currencyCode: string; spentOn: string; spentTime?: string; notes?: string; receiptMediaId?: string; createdAt: string; updatedAt: string;
}
export interface ExpenseDraftInput {
  category: string; amount: string; currencyCode: string; spentOn: string; spentTime?: string; journeyDayId?: string; journeyDayStopId?: string; notes?: string;
}
export interface ValidatedExpenseInput {
  category: ExpenseCategory; amountMinor: number; currencyCode: string; spentOn: string; spentTime?: string; journeyDayId?: string; journeyDayStopId?: string; notes?: string;
}
export interface JourneyBudget { journeyId: string; currencyCode: string; budgetMinor: number; updatedAt: string }
export type ExpenseErrors = Partial<Record<'category' | 'amount' | 'currencyCode' | 'spentOn' | 'spentTime' | 'notes', string>>;

export function validateExpense(input: ExpenseDraftInput): { value?: ValidatedExpenseInput; errors: ExpenseErrors } {
  const errors: ExpenseErrors = {};
  if (!EXPENSE_CATEGORIES.includes(input.category as ExpenseCategory)) errors.category = 'Choose an expense category.';
  const currencyCode = input.currencyCode.trim().toUpperCase();
  const money = parseMajorAmount(input.amount, currencyCode);
  if (money.error) errors.amount = money.error;
  if (!/^[A-Z]{3}$/.test(currencyCode)) errors.currencyCode = 'Use a three-letter ISO currency code, such as INR.';
  const spentOn = input.spentOn.trim();
  if (!isIsoCalendarDate(spentOn)) errors.spentOn = 'Enter a valid date in YYYY-MM-DD format.';
  const spentTime = input.spentTime?.trim() ?? '';
  if (spentTime && !isValidTime(spentTime)) errors.spentTime = 'Enter a valid time in HH:MM format.';
  const notes = input.notes?.trim() ?? '';
  if (Array.from(notes).length > 1000) errors.notes = 'Use 1000 characters or fewer.';
  if (Object.keys(errors).length) return { errors };
  return { errors, value: {
    category: input.category as ExpenseCategory,
    amountMinor: money.minor!, currencyCode, spentOn,
    ...(spentTime ? { spentTime } : {}),
    ...(input.journeyDayId?.trim() ? { journeyDayId: input.journeyDayId.trim() } : {}),
    ...(input.journeyDayStopId?.trim() ? { journeyDayStopId: input.journeyDayStopId.trim() } : {}),
    ...(notes ? { notes } : {}),
  } };
}

function isValidTime(value: string): boolean { const match = /^(\d{2}):(\d{2})$/.exec(value); return Boolean(match && Number(match[1]) < 24 && Number(match[2]) < 60); }

export function validateBudget(input: { amount: string; currencyCode: string }): { budgetMinor?: number; currencyCode?: string; error?: string } {
  const currencyCode = input.currencyCode.trim().toUpperCase();
  if (!input.amount.trim()) return { error: 'Enter a budget amount; use 0 for no planned spending.' };
  if (!/^[A-Z]{3}$/.test(currencyCode)) return { error: 'Use a three-letter ISO currency code.' };
  const money = parseMajorAmount(input.amount, currencyCode, true);
  return money.error ? { error: money.error } : { budgetMinor: money.minor, currencyCode };
}

export interface ExpenseCurrencySummary {
  currencyCode: string; totalMinor: number; budgetMinor?: number; remainingMinor?: number;
  costPerKilometer?: number; byCategory: Partial<Record<ExpenseCategory, number>>;
}

export function summarizeExpenses(
  expenses: readonly Expense[], budgets: readonly JourneyBudget[], actualKilometers: number | undefined,
): ExpenseCurrencySummary[] {
  const summaries = new Map<string, ExpenseCurrencySummary>();
  for (const expense of expenses) {
    const summary = summaries.get(expense.currencyCode) ?? { currencyCode: expense.currencyCode, totalMinor: 0, byCategory: {} };
    summary.totalMinor += expense.amountMinor;
    summary.byCategory[expense.category] = (summary.byCategory[expense.category] ?? 0) + expense.amountMinor;
    summaries.set(expense.currencyCode, summary);
  }
  for (const budget of budgets) {
    const summary = summaries.get(budget.currencyCode) ?? { currencyCode: budget.currencyCode, totalMinor: 0, byCategory: {} };
    summary.budgetMinor = budget.budgetMinor;
    summary.remainingMinor = budget.budgetMinor - summary.totalMinor;
    summaries.set(budget.currencyCode, summary);
  }
  if (actualKilometers !== undefined && actualKilometers > 0) {
    for (const summary of summaries.values()) summary.costPerKilometer = summary.totalMinor / (10 ** currencyExponent(summary.currencyCode)) / actualKilometers;
  }
  return [...summaries.values()].sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));
}

export function summarizeExpensesByDay(expenses: readonly Expense[]): Map<string, Partial<Record<string, number>>> {
  const totals = new Map<string, Partial<Record<string, number>>>();
  for (const expense of expenses) {
    const day = totals.get(expense.spentOn) ?? {};
    day[expense.currencyCode] = (day[expense.currencyCode] ?? 0) + expense.amountMinor;
    totals.set(expense.spentOn, day);
  }
  return totals;
}
