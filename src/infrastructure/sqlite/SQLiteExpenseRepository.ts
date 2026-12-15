import type { Expense, ExpenseDraftInput, JourneyBudget } from '../../domain/expense.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface ExpenseRepository {
  listExpenses(journeyId: string): Promise<Expense[]>;
  listBudgets(journeyId: string): Promise<JourneyBudget[]>;
  createExpense(expense: Expense): Promise<void>;
  updateExpense(expense: Expense): Promise<boolean>;
  deleteExpense(journeyId: string, expenseId: string): Promise<boolean>;
  saveBudget(budget: JourneyBudget): Promise<void>;
  actualKilometers(journeyId: string): Promise<number | undefined>;
}

interface ExpenseRow {
  id: string; journey_id: string; journey_day_id: string | null; journey_day_stop_id: string | null; category: Expense['category']; amount_minor: number;
  currency_code: string; spent_on: string; spent_time: string | null; notes: string | null; receipt_media_id: string | null; created_at: string; updated_at: string;
}

export class SQLiteExpenseRepository implements ExpenseRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) { this.database = database; }

  async listExpenses(journeyId: string): Promise<Expense[]> {
    const rows = await this.database.getAllAsync<ExpenseRow>(
      `SELECT id, journey_id, journey_day_id, journey_day_stop_id, category, amount_minor, currency_code, spent_on, spent_time, notes, receipt_media_id, created_at, updated_at
       FROM expenses WHERE journey_id = ? ORDER BY spent_on DESC, created_at DESC, id DESC;`, journeyId,
    );
    return rows.map(mapExpense);
  }

  async listBudgets(journeyId: string): Promise<JourneyBudget[]> {
    const rows = await this.database.getAllAsync<JourneyBudget>(
      'SELECT journey_id AS journeyId, currency_code AS currencyCode, budget_minor AS budgetMinor, updated_at AS updatedAt FROM journey_budgets WHERE journey_id = ? ORDER BY currency_code;', journeyId,
    );
    return rows.map((row) => ({ journeyId: row.journeyId, currencyCode: row.currencyCode, budgetMinor: row.budgetMinor, updatedAt: row.updatedAt }));
  }

  async createExpense(expense: Expense): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO expenses (id, journey_id, journey_day_id, journey_day_stop_id, category, amount_minor, currency_code, spent_on, spent_time, notes, receipt_media_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      expense.id, expense.journeyId, expense.journeyDayId ?? null, expense.journeyDayStopId ?? null, expense.category, expense.amountMinor, expense.currencyCode,
      expense.spentOn, expense.spentTime ?? null, expense.notes ?? null, expense.receiptMediaId ?? null, expense.createdAt, expense.updatedAt,
    );
  }

  async updateExpense(expense: Expense): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE expenses SET journey_day_id = ?, journey_day_stop_id = ?, category = ?, amount_minor = ?, currency_code = ?, spent_on = ?, spent_time = ?, notes = ?, updated_at = ?
       WHERE journey_id = ? AND id = ?;`,
      expense.journeyDayId ?? null, expense.journeyDayStopId ?? null, expense.category, expense.amountMinor, expense.currencyCode, expense.spentOn,
      expense.spentTime ?? null, expense.notes ?? null, expense.updatedAt, expense.journeyId, expense.id,
    );
    return result.changes === 1;
  }

  async deleteExpense(journeyId: string, expenseId: string): Promise<boolean> {
    const result = await this.database.runAsync('DELETE FROM expenses WHERE journey_id = ? AND id = ?;', journeyId, expenseId);
    return result.changes === 1;
  }

  async saveBudget(budget: JourneyBudget): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO journey_budgets (journey_id, currency_code, budget_minor, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(journey_id, currency_code) DO UPDATE SET budget_minor = excluded.budget_minor, updated_at = excluded.updated_at;`,
      budget.journeyId, budget.currencyCode, budget.budgetMinor, budget.updatedAt,
    );
  }

  async actualKilometers(journeyId: string): Promise<number | undefined> {
    const row = await this.database.getFirstAsync<{ kilometers: number | null }>(
      'SELECT SUM(actual_km) AS kilometers FROM journey_days WHERE journey_id = ?;', journeyId,
    );
    return row?.kilometers ?? undefined;
  }
}

function mapExpense(row: ExpenseRow): Expense {
  return {
    id: row.id, journeyId: row.journey_id, category: row.category, amountMinor: row.amount_minor,
    currencyCode: row.currency_code, spentOn: row.spent_on, ...(row.spent_time ? { spentTime: row.spent_time } : {}), createdAt: row.created_at, updatedAt: row.updated_at,
    ...(row.journey_day_id ? { journeyDayId: row.journey_day_id } : {}), ...(row.journey_day_stop_id ? { journeyDayStopId: row.journey_day_stop_id } : {}),
    ...(row.notes ? { notes: row.notes } : {}), ...(row.receipt_media_id ? { receiptMediaId: row.receipt_media_id } : {}),
  };
}
