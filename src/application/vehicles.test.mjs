import test from 'node:test';
import assert from 'node:assert/strict';
import { addVehicleAccessory, addVehicleFuel, addVehicleMaintenance, addVehicleOdometer, createVehicle, linkJourneyVehicle, saveVehicleEvent } from './vehicles.ts';

test('creates a vehicle locally and does not write invalid input', async () => {
  const rows = [];
  const repository = { async createVehicle(vehicle) { rows.push(vehicle); } };
  assert.equal((await createVehicle(repository, { name: 'Roadster', mode: 'motorcycle' })).ok, true);
  assert.equal(rows[0].name, 'Roadster');
  assert.equal(rows[0].archived, false);
  assert.equal((await createVehicle(repository, { name: '', mode: 'other' })).kind, 'validation');
  assert.equal(rows.length, 1);
});

test('rejects a decreasing odometer reading and preserves event history', async () => {
  const inserted = [];
  const repository = {
    async getVehicle() { return { id: 'veh_1', name: 'Bike', mode: 'motorcycle', archived: false }; },
    async listOdometer() { return [{ id: 'odo_1', vehicleId: 'veh_1', recordedOn: '2027-01-01', kilometers: 100, createdAt: 'now' }]; },
    async listFuel() { return []; }, async listMaintenance() { return []; },
    async addOdometer(record) { inserted.push(record); },
  };
  assert.equal((await addVehicleOdometer(repository, 'veh_1', { recordedOn: '2027-01-02', kilometers: '90' })).kind, 'validation');
  assert.equal(inserted.length, 0);
  assert.equal((await addVehicleOdometer(repository, 'veh_1', { recordedOn: '2027-01-02', kilometers: '110' })).ok, true);
  assert.equal(inserted[0].kilometers, 110);
});

test('links journeys without rewriting unrelated journey fields', async () => {
  const repository = { async associateJourney(...args) { this.args = args; return true; } };
  assert.deepEqual(await linkJourneyVehicle(repository, 'jrn_1', 'veh_1'), { ok: true });
  assert.deepEqual(repository.args, ['jrn_1', 'veh_1']);
});

test('preserves selected journey on fuel and service entries', async () => {
  const rows = [];
  const repository = {
    async getVehicle() { return { id: 'veh_1', mode: 'car', archived: false }; },
    async listOdometer() { return []; }, async listFuel() { return []; }, async listMaintenance() { return []; },
    async addFuel(record) { rows.push(record); }, async addMaintenance(record) { rows.push(record); },
  };
  assert.equal((await addVehicleFuel(repository, 'veh_1', { recordedOn: '2027-01-02', odometerKm: '110', liters: '5', amount: '100', currencyCode: 'INR', journeyId: 'trip' })).ok, true);
  assert.equal((await addVehicleMaintenance(repository, 'veh_1', { servicedOn: '2027-01-02', description: 'Repair', journeyId: 'trip' })).ok, true);
  assert.deepEqual(rows.map((row) => row.journeyId), ['trip', 'trip']);
});

test('requires a journey and preserves validated accessory details', async () => {
  const rows = [];
  const repository = { async getVehicle() { return { id: 'v', mode: 'car', archived: false }; }, async addAccessory(row) { rows.push(row); } };
  const input = { purchasedOn: '2027-01-02', description: ' Rack ', odometerKm: '50', amount: '12.50', currencyCode: 'INR', journeyId: '' };
  assert.equal((await addVehicleAccessory(repository, 'v', input)).kind, 'validation');
  assert.equal((await addVehicleAccessory(repository, 'v', { ...input, journeyId: 'trip' })).ok, true);
  assert.equal(rows[0].journeyId, 'trip');
  assert.equal(rows[0].description, 'Rack');
  assert.equal(rows[0].amountMinor, 1250);
});

test('journey vehicle event forms save each record with its journey association', async () => {
  const rows = [];
  const repository = {
    async getVehicle() { return { id: 'v', mode: 'car', archived: false }; },
    async listOdometer() { return []; }, async listFuel() { return []; }, async listMaintenance() { return []; },
    async addFuel(row) { rows.push(row); }, async addMaintenance(row) { rows.push(row); }, async addAccessory(row) { rows.push(row); },
  };
  const values = { date: '2027-01-02', time: '10:15', km: '100', liters: '5', amount: '20', currency: 'INR', description: 'Repair', journeyId: 'trip' };
  for (const kind of ['fuel', 'maintenance', 'accessory']) assert.equal((await saveVehicleEvent(repository, 'v', kind, values)).ok, true);
  assert.deepEqual(rows.map((row) => row.journeyId), ['trip', 'trip', 'trip']);
  assert.deepEqual(rows.map((row) => row.vehicleId), ['v', 'v', 'v']);
  assert.equal((await saveVehicleEvent(repository, 'v', 'fuel', { ...values, liters: '' })).kind, 'validation');
  assert.equal(rows.length, 3);
  repository.getVehicle = async () => ({ id: 'v', mode: 'car', archived: true });
  assert.equal((await saveVehicleEvent(repository, 'v', 'accessory', values)).kind, 'read-only');
  assert.equal(rows.length, 3);
});
