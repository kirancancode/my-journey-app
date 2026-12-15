import type {
  ItineraryItem,
  ItineraryItemKind,
  JourneyDay,
  JourneyDayStop,
  JourneyDayStopStatus,
  ValidatedItineraryItemInput,
  ValidatedJourneyDayInput,
} from '../../domain/itinerary';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface ItineraryRepository {
  listDays(journeyId: string): Promise<JourneyDay[]>;
  listStops(journeyDayId: string): Promise<JourneyDayStop[]>;
  updateStopProgress(journeyDayId: string, stopId: string, status: JourneyDayStopStatus, timestamp: string, coordinates?: { latitude: number; longitude: number }): Promise<boolean>;
  updateStopDetails(journeyDayId: string, stopId: string, notes: string, updatedAt: string): Promise<boolean>;
  updateStopContent(journeyDayId: string, stopId: string, placeName: string, notes: string, updatedAt: string): Promise<boolean>;
  updateStopPlaceName(journeyDayId: string, stopId: string, placeName: string, updatedAt: string): Promise<boolean>;
  addDetour(journeyDayId: string, stop: JourneyDayStop): Promise<void>;
  addNextStop(journeyDayId: string, currentStopId: string, stop: JourneyDayStop): Promise<void>;
  deleteStop(journeyDayId: string, stopId: string): Promise<boolean>;
  createDay(day: JourneyDay, stops?: JourneyDayStop[]): Promise<void>;
  updateDay(day: JourneyDay, stops?: JourneyDayStop[]): Promise<boolean>;
  deleteDay(journeyId: string, dayId: string): Promise<boolean>;
  listItems(journeyDayId: string): Promise<ItineraryItem[]>;
  nextItemPosition(journeyDayId: string): Promise<number>;
  createItem(item: ItineraryItem): Promise<void>;
  updateItem(item: ItineraryItem): Promise<boolean>;
  deleteItem(journeyDayId: string, itemId: string): Promise<boolean>;
}

interface JourneyDayRow {
  id: string;
  journey_id: string;
  day_number: number;
  travel_date: string;
  travel_time: string | null;
  start_destination: string | null;
  end_destination: string | null;
  planned_km: number | null;
  actual_km: number | null;
  created_at: string;
  updated_at: string;
}

interface ItineraryItemRow {
  id: string;
  journey_day_id: string;
  position: number;
  kind: ItineraryItemKind;
  title: string;
  details: string | null;
  place_name: string | null;
  planned_start_time: string | null;
  planned_end_time: string | null;
  created_at: string;
  updated_at: string;
}
interface JourneyDayStopRow { id: string; journey_day_id: string; position: number; place_name: string; notes: string | null; status: JourneyDayStopStatus; stop_type: 'planned' | 'detour'; arrived_at: string | null; departed_at: string | null; arrived_latitude: number | null; arrived_longitude: number | null; completed_latitude: number | null; completed_longitude: number | null; created_at: string; updated_at: string }

