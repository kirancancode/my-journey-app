import type {
  ItineraryItem,
  ItineraryItemKind,
  JourneyDay,
  ValidatedItineraryItemInput,
  ValidatedJourneyDayInput,
} from '../../domain/itinerary';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface ItineraryRepository {
  listDays(journeyId: string): Promise<JourneyDay[]>;
  createDay(day: JourneyDay): Promise<void>;
  updateDay(day: JourneyDay): Promise<boolean>;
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

export class SQLiteItineraryRepository implements ItineraryRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) {
    this.database = database;
  }

  async listDays(journeyId: string): Promise<JourneyDay[]> {
    const rows = await this.database.getAllAsync<JourneyDayRow>(
      `SELECT id, journey_id, day_number, travel_date, start_destination, end_destination,
              planned_km, actual_km, created_at, updated_at
       FROM journey_days
       WHERE journey_id = ?
       ORDER BY travel_date ASC, day_number ASC;`,
      journeyId,
    );
    return rows.map(mapDay);
  }

  async createDay(day: JourneyDay): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO journey_days
        (id, journey_id, day_number, travel_date, start_destination, end_destination,
         planned_km, actual_km, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      day.id,
      day.journeyId,
      day.dayNumber,
      day.travelDate,
      day.startDestination ?? null,
      day.endDestination ?? null,
      day.plannedKilometers ?? null,
      day.actualKilometers ?? null,
      day.createdAt,
      day.updatedAt,
    );
  }

  async updateDay(day: JourneyDay): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE journey_days
       SET day_number = ?, travel_date = ?, start_destination = ?, end_destination = ?,
           planned_km = ?, actual_km = ?, updated_at = ?
       WHERE id = ? AND journey_id = ?;`,
      day.dayNumber,
      day.travelDate,
      day.startDestination ?? null,
      day.endDestination ?? null,
      day.plannedKilometers ?? null,
      day.actualKilometers ?? null,
      day.updatedAt,
      day.id,
      day.journeyId,
    );
    return result.changes === 1;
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
