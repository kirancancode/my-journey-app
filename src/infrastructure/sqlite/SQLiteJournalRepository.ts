import type { JournalEntry } from '../../domain/journal.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface JournalRepository {
  listEntries(journeyId: string): Promise<JournalEntry[]>;
  createEntry(entry: JournalEntry): Promise<void>;
  updateEntry(entry: JournalEntry): Promise<boolean>;
  deleteEntry(journeyId: string, entryId: string): Promise<boolean>;
}

interface EntryRow { id: string; journey_id: string; journey_day_id: string | null; entry_date: string; entry_time: string | null; title: string | null; body: string; created_at: string; updated_at: string }

export class SQLiteJournalRepository implements JournalRepository {
  private readonly database: SQLiteDatabase;
  constructor(database: SQLiteDatabase) { this.database = database; }

  async listEntries(journeyId: string): Promise<JournalEntry[]> {
    const rows = await this.database.getAllAsync<EntryRow>(
      `SELECT id, journey_id, journey_day_id, entry_date, entry_time, title, body, created_at, updated_at
       FROM journal_entries WHERE journey_id = ? ORDER BY entry_date DESC, created_at DESC, id DESC;`, journeyId,
    );
    return rows.map(mapEntry);
  }

  async createEntry(entry: JournalEntry): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO journal_entries (id, journey_id, journey_day_id, entry_date, entry_time, title, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      entry.id, entry.journeyId, entry.journeyDayId ?? null, entry.entryDate, entry.entryTime ?? null, entry.title ?? null, entry.body, entry.createdAt, entry.updatedAt,
    );
  }

  async updateEntry(entry: JournalEntry): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE journal_entries SET journey_day_id = ?, entry_date = ?, entry_time = ?, title = ?, body = ?, updated_at = ?
       WHERE id = ? AND journey_id = ?;`,
      entry.journeyDayId ?? null, entry.entryDate, entry.entryTime ?? null, entry.title ?? null, entry.body, entry.updatedAt, entry.id, entry.journeyId,
    );
    return result.changes === 1;
  }

  async deleteEntry(journeyId: string, entryId: string): Promise<boolean> {
    const result = await this.database.runAsync('DELETE FROM journal_entries WHERE journey_id = ? AND id = ?;', journeyId, entryId);
    return result.changes === 1;
  }
}

function mapEntry(row: EntryRow): JournalEntry {
  return {
    id: row.id, journeyId: row.journey_id, entryDate: row.entry_date, ...(row.entry_time ? { entryTime: row.entry_time } : {}), body: row.body,
    createdAt: row.created_at, updatedAt: row.updated_at,
    ...(row.journey_day_id ? { journeyDayId: row.journey_day_id } : {}),
    ...(row.title ? { title: row.title } : {}),
  };
}
