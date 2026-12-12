import test from 'node:test';
import assert from 'node:assert/strict';
import { addVehicleOdometer, createVehicle, linkJourneyVehicle } from './vehicles.ts';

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
