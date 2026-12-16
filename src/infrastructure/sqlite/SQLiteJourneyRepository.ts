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
  planned_start_time: string | null;
  vehicle_id: string | null;
  journey_start_date: string | null;
  journey_start_time: string | null;
  journey_end_date: string | null;
  total_kilometers: number | null;
  total_duration_seconds: number | null;
  vehicle_mode: TravelMode | null;
  vehicle_name: string | null;
}

const JOURNEY_SELECT = `SELECT j.id, j.title, j.mode, j.description, j.lifecycle, j.created_at, j.planned_start_date, j.planned_start_time, j.vehicle_id,
  COALESCE(j.planned_start_date, (SELECT MIN(d.travel_date) FROM journey_days d WHERE d.journey_id = j.id)) AS journey_start_date,
  COALESCE(j.planned_start_time, (SELECT d.travel_time FROM journey_days d WHERE d.journey_id = j.id ORDER BY d.day_number LIMIT 1)) AS journey_start_time,
  CASE WHEN j.planned_start_date IS NOT NULL AND (SELECT MAX(d.day_number) FROM journey_days d WHERE d.journey_id = j.id) IS NOT NULL
    THEN date(j.planned_start_date, '+' || ((SELECT MAX(d.day_number) FROM journey_days d WHERE d.journey_id = j.id) - 1) || ' days')
    ELSE (SELECT MAX(d.travel_date) FROM journey_days d WHERE d.journey_id = j.id) END AS journey_end_date,
  (SELECT SUM(CASE WHEN j.lifecycle = 'completed' THEN COALESCE(d.actual_km, d.planned_km) ELSE COALESCE(d.planned_km, d.actual_km) END)
   FROM journey_days d WHERE d.journey_id = j.id) AS total_kilometers,
  (SELECT SUM(MAX(0, CAST(ROUND((julianday(COALESCE(s.ended_at, s.paused_at, 'now')) - julianday(s.started_at)) * 86400, 3) AS INTEGER) - s.paused_duration_seconds))
   FROM gps_sessions s WHERE s.journey_id = j.id) AS total_duration_seconds,
  v.mode AS vehicle_mode, v.name AS vehicle_name
  FROM journeys j LEFT JOIN vehicles v ON v.id = j.vehicle_id`;

export class SQLiteJourneyRepository implements JourneyRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) {
    this.database = database;
  }

  async create(journey: JourneySummary): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO journeys
        (id, title, mode, description, lifecycle, created_at, planned_start_date, planned_start_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      journey.id,
      journey.title,
      journey.mode,
      journey.description ?? null,
      journey.lifecycle,
      journey.createdAt,
      journey.plannedStartDate ?? null,
      journey.plannedStartTime ?? null,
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
      `${JOURNEY_SELECT} ORDER BY j.created_at DESC, j.id DESC;`,
    );

    return rows.map(mapJourneyRow);
  }

  async getById(id: string): Promise<JourneySummary | undefined> {
    const row = await this.database.getFirstAsync<JourneyRow>(
      `${JOURNEY_SELECT} WHERE j.id = ?;`,
      id,
    );
    return row ? mapJourneyRow(row) : undefined;
  }

  async updateDetails(id: string, expectedLifecycle: JourneyLifecycle, fields: ValidatedJourneyDraft): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE journeys
       SET title = ?, mode = ?, description = ?, planned_start_date = ?, planned_start_time = ?
       WHERE id = ? AND lifecycle = ? AND lifecycle <> 'archived';`,
      fields.title,
      fields.mode,
      fields.description ?? null,
      fields.plannedStartDate ?? null,
      fields.plannedStartTime ?? null,
      id,
      expectedLifecycle,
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
    ...(row.planned_start_time ? { plannedStartTime: row.planned_start_time } : {}),
    ...(row.vehicle_id ? { vehicleId: row.vehicle_id } : {}),
    ...(row.journey_start_date ? { journeyStartDate: row.journey_start_date } : {}),
    ...(row.journey_start_time ? { journeyStartTime: row.journey_start_time } : {}),
    ...(row.journey_end_date ? { journeyEndDate: row.journey_end_date } : {}),
    ...(row.total_kilometers != null ? { totalKilometers: row.total_kilometers } : {}),
    ...(row.total_duration_seconds != null ? { totalDurationSeconds: row.total_duration_seconds } : {}),
    ...(row.vehicle_mode ? { vehicleMode: row.vehicle_mode } : {}),
    ...(row.vehicle_name ? { vehicleName: row.vehicle_name } : {}),
  };
}
