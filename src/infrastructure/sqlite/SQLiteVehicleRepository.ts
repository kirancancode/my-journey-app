import type { FuelRecord, MaintenanceRecord, OdometerRecord, Vehicle, ValidatedVehicleDraft } from '../../domain/vehicle.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface VehicleRepository {
  listVehicles(includeArchived?: boolean): Promise<Vehicle[]>;
  getVehicle(id: string): Promise<Vehicle | undefined>;
  createVehicle(vehicle: Vehicle): Promise<void>;
  updateVehicle(id: string, fields: ValidatedVehicleDraft, updatedAt: string): Promise<boolean>;
  setArchived(id: string, archived: boolean, updatedAt: string): Promise<boolean>;
  listOdometer(vehicleId: string): Promise<OdometerRecord[]>;
  addOdometer(record: OdometerRecord): Promise<void>;
  listFuel(vehicleId: string): Promise<FuelRecord[]>;
  addFuel(record: FuelRecord): Promise<void>;
  listMaintenance(vehicleId: string): Promise<MaintenanceRecord[]>;
  addMaintenance(record: MaintenanceRecord): Promise<void>;
  associateJourney(journeyId: string, vehicleId: string | null): Promise<boolean>;
  journeyKilometers(vehicleId: string): Promise<number>;
}

interface VehicleRow { id: string; name: string; mode: Vehicle['mode']; make: string | null; model: string | null; identifier: string | null; is_archived: number; created_at: string; updated_at: string }
interface OdometerRow { id: string; vehicle_id: string; journey_id: string | null; recorded_on: string; recorded_time: string | null; kilometers: number; created_at: string }
interface FuelRow { id: string; vehicle_id: string; journey_id: string | null; recorded_on: string; recorded_time: string | null; odometer_km: number; liters: number; amount_minor: number; currency_code: string; created_at: string }
interface MaintenanceRow { id: string; vehicle_id: string; journey_id: string | null; serviced_on: string; serviced_time: string | null; description: string; odometer_km: number | null; amount_minor: number | null; currency_code: string | null; created_at: string }

