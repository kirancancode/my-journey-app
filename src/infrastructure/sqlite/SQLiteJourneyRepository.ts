import type { JourneyRepository } from '../../application/journeys';
import type { JourneyLifecycle, JourneySummary, TravelMode, ValidatedJourneyDraft } from '../../domain/journey';
import type { SQLiteDatabase } from 'expo-sqlite';

interface JourneyRow {
  id: string;
  title: string;
  mode: TravelMode;
  description: string | null;
  lifecycle: JourneyLifecycle;
  created_at: string;
  planned_start_date: string | null;
  vehicle_id: string | null;
}

export class SQLiteJourneyRepository implements JourneyRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) {
    this.database = database;
  }

  async create(journey: JourneySummary): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO journeys
        (id, title, mode, description, lifecycle, created_at, planned_start_date)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      journey.id,
      journey.title,
      journey.mode,
      journey.description ?? null,
      journey.lifecycle,
      journey.createdAt,
      journey.plannedStartDate ?? null,
    );
  }

  async delete(id: string): Promise<boolean> {
    let deleted = false;
    await this.database.withTransactionAsync(async () => {
      const result = await this.database.runAsync('DELETE FROM journeys WHERE id = ?;', id);
      deleted = result.changes === 1;
    });
    return deleted;
  }

  async list(): Promise<JourneySummary[]> {
    const rows = await this.database.getAllAsync<JourneyRow>(
      `SELECT id, title, mode, description, lifecycle, created_at, planned_start_date, vehicle_id
       FROM journeys
       ORDER BY created_at DESC, id DESC;`,
    );

    return rows.map(mapJourneyRow);
  }

  async getById(id: string): Promise<JourneySummary | undefined> {
    const row = await this.database.getFirstAsync<JourneyRow>(
      `SELECT id, title, mode, description, lifecycle, created_at, planned_start_date, vehicle_id
       FROM journeys
       WHERE id = ?;`,
      id,
    );
    return row ? mapJourneyRow(row) : undefined;
  }

  async updateDraft(id: string, fields: ValidatedJourneyDraft): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE journeys
       SET title = ?, mode = ?, description = ?, planned_start_date = ?
       WHERE id = ? AND lifecycle = 'draft';`,
      fields.title,
      fields.mode,
      fields.description ?? null,
      fields.plannedStartDate ?? null,
      id,
    );
    return result.changes === 1;
  }

  async transitionLifecycle(
    id: string,
    expected: JourneyLifecycle,
    next: JourneyLifecycle,
  ): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE journeys
       SET lifecycle = ?
       WHERE id = ? AND lifecycle = ?;`,
      next,
      id,
      expected,
    );
    return result.changes === 1;
  }
}

function mapJourneyRow(row: JourneyRow): JourneySummary {
  return {
    id: row.id,
    title: row.title,
    mode: row.mode,
    lifecycle: row.lifecycle,
    createdAt: row.created_at,
    ...(row.description ? { description: row.description } : {}),
    ...(row.planned_start_date ? { plannedStartDate: row.planned_start_date } : {}),
    ...(row.vehicle_id ? { vehicleId: row.vehicle_id } : {}),
  };
}