export class SQLiteItineraryRepository implements ItineraryRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) {
    this.database = database;
  }

  async listDays(journeyId: string): Promise<JourneyDay[]> {
    const rows = await this.database.getAllAsync<JourneyDayRow>(
      `SELECT id, journey_id, day_number, travel_date, travel_time, start_destination, end_destination,
              planned_km, actual_km, created_at, updated_at
       FROM journey_days
       WHERE journey_id = ?
       ORDER BY travel_date ASC, day_number ASC;`,
      journeyId,
    );
    return rows.map(mapDay);
  }

  async listStops(journeyDayId: string): Promise<JourneyDayStop[]> {
    const rows = await this.database.getAllAsync<JourneyDayStopRow>(
      'SELECT id, journey_day_id, position, place_name, notes, status, stop_type, arrived_at, departed_at, arrived_latitude, arrived_longitude, completed_latitude, completed_longitude, created_at, updated_at FROM journey_day_stops WHERE journey_day_id = ? ORDER BY position ASC;', journeyDayId,
    );
    return rows.map((row) => ({ id: row.id, journeyDayId: row.journey_day_id, position: row.position, placeName: row.place_name, ...(row.notes ? { notes: row.notes } : {}), status: row.status, isDetour: row.stop_type === 'detour', ...(row.arrived_at ? { arrivedAt: row.arrived_at } : {}), ...(row.departed_at ? { departedAt: row.departed_at } : {}), ...(row.arrived_latitude != null ? { arrivedLatitude: row.arrived_latitude } : {}), ...(row.arrived_longitude != null ? { arrivedLongitude: row.arrived_longitude } : {}), ...(row.completed_latitude != null ? { completedLatitude: row.completed_latitude } : {}), ...(row.completed_longitude != null ? { completedLongitude: row.completed_longitude } : {}), createdAt: row.created_at, updatedAt: row.updated_at }));
  }

  async updateStopProgress(journeyDayId: string, stopId: string, status: JourneyDayStopStatus, timestamp: string, coordinates?: { latitude: number; longitude: number }): Promise<boolean> {
    let changed = false;
    await this.database.withTransactionAsync(async () => {
      if (status === 'ongoing') {
        const otherOngoing = await this.database.getFirstAsync<{ id: string }>("SELECT id FROM journey_day_stops WHERE journey_day_id = ? AND status = 'ongoing' AND id <> ? LIMIT 1;", journeyDayId, stopId);
        if (otherOngoing) return;
      }
      const result = status === 'ongoing'
        ? await this.database.runAsync("UPDATE journey_day_stops SET status = 'ongoing', arrived_at = COALESCE(arrived_at, ?), arrived_latitude = COALESCE(arrived_latitude, ?), arrived_longitude = COALESCE(arrived_longitude, ?), departed_at = NULL, completed_latitude = NULL, completed_longitude = NULL, updated_at = ? WHERE id = ? AND journey_day_id = ?;", timestamp, coordinates?.latitude ?? null, coordinates?.longitude ?? null, timestamp, stopId, journeyDayId)
        : status === 'completed'
          ? await this.database.runAsync("UPDATE journey_day_stops SET status = 'completed', arrived_at = COALESCE(arrived_at, ?), departed_at = ?, completed_latitude = ?, completed_longitude = ?, updated_at = ? WHERE id = ? AND journey_day_id = ?;", timestamp, timestamp, coordinates?.latitude ?? null, coordinates?.longitude ?? null, timestamp, stopId, journeyDayId)
          : await this.database.runAsync("UPDATE journey_day_stops SET status = 'pending', arrived_at = NULL, arrived_latitude = NULL, arrived_longitude = NULL, departed_at = NULL, completed_latitude = NULL, completed_longitude = NULL, updated_at = ? WHERE id = ? AND journey_day_id = ?;", timestamp, stopId, journeyDayId);
      changed = result.changes === 1;
    });
    return changed;
  }

  async updateStopDetails(journeyDayId: string, stopId: string, notes: string, updatedAt: string): Promise<boolean> {
    const result = await this.database.runAsync('UPDATE journey_day_stops SET notes = ?, updated_at = ? WHERE id = ? AND journey_day_id = ?;', notes.trim() || null, updatedAt, stopId, journeyDayId);
    return result.changes === 1;
  }

  async updateStopContent(journeyDayId: string, stopId: string, placeName: string, notes: string, updatedAt: string): Promise<boolean> {
    const result = await this.database.runAsync('UPDATE journey_day_stops SET place_name = ?, notes = ?, updated_at = ? WHERE id = ? AND journey_day_id = ?;', placeName.trim(), notes.trim() || null, updatedAt, stopId, journeyDayId);
    return result.changes === 1;
  }

  async updateStopPlaceName(journeyDayId: string, stopId: string, placeName: string, updatedAt: string): Promise<boolean> {
    const result = await this.database.runAsync('UPDATE journey_day_stops SET place_name = ?, updated_at = ? WHERE id = ? AND journey_day_id = ?;', placeName.trim(), updatedAt, stopId, journeyDayId);
    return result.changes === 1;
  }

  async addDetour(journeyDayId: string, stop: JourneyDayStop): Promise<void> {
    await this.database.withTransactionAsync(async () => {
      const ongoing = await this.database.getFirstAsync<{ id: string }>("SELECT id FROM journey_day_stops WHERE journey_day_id = ? AND status = 'ongoing' LIMIT 1;", journeyDayId);
      if (ongoing) throw new Error('Complete the current place before adding a detour.');
      const lastCompleted = await this.database.getFirstAsync<{ position: number }>("SELECT MAX(position) AS position FROM journey_day_stops WHERE journey_day_id = ? AND status = 'completed';", journeyDayId);
      const position = lastCompleted?.position == null ? -1 : lastCompleted.position;
      const nextPosition = await this.nextStopPosition(journeyDayId);
      const offset = nextPosition + 1;
      await this.database.runAsync('UPDATE journey_day_stops SET position = position + ? WHERE journey_day_id = ? AND position > ?;', offset, journeyDayId, position);
      await this.database.runAsync('UPDATE journey_day_stops SET position = position - ? + 1 WHERE journey_day_id = ? AND position > ?;', offset, journeyDayId, position + offset);
      await this.insertStop({ ...stop, position: position + 1, isDetour: true, status: 'ongoing', arrivedAt: stop.arrivedAt ?? stop.createdAt });
    });
  }

  async addNextStop(journeyDayId: string, currentStopId: string, stop: JourneyDayStop): Promise<void> {
    await this.database.withTransactionAsync(async () => {
      const current = await this.database.getFirstAsync<{ position: number; status: JourneyDayStopStatus }>('SELECT position, status FROM journey_day_stops WHERE id = ? AND journey_day_id = ?;', currentStopId, journeyDayId);
      if (!current || current.status !== 'ongoing') throw new Error('A next stop can only be queued from an ongoing place.');
      const lastQueued = await this.database.getFirstAsync<{ position: number | null }>("SELECT MAX(position) AS position FROM journey_day_stops WHERE journey_day_id = ? AND stop_type = 'detour' AND position > ?;", journeyDayId, current.position);
      const position = lastQueued?.position == null ? current.position + 1 : lastQueued.position + 1;
      const nextPosition = await this.nextStopPosition(journeyDayId);
      const offset = nextPosition + 1;
      await this.database.runAsync('UPDATE journey_day_stops SET position = position + ? WHERE journey_day_id = ? AND position >= ?;', offset, journeyDayId, position);
      await this.database.runAsync('UPDATE journey_day_stops SET position = position - ? + 1 WHERE journey_day_id = ? AND position >= ?;', offset, journeyDayId, position + offset);
      await this.insertStop({ ...stop, position, isDetour: true, status: 'pending' });
    });
  }

  async deleteStop(journeyDayId: string, stopId: string): Promise<boolean> {
    let deleted = false;
    await this.database.withTransactionAsync(async () => {
      const row = await this.database.getFirstAsync<{ position: number }>('SELECT position FROM journey_day_stops WHERE id = ? AND journey_day_id = ?;', stopId, journeyDayId);
      if (!row) return;
      const nextPosition = await this.nextStopPosition(journeyDayId);
      const offset = nextPosition + 1;
      const result = await this.database.runAsync('DELETE FROM journey_day_stops WHERE id = ? AND journey_day_id = ?;', stopId, journeyDayId);
      if (result.changes !== 1) return;
      await this.database.runAsync('UPDATE journey_day_stops SET position = position + ? WHERE journey_day_id = ? AND position > ?;', offset, journeyDayId, row.position);
      await this.database.runAsync('UPDATE journey_day_stops SET position = position - ? - 1 WHERE journey_day_id = ? AND position > ?;', offset, journeyDayId, row.position + offset);
      deleted = true;
    });
    return deleted;
  }

  private async nextStopPosition(journeyDayId: string): Promise<number> {
    const row = await this.database.getFirstAsync<{ next_position: number }>('SELECT COALESCE(MAX(position) + 1, 0) AS next_position FROM journey_day_stops WHERE journey_day_id = ?;', journeyDayId);
    return row?.next_position ?? 0;
  }

  async createDay(day: JourneyDay, stops?: JourneyDayStop[]): Promise<void> {
    await this.database.withTransactionAsync(async () => {
    await this.database.runAsync(
      `INSERT INTO journey_days
        (id, journey_id, day_number, travel_date, travel_time, start_destination, end_destination,
         planned_km, actual_km, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      day.id,
      day.journeyId,
      day.dayNumber,
      day.travelDate,
      day.travelTime ?? null,
      day.startDestination ?? null,
      day.endDestination ?? null,
      day.plannedKilometers ?? null,
      day.actualKilometers ?? null,
      day.createdAt,
      day.updatedAt,
    );
    if (stops) for (const stop of stops) await this.insertStop(stop);
    });
  }

  async updateDay(day: JourneyDay, stops?: JourneyDayStop[]): Promise<boolean> {
    let changed = false;
    await this.database.withTransactionAsync(async () => {
    const result = await this.database.runAsync(
      `UPDATE journey_days
       SET day_number = ?, travel_date = ?, travel_time = ?, start_destination = ?, end_destination = ?,
           planned_km = ?, actual_km = ?, updated_at = ?
       WHERE id = ? AND journey_id = ?;`,
      day.dayNumber,
      day.travelDate,
      day.travelTime ?? null,
      day.startDestination ?? null,
      day.endDestination ?? null,
      day.plannedKilometers ?? null,
      day.actualKilometers ?? null,
      day.updatedAt,
      day.id,
      day.journeyId,
    );
    changed = result.changes === 1;
    if (changed && stops !== undefined) {
      const retainedIds = stops.flatMap((stop) => stop.id ? [stop.id] : []);
      if (retainedIds.length) {
        const placeholders = retainedIds.map(() => '?').join(',');
        await this.database.runAsync(`DELETE FROM journey_day_stops WHERE journey_day_id = ? AND id NOT IN (${placeholders});`, day.id, ...retainedIds);
      } else await this.database.runAsync('DELETE FROM journey_day_stops WHERE journey_day_id = ?;', day.id);
      if (retainedIds.length) await this.database.runAsync('UPDATE journey_day_stops SET position = position + ? WHERE journey_day_id = ?;', stops.length + retainedIds.length + 1, day.id);
      for (const stop of stops) {
        if (stop.id) await this.database.runAsync("UPDATE journey_day_stops SET position = ?, place_name = ?, stop_type = ?, updated_at = ? WHERE id = ? AND journey_day_id = ?;", stop.position, stop.placeName, stop.isDetour ? 'detour' : 'planned', stop.updatedAt, stop.id, day.id);
        else await this.insertStop(stop);
      }
    }
    });
    return changed;
  }

  private async insertStop(stop: JourneyDayStop): Promise<void> {
    await this.database.runAsync("INSERT INTO journey_day_stops (id, journey_day_id, position, place_name, notes, stop_type, status, arrived_at, departed_at, arrived_latitude, arrived_longitude, completed_latitude, completed_longitude, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);", stop.id, stop.journeyDayId, stop.position, stop.placeName, stop.notes ?? null, stop.isDetour ? 'detour' : 'planned', stop.status, stop.arrivedAt ?? null, stop.departedAt ?? null, stop.arrivedLatitude ?? null, stop.arrivedLongitude ?? null, stop.completedLatitude ?? null, stop.completedLongitude ?? null, stop.createdAt, stop.updatedAt);
  }

  async deleteDay(journeyId: string, dayId: string): Promise<boolean> {
    const result = await this.database.runAsync(
      'DELETE FROM journey_days WHERE id = ? AND journey_id = ?;',
      dayId,
      journeyId,
    );
    return result.changes === 1;
  }

  async listItems(journeyDayId: string): Promise<ItineraryItem[]> {
    const rows = await this.database.getAllAsync<ItineraryItemRow>(
      `SELECT id, journey_day_id, position, kind, title, details, place_name,
              planned_start_time, planned_end_time, created_at, updated_at
       FROM itinerary_items
       WHERE journey_day_id = ?
       ORDER BY position ASC;`,
      journeyDayId,
    );
    return rows.map(mapItem);
  }

  async nextItemPosition(journeyDayId: string): Promise<number> {
    const row = await this.database.getFirstAsync<{ next_position: number }>(
      `SELECT COALESCE(MAX(position) + 1, 0) AS next_position
       FROM itinerary_items WHERE journey_day_id = ?;`,
      journeyDayId,
    );
    return row?.next_position ?? 0;
  }

  async createItem(item: ItineraryItem): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO itinerary_items
        (id, journey_day_id, position, kind, title, details, place_name,
         planned_start_time, planned_end_time, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      item.id,
      item.journeyDayId,
      item.position,
      item.kind,
      item.title,
      item.details ?? null,
      item.placeName ?? null,
      item.plannedStartTime ?? null,
      item.plannedEndTime ?? null,
      item.createdAt,
      item.updatedAt,
    );
  }

  async updateItem(item: ItineraryItem): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE itinerary_items
       SET kind = ?, title = ?, details = ?, place_name = ?,
           planned_start_time = ?, planned_end_time = ?, updated_at = ?
       WHERE id = ? AND journey_day_id = ?;`,
      item.kind,
      item.title,
      item.details ?? null,
      item.placeName ?? null,
      item.plannedStartTime ?? null,
      item.plannedEndTime ?? null,
      item.updatedAt,
      item.id,
      item.journeyDayId,
    );
    return result.changes === 1;
  }

  async deleteItem(journeyDayId: string, itemId: string): Promise<boolean> {
    const result = await this.database.runAsync(
      'DELETE FROM itinerary_items WHERE id = ? AND journey_day_id = ?;',
      itemId,
      journeyDayId,
    );
    return result.changes === 1;
  }
}

function mapDay(row: JourneyDayRow): JourneyDay {
  return {
    id: row.id,
    journeyId: row.journey_id,
    dayNumber: row.day_number,
    travelDate: row.travel_date,
    ...(row.travel_time ? { travelTime: row.travel_time } : {}),
    ...(row.start_destination ? { startDestination: row.start_destination } : {}),
    ...(row.end_destination ? { endDestination: row.end_destination } : {}),
    ...(row.planned_km != null ? { plannedKilometers: row.planned_km } : {}),
    ...(row.actual_km != null ? { actualKilometers: row.actual_km } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapItem(row: ItineraryItemRow): ItineraryItem {
  return {
    id: row.id,
    journeyDayId: row.journey_day_id,
    position: row.position,
    kind: row.kind,
    title: row.title,
    ...(row.details ? { details: row.details } : {}),
    ...(row.place_name ? { placeName: row.place_name } : {}),
    ...(row.planned_start_time ? { plannedStartTime: row.planned_start_time } : {}),
    ...(row.planned_end_time ? { plannedEndTime: row.planned_end_time } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