export class SQLiteVehicleRepository implements VehicleRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) { this.database = database; }

  async listVehicles(includeArchived = false): Promise<Vehicle[]> {
    const rows = await this.database.getAllAsync<VehicleRow>(
      `SELECT id, name, mode, make, model, identifier, is_archived, created_at, updated_at FROM vehicles ${includeArchived ? '' : 'WHERE is_archived = 0'} ORDER BY is_archived ASC, name COLLATE NOCASE, id;`,
    );
    return rows.map(mapVehicle);
  }

  async getVehicle(id: string): Promise<Vehicle | undefined> {
    const row = await this.database.getFirstAsync<VehicleRow>(
      'SELECT id, name, mode, make, model, identifier, is_archived, created_at, updated_at FROM vehicles WHERE id = ?;', id,
    );
    return row ? mapVehicle(row) : undefined;
  }

  async createVehicle(vehicle: Vehicle): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO vehicles (id, name, mode, make, model, identifier, is_archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      vehicle.id, vehicle.name, vehicle.mode, vehicle.make ?? null, vehicle.model ?? null, vehicle.identifier ?? null,
      vehicle.archived ? 1 : 0, vehicle.createdAt, vehicle.updatedAt,
    );
  }

  async updateVehicle(id: string, fields: ValidatedVehicleDraft, updatedAt: string): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE vehicles SET name = ?, mode = ?, make = ?, model = ?, identifier = ?, updated_at = ? WHERE id = ? AND is_archived = 0;`,
      fields.name, fields.mode, fields.make ?? null, fields.model ?? null, fields.identifier ?? null, updatedAt, id,
    );
    return result.changes === 1;
  }

  async setArchived(id: string, archived: boolean, updatedAt: string): Promise<boolean> {
    const result = await this.database.runAsync('UPDATE vehicles SET is_archived = ?, updated_at = ? WHERE id = ?;', archived ? 1 : 0, updatedAt, id);
    return result.changes === 1;
  }

  async listOdometer(vehicleId: string): Promise<OdometerRecord[]> {
    const rows = await this.database.getAllAsync<OdometerRow>(
      `SELECT id, vehicle_id, journey_id, recorded_on, recorded_time, kilometers, created_at FROM odometer_records WHERE vehicle_id = ? ORDER BY recorded_on, recorded_time, created_at, id;`, vehicleId,
    );
    return rows.map((row) => ({ id: row.id, vehicleId: row.vehicle_id, ...(row.journey_id ? { journeyId: row.journey_id } : {}), recordedOn: row.recorded_on, ...(row.recorded_time ? { recordedTime: row.recorded_time } : {}), kilometers: row.kilometers, createdAt: row.created_at }));
  }

  async addOdometer(record: OdometerRecord): Promise<void> {
    await this.database.runAsync(
      'INSERT INTO odometer_records (id, vehicle_id, journey_id, recorded_on, recorded_time, kilometers, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
      record.id, record.vehicleId, record.journeyId ?? null, record.recordedOn, record.recordedTime ?? null, record.kilometers, record.createdAt,
    );
  }

  async listFuel(vehicleId: string): Promise<FuelRecord[]> {
    const rows = await this.database.getAllAsync<FuelRow>(
      `SELECT id, vehicle_id, journey_id, recorded_on, recorded_time, odometer_km, liters, amount_minor, currency_code, created_at FROM fuel_records WHERE vehicle_id = ? ORDER BY recorded_on, recorded_time, created_at, id;`, vehicleId,
    );
    return rows.map((row) => ({ id: row.id, vehicleId: row.vehicle_id, ...(row.journey_id ? { journeyId: row.journey_id } : {}), recordedOn: row.recorded_on, ...(row.recorded_time ? { recordedTime: row.recorded_time } : {}), odometerKm: row.odometer_km, liters: row.liters, amountMinor: row.amount_minor, currencyCode: row.currency_code, createdAt: row.created_at }));
  }

  async addFuel(record: FuelRecord): Promise<void> {
    await this.database.runAsync(
      'INSERT INTO fuel_records (id, vehicle_id, journey_id, recorded_on, recorded_time, odometer_km, liters, amount_minor, currency_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
      record.id, record.vehicleId, record.journeyId ?? null, record.recordedOn, record.recordedTime ?? null, record.odometerKm, record.liters, record.amountMinor, record.currencyCode, record.createdAt,
    );
  }

  async listMaintenance(vehicleId: string): Promise<MaintenanceRecord[]> {
    const rows = await this.database.getAllAsync<MaintenanceRow>(
      `SELECT id, vehicle_id, journey_id, serviced_on, serviced_time, description, odometer_km, amount_minor, currency_code, created_at FROM maintenance_records WHERE vehicle_id = ? ORDER BY serviced_on, serviced_time, created_at, id;`, vehicleId,
    );
    return rows.map((row) => ({ id: row.id, vehicleId: row.vehicle_id, ...(row.journey_id ? { journeyId: row.journey_id } : {}), servicedOn: row.serviced_on, ...(row.serviced_time ? { servicedTime: row.serviced_time } : {}), description: row.description, ...(row.odometer_km != null ? { odometerKm: row.odometer_km } : {}), ...(row.amount_minor != null ? { amountMinor: row.amount_minor } : {}), ...(row.currency_code ? { currencyCode: row.currency_code } : {}), createdAt: row.created_at }));
  }

  async addMaintenance(record: MaintenanceRecord): Promise<void> {
    await this.database.runAsync(
      'INSERT INTO maintenance_records (id, vehicle_id, journey_id, serviced_on, serviced_time, description, odometer_km, amount_minor, currency_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
      record.id, record.vehicleId, record.journeyId ?? null, record.servicedOn, record.servicedTime ?? null, record.description, record.odometerKm ?? null, record.amountMinor ?? null, record.currencyCode ?? null, record.createdAt,
    );
  }

  async associateJourney(journeyId: string, vehicleId: string | null): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE journeys SET vehicle_id = ? WHERE id = ? AND lifecycle != 'archived'${vehicleId ? ' AND EXISTS (SELECT 1 FROM vehicles WHERE id = ? AND is_archived = 0)' : ''};`,
      ...(vehicleId ? [vehicleId, journeyId, vehicleId] : [null, journeyId]),
    );
    return result.changes === 1;
  }

  async journeyKilometers(vehicleId: string): Promise<number> {
    const row = await this.database.getFirstAsync<{ kilometers: number | null }>(
      `SELECT SUM(jd.actual_km) AS kilometers
       FROM journeys j JOIN journey_days jd ON jd.journey_id = j.id
       WHERE j.vehicle_id = ?;`, vehicleId,
    );
    return row?.kilometers ?? 0;
  }
}

function mapVehicle(row: VehicleRow): Vehicle {
  return { id: row.id, name: row.name, mode: row.mode, ...(row.make ? { make: row.make } : {}), ...(row.model ? { model: row.model } : {}), ...(row.identifier ? { identifier: row.identifier } : {}), archived: row.is_archived === 1, createdAt: row.created_at, updatedAt: row.updated_at };
}
