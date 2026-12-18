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
  start_location: string | null;
  end_location: string | null;
  started_at: string | null;
  started_latitude: number | null;
  started_longitude: number | null;
  reached_at: string | null;
  reached_latitude: number | null;
  reached_longitude: number | null;
  opening_odometer_km: number | null;
  closing_odometer_km: number | null;
  elapsed_seconds: number | null;
}

interface VehicleOdometerObservation {
  recorded_on: string;
  recorded_time: string | null;
  kilometers: number;
}

const JOURNEY_SELECT = `SELECT j.id, j.title, j.mode, j.description, j.lifecycle, j.created_at, j.planned_start_date, j.planned_start_time, j.vehicle_id,
  j.start_location, j.end_location, j.started_at, j.started_latitude, j.started_longitude, j.reached_at, j.reached_latitude, j.reached_longitude, j.opening_odometer_km, j.closing_odometer_km,
  COALESCE(j.planned_start_date, (SELECT MIN(d.travel_date) FROM journey_days d WHERE d.journey_id = j.id)) AS journey_start_date,
  COALESCE(j.planned_start_time, (SELECT d.travel_time FROM journey_days d WHERE d.journey_id = j.id ORDER BY d.day_number LIMIT 1)) AS journey_start_time,
  CASE WHEN j.planned_start_date IS NOT NULL AND (SELECT MAX(d.day_number) FROM journey_days d WHERE d.journey_id = j.id) IS NOT NULL
    THEN date(j.planned_start_date, '+' || ((SELECT MAX(d.day_number) FROM journey_days d WHERE d.journey_id = j.id) - 1) || ' days')
    ELSE (SELECT MAX(d.travel_date) FROM journey_days d WHERE d.journey_id = j.id) END AS journey_end_date,
  (SELECT SUM(CASE WHEN j.lifecycle = 'completed' THEN COALESCE(d.actual_km, d.planned_km) ELSE COALESCE(d.planned_km, d.actual_km) END)
   FROM journey_days d WHERE d.journey_id = j.id) AS total_kilometers,
  (SELECT SUM(MAX(0, CAST(ROUND((julianday(COALESCE(s.ended_at, s.paused_at, 'now')) - julianday(s.started_at)) * 86400, 3) AS INTEGER) - s.paused_duration_seconds))
   FROM gps_sessions s WHERE s.journey_id = j.id) AS total_duration_seconds,
  CASE WHEN j.started_at IS NOT NULL AND j.reached_at IS NOT NULL AND julianday(j.reached_at) >= julianday(j.started_at)
    THEN CAST(ROUND((julianday(j.reached_at) - julianday(j.started_at)) * 86400) AS INTEGER) END AS elapsed_seconds,
  v.mode AS vehicle_mode, v.name AS vehicle_name
  FROM journeys j LEFT JOIN vehicles v ON v.id = j.vehicle_id`;

