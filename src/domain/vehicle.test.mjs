import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFuelEfficiency, summarizeJourneyFuel, validateFuelRecord, validateMaintenance, validateOdometer, validateVehicleDraft } from './vehicle.ts';

test('validates and normalizes vehicle details', () => {
  assert.deepEqual(validateVehicleDraft({ name: ' Touring bike ', mode: 'motorcycle', make: 'Honda' }).value, {
    name: 'Touring bike', mode: 'motorcycle', make: 'Honda',
  });
  assert.ok(validateVehicleDraft({ name: '  ', mode: 'train' }).errors.name);
});

test('validates non-decreasing odometer values and fuel money precision', () => {
  assert.equal(validateOdometer({ recordedOn: '2027-02-01', kilometers: '42' }, 50).error, 'Odometer cannot be lower than the previous reading.');
  assert.equal(validateFuelRecord({ recordedOn: '2027-02-01', odometerKm: '60', liters: '4.5', amount: '100.25', currencyCode: 'inr' }).value.amountMinor, 10025);
  assert.ok(validateFuelRecord({ recordedOn: '2027-02-01', odometerKm: '60', liters: '0', amount: '100', currencyCode: 'INR' }).error);
  assert.equal(validateFuelRecord({ recordedOn: '2027-02-01', odometerKm: '60', liters: '4', amount: '10.5', currencyCode: 'JPY' }).error, 'Enter an amount with at most 0 decimal places.');
});

test('validates optional service cost fields together', () => {
  assert.ok(validateMaintenance({ servicedOn: '2027-01-01', description: 'Oil change', amount: '12' }).error);
  assert.equal(validateMaintenance({ servicedOn: '2027-01-01', description: ' Oil change ', amount: '12.50', currencyCode: 'INR', odometerKm: '90' }).value.description, 'Oil change');
});

test('derives km per liter over valid increasing fuel intervals only', () => {
  const base = { vehicleId: 'veh_1', currencyCode: 'INR', createdAt: 'now' };
  assert.equal(calculateFuelEfficiency([
    { ...base, id: '1', recordedOn: '2027-01-01', odometerKm: 100, liters: 10, amountMinor: 10000 },
    { ...base, id: '2', recordedOn: '2027-01-02', odometerKm: 200, liters: 5, amountMinor: 5000 },
    { ...base, id: '3', recordedOn: '2027-01-03', odometerKm: 250, liters: 10, amountMinor: 10000 },
  ]), 10);
  assert.equal(calculateFuelEfficiency([]), undefined);
});

test('summarizes only the selected journey fuel and separates currencies', () => {
  const base = { vehicleId: 'v', recordedOn: '2027-01-01', odometerKm: 100, createdAt: 'now' };
  assert.deepEqual(summarizeJourneyFuel([
    { ...base, id: '1', journeyId: 'a', liters: 5, amountMinor: 1200, currencyCode: 'INR' },
    { ...base, id: '2', journeyId: 'a', liters: 3, amountMinor: 200, currencyCode: 'USD' },
    { ...base, id: '3', journeyId: 'b', liters: 9, amountMinor: 999, currencyCode: 'INR' },
  ], 'a'), { liters: 8, spend: { INR: 1200, USD: 200 } });
});
