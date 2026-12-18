import { isIsoCalendarDate } from './journey.ts';
import { parseMajorAmount } from './money.ts';
export { currencyExponent } from './money.ts';

export const VEHICLE_MODES = ['motorcycle', 'car', 'bicycle', 'other'] as const;
export type VehicleMode = (typeof VEHICLE_MODES)[number];

export interface Vehicle {
  id: string;
  name: string;
  mode: VehicleMode;
  make?: string;
  model?: string;
  identifier?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleDraftInput { name: string; mode: string; make?: string; model?: string; identifier?: string }
export interface ValidatedVehicleDraft { name: string; mode: VehicleMode; make?: string; model?: string; identifier?: string }
export type VehicleErrors = Partial<Record<'name' | 'mode' | 'make' | 'model' | 'identifier', string>>;

export interface OdometerRecord {
  id: string; vehicleId: string; journeyId?: string; eventType?: 'manual' | 'journey_start' | 'journey_end'; recordedOn: string; recordedTime?: string; kilometers: number; createdAt: string;
}
export interface FuelRecord {
  id: string; vehicleId: string; journeyId?: string; recordedOn: string; recordedTime?: string; odometerKm: number;
  liters: number; amountMinor: number; currencyCode: string; createdAt: string;
}
export interface MaintenanceRecord {
  id: string; vehicleId: string; journeyId?: string; servicedOn: string; servicedTime?: string; description: string;
  odometerKm?: number; amountMinor?: number; currencyCode?: string; createdAt: string;
}
export interface AccessoryRecord {
  id: string; vehicleId: string; journeyId?: string; purchasedOn: string; purchasedTime?: string; description: string;
  odometerKm?: number; amountMinor?: number; currencyCode?: string; createdAt: string;
}

export function summarizeJourneyFuel(records: readonly FuelRecord[], journeyId: string): { liters: number; spend: Record<string, number> } {
  const spend: Record<string, number> = {};
  let liters = 0;
  for (const record of records) {
    if (record.journeyId !== journeyId) continue;
    liters += record.liters;
    spend[record.currencyCode] = (spend[record.currencyCode] ?? 0) + record.amountMinor;
  }
  return { liters, spend };
}

export function validateVehicleDraft(input: VehicleDraftInput): { value?: ValidatedVehicleDraft; errors: VehicleErrors } {
  const errors: VehicleErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Enter a vehicle name.';
  else if (Array.from(name).length > 120) errors.name = 'Use 120 characters or fewer.';
  if (!VEHICLE_MODES.includes(input.mode as VehicleMode)) errors.mode = 'Choose a vehicle type.';
  const make = clean(input.make), model = clean(input.model), identifier = clean(input.identifier);
  for (const [field, value] of [['make', make], ['model', model], ['identifier', identifier]] as const) {
    if (value && Array.from(value).length > 120) errors[field] = 'Use 120 characters or fewer.';
  }
  if (Object.keys(errors).length) return { errors };
  return { errors, value: { name, mode: input.mode as VehicleMode, ...(make ? { make } : {}), ...(model ? { model } : {}), ...(identifier ? { identifier } : {}) } };
}

export function validateOdometer(input: { recordedOn: string; recordedTime?: string; kilometers: string }, previousKm?: number): { value?: Omit<OdometerRecord, 'id' | 'vehicleId' | 'createdAt'>; error?: string } {
  const kilometers = Number(input.kilometers.trim());
  if (!isIsoCalendarDate(input.recordedOn.trim())) return { error: 'Enter a valid date in YYYY-MM-DD format.' };
  if (!Number.isFinite(kilometers) || kilometers < 0) return { error: 'Enter a non-negative odometer value.' };
  if (previousKm !== undefined && kilometers < previousKm) return { error: 'Odometer cannot be lower than the previous reading.' };
  if (input.recordedTime && !validTime(input.recordedTime)) return { error: 'Enter a valid time in HH:MM format.' };
  return { value: { recordedOn: input.recordedOn.trim(), ...(input.recordedTime ? { recordedTime: input.recordedTime } : {}), kilometers } };
}

export function validateFuelRecord(input: { recordedOn: string; recordedTime?: string; odometerKm: string; liters: string; amount: string; currencyCode: string; previousOdometerKm?: number }): { value?: Omit<FuelRecord, 'id' | 'vehicleId' | 'journeyId' | 'createdAt' | 'amountMinor'> & { amountMinor: number }; error?: string } {
  const odometerKm = Number(input.odometerKm.trim()), liters = Number(input.liters.trim()), amount = Number(input.amount.trim());
  const currencyCode = input.currencyCode.trim().toUpperCase();
  if (!isIsoCalendarDate(input.recordedOn.trim())) return { error: 'Enter a valid date in YYYY-MM-DD format.' };
  if (input.recordedTime && !validTime(input.recordedTime)) return { error: 'Enter a valid time in HH:MM format.' };
  if (!Number.isFinite(odometerKm) || odometerKm < 0) return { error: 'Enter a non-negative odometer value.' };
  if (input.previousOdometerKm !== undefined && odometerKm < input.previousOdometerKm) return { error: 'Odometer cannot be lower than the previous reading.' };
  if (!Number.isFinite(liters) || liters <= 0) return { error: 'Enter a fuel volume greater than zero.' };
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Enter an amount greater than zero.' };
  if (!/^[A-Z]{3}$/.test(currencyCode)) return { error: 'Use a three-letter ISO currency code, such as INR.' };
  const money = parseMajorAmount(input.amount, currencyCode);
  if (money.error || money.minor === undefined) return { error: money.error };
  const amountMinor = money.minor;
  return { value: { recordedOn: input.recordedOn.trim(), ...(input.recordedTime ? { recordedTime: input.recordedTime } : {}), odometerKm, liters, amountMinor, currencyCode } };
}

export function validateMaintenance(input: { servicedOn: string; servicedTime?: string; description: string; odometerKm?: string; amount?: string; currencyCode?: string }): { value?: Omit<MaintenanceRecord, 'id' | 'vehicleId' | 'journeyId' | 'createdAt'>; error?: string } {
  const description = input.description.trim();
  if (!isIsoCalendarDate(input.servicedOn.trim())) return { error: 'Enter a valid service date in YYYY-MM-DD format.' };
  if (input.servicedTime && !validTime(input.servicedTime)) return { error: 'Enter a valid time in HH:MM format.' };
  if (!description) return { error: 'Enter a service description.' };
  if (Array.from(description).length > 240) return { error: 'Use 240 characters or fewer for the description.' };
  const odometerValue = input.odometerKm?.trim() ?? '';
  const odometerKm = odometerValue ? Number(odometerValue) : undefined;
  if (odometerKm !== undefined && (!Number.isFinite(odometerKm) || odometerKm < 0)) return { error: 'Enter a non-negative odometer value.' };
  const amountValue = input.amount?.trim() ?? '';
  const amount = amountValue ? Number(amountValue) : undefined;
  if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) return { error: 'Enter a non-negative service cost.' };
  const currencyCode = input.currencyCode?.trim().toUpperCase() ?? '';
  if ((amount === undefined) !== (currencyCode === '')) return { error: 'Enter both the cost and its currency, or leave both blank.' };
  if (currencyCode && !/^[A-Z]{3}$/.test(currencyCode)) return { error: 'Use a three-letter ISO currency code, such as INR.' };
  const money = amount === undefined ? undefined : parseMajorAmount(amountValue, currencyCode, true);
  if (money?.error) return { error: money.error };
  const amountMinor = money?.minor;
  return { value: { servicedOn: input.servicedOn.trim(), ...(input.servicedTime ? { servicedTime: input.servicedTime } : {}), description, ...(odometerKm !== undefined ? { odometerKm } : {}), ...(amountMinor !== undefined ? { amountMinor, currencyCode } : {}) } };
}

function validTime(value: string) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim()); }

export function calculateFuelEfficiency(records: readonly FuelRecord[]): number | undefined {
  const sorted = [...records].sort((a, b) => a.recordedOn.localeCompare(b.recordedOn) || a.createdAt.localeCompare(b.createdAt));
  let totalKm = 0;
  let totalLiters = 0;
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1], current = sorted[index];
    const distance = current.odometerKm - previous.odometerKm;
    if (distance > 0 && current.liters > 0) {
      totalKm += distance;
      totalLiters += current.liters;
    }
  }
  if (totalLiters <= 0) return undefined;
  return Math.round((totalKm / totalLiters) * 10) / 10;
}

function clean(value?: string): string | undefined { const result = value?.trim(); return result || undefined; }