export class SQLiteJourneyRepository implements JourneyRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) {
    this.database = database;
  }

  async create(journey: JourneySummary): Promise<void> {
    const result = await this.database.runAsync(
      `INSERT INTO journeys
        (id, title, mode, description, lifecycle, created_at, planned_start_date, planned_start_time, vehicle_id, start_location, end_location)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE ? IS NULL OR EXISTS (SELECT 1 FROM vehicles WHERE id = ? AND is_archived = 0);`,
      journey.id,
      journey.title,
      journey.mode,
      journey.description ?? null,
      journey.lifecycle,
      journey.createdAt,
      journey.plannedStartDate ?? null,
      journey.plannedStartTime ?? null,
      journey.vehicleId ?? null,
      journey.startLocation ?? null,
      journey.endLocation ?? journey.startLocation ?? null,
      journey.vehicleId ?? null,
      journey.vehicleId ?? null,
    );
    if (result.changes !== 1) throw new Error('The selected vehicle is unavailable.');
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
    const changeVehicle = fields.vehicleId !== undefined;
    let updated = false;
    await this.database.withTransactionAsync(async () => {
    const before = await this.database.getFirstAsync<{ start_location: string | null; end_location: string | null }>(
      'SELECT start_location, end_location FROM journeys WHERE id = ?;', id,
    );
    const result = await this.database.runAsync(
      `UPDATE journeys
       SET title = ?, mode = ?, description = ?, planned_start_date = ?, planned_start_time = ?,
           vehicle_id = CASE WHEN ? THEN ? ELSE vehicle_id END,
           start_location = ?, end_location = ?,
           started_at = CASE WHEN start_location IS NOT ? THEN NULL ELSE started_at END,
           started_latitude = CASE WHEN start_location IS NOT ? THEN NULL ELSE started_latitude END,
           started_longitude = CASE WHEN start_location IS NOT ? THEN NULL ELSE started_longitude END,
           opening_odometer_km = CASE WHEN start_location IS NOT ? THEN NULL ELSE opening_odometer_km END,
           reached_at = CASE WHEN end_location IS NOT ? THEN NULL ELSE reached_at END,
           reached_latitude = CASE WHEN end_location IS NOT ? THEN NULL ELSE reached_latitude END,
           reached_longitude = CASE WHEN end_location IS NOT ? THEN NULL ELSE reached_longitude END,
           closing_odometer_km = CASE WHEN end_location IS NOT ? THEN NULL ELSE closing_odometer_km END
       WHERE id = ? AND lifecycle = ? AND lifecycle <> 'archived'
         AND (? = 0 OR ? IS NULL OR vehicle_id = ? OR EXISTS
           (SELECT 1 FROM vehicles WHERE id = ? AND is_archived = 0))
         AND (? = 0 OR vehicle_id IS ? OR (
           NOT EXISTS (SELECT 1 FROM odometer_records WHERE journey_id = journeys.id)
           AND NOT EXISTS (SELECT 1 FROM fuel_records WHERE journey_id = journeys.id)
           AND NOT EXISTS (SELECT 1 FROM maintenance_records WHERE journey_id = journeys.id)
           AND NOT EXISTS (SELECT 1 FROM vehicle_accessories WHERE journey_id = journeys.id)));`,
      fields.title,
      fields.mode,
      fields.description ?? null,
      fields.plannedStartDate ?? null,
      fields.plannedStartTime ?? null,
      changeVehicle ? 1 : 0,
      fields.vehicleId ?? null,
      fields.startLocation ?? null,
      fields.endLocation ?? fields.startLocation ?? null,
      fields.startLocation ?? null,
      fields.startLocation ?? null,
      fields.startLocation ?? null,
      fields.startLocation ?? null,
      fields.endLocation ?? fields.startLocation ?? null,
      fields.endLocation ?? fields.startLocation ?? null,
      fields.endLocation ?? fields.startLocation ?? null,
      fields.endLocation ?? fields.startLocation ?? null,
      id,
      expectedLifecycle,
      changeVehicle ? 1 : 0,
      fields.vehicleId ?? null,
      fields.vehicleId ?? null,
      fields.vehicleId ?? null,
      changeVehicle ? 1 : 0,
      fields.vehicleId ?? null,
    );
    updated = result.changes === 1;
    if (updated && before && before.start_location !== (fields.startLocation ?? null)) {
      await this.database.runAsync("DELETE FROM odometer_records WHERE journey_id = ? AND event_type = 'journey_start';", id);
    }
    if (updated && before && before.end_location !== (fields.endLocation ?? fields.startLocation ?? null)) {
      await this.database.runAsync("DELETE FROM odometer_records WHERE journey_id = ? AND event_type = 'journey_end';", id);
    }
    });
    return updated;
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

  async recordEndpointEvent(
    id: string,
    endpoint: 'start' | 'end',
    timestamp: string,
    coordinates?: { latitude: number; longitude: number },
    odometerKm?: number,
    localDateTime?: { date: string; time: string },
  ): Promise<'updated' | 'not-found' | 'invalid'> {
    let outcome: 'updated' | 'not-found' | 'invalid' = 'not-found';
    await this.database.withTransactionAsync(async () => {
      const current = await this.database.getFirstAsync<{
        lifecycle: JourneyLifecycle;
        vehicle_id: string | null;
        started_at: string | null;
        reached_at: string | null;
        opening_odometer_km: number | null;
        closing_odometer_km: number | null;
      }>('SELECT lifecycle, vehicle_id, started_at, reached_at, opening_odometer_km, closing_odometer_km FROM journeys WHERE id = ?;', id);
      if (!current) return;
      if (current.lifecycle === 'archived' || (odometerKm !== undefined && !current.vehicle_id)) {
        outcome = 'invalid';
        return;
      }
      if (endpoint === 'start') {
        if (!current.started_at && !['draft', 'planned', 'ongoing', 'completed'].includes(current.lifecycle)) {
          outcome = 'invalid';
          return;
        }
        if (current.reached_at && Date.parse(timestamp) > Date.parse(current.reached_at)) {
          outcome = 'invalid';
          return;
        }
        if (odometerKm !== undefined && current.closing_odometer_km != null && odometerKm > current.closing_odometer_km) {
          outcome = 'invalid';
          return;
        }
      } else {
        if (!current.started_at || !['ongoing', 'completed'].includes(current.lifecycle)
          || Date.parse(timestamp) < Date.parse(current.started_at)
          || (odometerKm !== undefined && current.opening_odometer_km != null && odometerKm < current.opening_odometer_km)) {
          outcome = 'invalid';
          return;
        }
      }
      const isStart = endpoint === 'start';
      const eventType = isStart ? 'journey_start' : 'journey_end';
      const date = localDateTime?.date ?? timestamp.slice(0, 10);
      const time = localDateTime?.time ?? timestamp.slice(11, 16);
      const currentOdometerKm = isStart ? current.opening_odometer_km : current.closing_odometer_km;
      const effectiveOdometerKm = odometerKm ?? currentOdometerKm;
      if (effectiveOdometerKm != null && current.vehicle_id) {
        const vehicle = await this.database.getFirstAsync<{ is_archived: number }>(
          'SELECT is_archived FROM vehicles WHERE id = ?;',
          current.vehicle_id,
        );
        if (!vehicle || vehicle.is_archived !== 0) {
          outcome = 'invalid';
          return;
        }
        const observations = await this.database.getAllAsync<VehicleOdometerObservation>(
          `SELECT recorded_on, recorded_time, kilometers FROM odometer_records
             WHERE vehicle_id = ? AND NOT (journey_id IS ? AND event_type = ?)
           UNION ALL
           SELECT recorded_on, recorded_time, odometer_km AS kilometers FROM fuel_records WHERE vehicle_id = ?
           UNION ALL
           SELECT serviced_on AS recorded_on, serviced_time AS recorded_time, odometer_km AS kilometers
             FROM maintenance_records WHERE vehicle_id = ? AND odometer_km IS NOT NULL;`,
          current.vehicle_id, id, eventType, current.vehicle_id, current.vehicle_id,
        );
        const orderedObservations = observations.sort((left, right) =>
          left.recorded_on.localeCompare(right.recorded_on)
          || (left.recorded_time ?? '').localeCompare(right.recorded_time ?? ''));
        const compareWithEventTime = (item: VehicleOdometerObservation) =>
          item.recorded_on.localeCompare(date)
          || (item.recorded_time ?? '').localeCompare(time);
        const previous = orderedObservations.filter((item) => compareWithEventTime(item) <= 0).at(-1);
        const next = orderedObservations.find((item) => compareWithEventTime(item) > 0);
        if ((previous && effectiveOdometerKm < previous.kilometers)
          || (next && effectiveOdometerKm > next.kilometers)) {
          outcome = 'invalid';
          return;
        }
      }
      const lifecycle = isStart && !current.started_at && !current.reached_at && ['draft', 'planned', 'completed'].includes(current.lifecycle)
        ? 'ongoing'
        : !isStart && current.lifecycle === 'ongoing' ? 'completed' : current.lifecycle;
      await this.database.runAsync(
        `UPDATE journeys SET lifecycle = ?, ${isStart ? 'started_at' : 'reached_at'} = ?,
          ${isStart ? 'started_latitude' : 'reached_latitude'} = COALESCE(?, ${isStart ? 'started_latitude' : 'reached_latitude'}),
          ${isStart ? 'started_longitude' : 'reached_longitude'} = COALESCE(?, ${isStart ? 'started_longitude' : 'reached_longitude'}),
          ${isStart ? 'opening_odometer_km' : 'closing_odometer_km'} = ?
         WHERE id = ?;`,
        lifecycle, timestamp, coordinates?.latitude ?? null, coordinates?.longitude ?? null, effectiveOdometerKm, id,
      );
      if (effectiveOdometerKm != null && current.vehicle_id) {
        await this.database.runAsync(
          `INSERT INTO odometer_records (id, vehicle_id, journey_id, recorded_on, recorded_time, kilometers, created_at, event_type)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(journey_id, event_type) WHERE journey_id IS NOT NULL AND event_type IN ('journey_start', 'journey_end')
           DO UPDATE SET recorded_on = excluded.recorded_on, recorded_time = excluded.recorded_time, kilometers = excluded.kilometers, created_at = excluded.created_at;`,
          `odo_${id}_${eventType}`, current.vehicle_id, id, date, time, effectiveOdometerKm, timestamp, eventType,
        );
      }
      outcome = 'updated';
    });
    return outcome;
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
    ...(row.start_location ? { startLocation: row.start_location } : {}),
    ...(row.end_location ? { endLocation: row.end_location } : {}),
    ...(row.started_at ? { startedAt: row.started_at } : {}),
    ...(row.reached_at ? { reachedAt: row.reached_at } : {}),
    ...(row.started_latitude != null ? { startedLatitude: row.started_latitude } : {}),
    ...(row.started_longitude != null ? { startedLongitude: row.started_longitude } : {}),
    ...(row.reached_latitude != null ? { reachedLatitude: row.reached_latitude } : {}),
    ...(row.reached_longitude != null ? { reachedLongitude: row.reached_longitude } : {}),
    ...(row.opening_odometer_km != null ? { openingOdometerKm: row.opening_odometer_km } : {}),
    ...(row.closing_odometer_km != null ? { closingOdometerKm: row.closing_odometer_km } : {}),
    ...(row.elapsed_seconds != null ? { elapsedSeconds: row.elapsed_seconds } : {}),
  };
}
