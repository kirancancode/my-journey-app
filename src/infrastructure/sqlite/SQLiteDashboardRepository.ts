import type { DashboardRepository } from '../../application/dashboard.ts';
import type { DashboardSnapshot, CurrencyTotal } from '../../domain/dashboard.ts';
import type { JourneyLifecycle, JourneySummary, TravelMode } from '../../domain/journey.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

interface CountRow { journey_count: number }
interface LifecycleRow { lifecycle: JourneyLifecycle; count: number }
interface DistanceRow { kilometers: number | null }
interface DurationRow { session_count: number; seconds: number | null }
interface CurrencyRow { currency_code: string; amount_minor: number }
interface VehicleDistanceRow { vehicleId: string; name: string; kilometers: number; archived: number }
interface JourneyRow { id: string; title: string; mode: TravelMode; description: string | null; lifecycle: JourneyLifecycle; created_at: string; planned_start_date: string | null; vehicle_id: string | null }

export class SQLiteDashboardRepository implements DashboardRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) { this.database = database; }

  async getSnapshot(today: string): Promise<DashboardSnapshot> {
    const [journeyCount, lifecycleRows, distanceRow, durationRow, expenses, upcomingRows, recentRows, vehicleDistances] = await Promise.all([
      this.database.getFirstAsync<CountRow>('SELECT COUNT(*) AS journey_count FROM journeys;'),
      this.database.getAllAsync<LifecycleRow>('SELECT lifecycle, COUNT(*) AS count FROM journeys GROUP BY lifecycle;'),
      this.database.getFirstAsync<DistanceRow>('SELECT SUM(actual_km) AS kilometers FROM journey_days;'),
      this.database.getFirstAsync<DurationRow>(
        `SELECT COUNT(*) AS session_count,
           SUM(MAX(0, CAST(ROUND((julianday(ended_at) - julianday(started_at)) * 86400, 3) AS INTEGER) - paused_duration_seconds)) AS seconds
         FROM gps_sessions WHERE state = 'stopped' AND ended_at IS NOT NULL;`,
      ),
      this.database.getAllAsync<CurrencyRow>('SELECT currency_code, SUM(amount_minor) AS amount_minor FROM expenses GROUP BY currency_code ORDER BY currency_code;'),
      this.database.getAllAsync<JourneyRow>(
        `SELECT id, title, mode, description, lifecycle, created_at, planned_start_date, vehicle_id
         FROM journeys WHERE lifecycle IN ('draft', 'planned') AND planned_start_date >= ?
         ORDER BY planned_start_date ASC, created_at DESC, id DESC;`, today,
      ),
      this.database.getAllAsync<JourneyRow>(
        `SELECT id, title, mode, description, lifecycle, created_at, planned_start_date, vehicle_id
         FROM journeys ORDER BY created_at DESC, id DESC LIMIT 5;`,
      ),
      this.database.getAllAsync<VehicleDistanceRow>(
        `SELECT v.id AS vehicleId, v.name, COALESCE(SUM(d.actual_km), 0) AS kilometers, v.is_archived AS archived
         FROM vehicles v LEFT JOIN journeys j ON j.vehicle_id = v.id
         LEFT JOIN journey_days d ON d.journey_id = j.id
         GROUP BY v.id, v.name, v.is_archived ORDER BY v.is_archived, v.name COLLATE NOCASE;`,
      ),
    ]);
    const lifecycleCounts: Partial<Record<JourneyLifecycle, number>> = {};
    for (const row of lifecycleRows) lifecycleCounts[row.lifecycle] = row.count;
    const expenseTotals: CurrencyTotal[] = expenses.map((row) => ({ currencyCode: row.currency_code, amountMinor: row.amount_minor }));
    return {
      journeyCount: journeyCount?.journey_count ?? 0,
      lifecycleCounts,
      ...(distanceRow?.kilometers != null ? { actualKilometers: distanceRow.kilometers } : {}),
      ...(durationRow && durationRow.session_count > 0 ? { trackedDurationSeconds: durationRow.seconds ?? 0 } : {}),
      expenseTotals,
      upcomingJourneys: upcomingRows.map(mapJourney),
      recentJourneys: recentRows.map(mapJourney),
      vehicleDistances: vehicleDistances.map((row) => ({ vehicleId: row.vehicleId, name: row.name, kilometers: row.kilometers, archived: Boolean(row.archived) })),
    };
  }
}

function mapJourney(row: JourneyRow): JourneySummary {
  return {
    id: row.id, title: row.title, mode: row.mode, lifecycle: row.lifecycle, createdAt: row.created_at,
    ...(row.description ? { description: row.description } : {}),
    ...(row.planned_start_date ? { plannedStartDate: row.planned_start_date } : {}),
    ...(row.vehicle_id ? { vehicleId: row.vehicle_id } : {}),
  };
}
