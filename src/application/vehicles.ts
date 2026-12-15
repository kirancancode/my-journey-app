import { createLocalId } from '../domain/ids.ts';
import {
  validateFuelRecord,
  validateMaintenance,
  validateOdometer,
  validateVehicleDraft,
  type FuelRecord,
  type MaintenanceRecord,
  type OdometerRecord,
  type Vehicle,
  type VehicleDraftInput,
} from '../domain/vehicle.ts';
import type { VehicleRepository } from '../infrastructure/sqlite/SQLiteVehicleRepository.ts';

export type VehicleOperationResult = { ok: true } | { ok: false; kind: 'validation' | 'not-found' | 'read-only' | 'conflict' | 'persistence'; message?: string };

export async function createVehicle(repository: VehicleRepository, input: VehicleDraftInput): Promise<VehicleOperationResult> {
  const validation = validateVehicleDraft(input);
  if (!validation.value) return { ok: false, kind: 'validation', message: Object.values(validation.errors)[0] };
  const now = new Date().toISOString();
  const vehicle: Vehicle = { id: createLocalId('veh'), ...validation.value, archived: false, createdAt: now, updatedAt: now };
  try { await repository.createVehicle(vehicle); return { ok: true }; }
  catch { return { ok: false, kind: 'persistence', message: 'The vehicle could not be saved.' }; }
}

export async function updateVehicle(repository: VehicleRepository, id: string, input: VehicleDraftInput): Promise<VehicleOperationResult> {
  const validation = validateVehicleDraft(input);
  if (!validation.value) return { ok: false, kind: 'validation', message: Object.values(validation.errors)[0] };
  try { return await repository.updateVehicle(id, validation.value, new Date().toISOString()) ? { ok: true } : { ok: false, kind: 'not-found' }; }
  catch { return { ok: false, kind: 'persistence', message: 'The vehicle could not be updated.' }; }
}

export async function archiveVehicle(repository: VehicleRepository, id: string, archived: boolean): Promise<VehicleOperationResult> {
  try { return await repository.setArchived(id, archived, new Date().toISOString()) ? { ok: true } : { ok: false, kind: 'not-found' }; }
  catch { return { ok: false, kind: 'persistence', message: 'The vehicle status could not be changed.' }; }
}

export async function addVehicleOdometer(repository: VehicleRepository, vehicleId: string, input: { recordedOn: string; recordedTime?: string; kilometers: string }): Promise<VehicleOperationResult> {
  try {
    const vehicle = await repository.getVehicle(vehicleId);
    if (!vehicle) return { ok: false, kind: 'not-found' };
    if (vehicle.archived) return { ok: false, kind: 'read-only' };
    const existing = await vehicleOdometerValues(repository, vehicleId);
    const value = Number(input.kilometers.trim());
    const monotonicError = checkOdometerOrder(existing, input.recordedOn, value);
    if (monotonicError) return { ok: false, kind: 'validation', message: monotonicError };
    const validation = validateOdometer(input);
    if (!validation.value) return { ok: false, kind: 'validation', message: validation.error };
    await repository.addOdometer({ id: createLocalId('odo'), vehicleId, ...validation.value, createdAt: new Date().toISOString() });
    return { ok: true };
  } catch { return { ok: false, kind: 'persistence', message: 'The odometer reading could not be saved.' }; }
}

export async function addVehicleFuel(repository: VehicleRepository, vehicleId: string, input: { recordedOn: string; recordedTime?: string; odometerKm: string; liters: string; amount: string; currencyCode: string }): Promise<VehicleOperationResult> {
  try {
    const vehicle = await repository.getVehicle(vehicleId);
    if (!vehicle) return { ok: false, kind: 'not-found' };
    if (vehicle.archived) return { ok: false, kind: 'read-only' };
    if (vehicle.mode === 'bicycle' || vehicle.mode === 'other') return { ok: false, kind: 'read-only', message: 'Fuel entries are available for motorcycles and cars.' };
    const existing = await vehicleOdometerValues(repository, vehicleId);
    const monotonicError = checkOdometerOrder(existing, input.recordedOn, Number(input.odometerKm.trim()));
    if (monotonicError) return { ok: false, kind: 'validation', message: monotonicError };
    const validation = validateFuelRecord({ ...input });
    if (!validation.value) return { ok: false, kind: 'validation', message: validation.error };
    const record: FuelRecord = { id: createLocalId('fuel'), vehicleId, ...validation.value, createdAt: new Date().toISOString() };
    await repository.addFuel(record);
    return { ok: true };
  } catch { return { ok: false, kind: 'persistence', message: 'The fuel entry could not be saved.' }; }
}

export async function addVehicleMaintenance(repository: VehicleRepository, vehicleId: string, input: { servicedOn: string; servicedTime?: string; description: string; odometerKm?: string; amount?: string; currencyCode?: string }): Promise<VehicleOperationResult> {
  try {
    const vehicle = await repository.getVehicle(vehicleId);
    if (!vehicle) return { ok: false, kind: 'not-found' };
    if (vehicle.archived) return { ok: false, kind: 'read-only' };
    const validation = validateMaintenance(input);
    if (!validation.value) return { ok: false, kind: 'validation', message: validation.error };
    const record: MaintenanceRecord = { id: createLocalId('mnt'), vehicleId, ...validation.value, createdAt: new Date().toISOString() };
    await repository.addMaintenance(record);
    return { ok: true };
  } catch { return { ok: false, kind: 'persistence', message: 'The service entry could not be saved.' }; }
}

export async function linkJourneyVehicle(repository: VehicleRepository, journeyId: string, vehicleId: string | null): Promise<VehicleOperationResult> {
  try { return await repository.associateJourney(journeyId, vehicleId) ? { ok: true } : { ok: false, kind: 'not-found' }; }
  catch { return { ok: false, kind: 'persistence', message: 'The vehicle association could not be saved.' }; }
}

export function vehicleDistanceFromJourneyDays(days: readonly { actualKilometers?: number }[]): number {
  return days.reduce((total, day) => total + (day.actualKilometers ?? 0), 0);
}

async function vehicleOdometerValues(repository: VehicleRepository, vehicleId: string): Promise<{ date: string; km: number }[]> {
  const [odometers, fuels, services] = await Promise.all([
    repository.listOdometer(vehicleId), repository.listFuel(vehicleId), repository.listMaintenance(vehicleId),
  ]);
  return [
    ...odometers.map((entry: OdometerRecord) => ({ date: entry.recordedOn, km: entry.kilometers })),
    ...fuels.map((entry: FuelRecord) => ({ date: entry.recordedOn, km: entry.odometerKm })),
    ...services.flatMap((entry: MaintenanceRecord) => entry.odometerKm === undefined ? [] : [{ date: entry.servicedOn, km: entry.odometerKm }]),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

function checkOdometerOrder(readings: readonly { date: string; km: number }[], date: string, value: number): string | undefined {
  if (!Number.isFinite(value)) return undefined;
  const previous = readings.filter((item) => item.date <= date).at(-1);
  const next = readings.find((item) => item.date > date);
  if (previous && value < previous.km) return 'Odometer cannot be lower than the previous dated reading.';
  if (next && value > next.km) return 'Odometer cannot exceed a later dated reading.';
  return undefined;
}
