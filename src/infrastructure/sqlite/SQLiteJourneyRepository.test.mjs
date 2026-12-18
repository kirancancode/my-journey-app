import test from 'node:test';
import assert from 'node:assert/strict';
import { SQLiteJourneyRepository } from './SQLiteJourneyRepository.ts';
import { SQLiteVehicleRepository } from './SQLiteVehicleRepository.ts';
import { DatabaseSync } from 'node:sqlite';

test('inserts journey fields as bound parameters', async () => {
  let statement;
  let parameters;
  const database = {
    async withTransactionAsync(task) { await task(); },
    async getFirstAsync() { return null; },
    async runAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return { changes: 1 };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  await repository.create({
    id: 'jrn_123',
    title: "A trip with 'quotes'",
    mode: 'car',
    lifecycle: 'draft',
    createdAt: '2026-12-10T10:30:00.000Z',
    plannedStartDate: '2027-01-15',
  });

  assert.match(statement, /SELECT \?, \?, \?, \?, \?, \?, \?, \?, \?, \?, \?/);
  assert.equal(statement.includes("A trip with 'quotes'"), false);
  assert.deepEqual(parameters, [
    'jrn_123',
    "A trip with 'quotes'",
    'car',
    null,
    'draft',
    '2026-12-10T10:30:00.000Z',
    '2027-01-15',
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
});

test('records Started and Reached events, journey odometers, and elapsed duration atomically', async (context) => {
  const { initializeJourneySchema } = await import('./schema.ts');
  const db = new DatabaseSync(':memory:');
  context.after(() => db.close());
  db.exec('PRAGMA foreign_keys = ON;');
  const database = {
    async execAsync(sql) { db.exec(sql); },
    async getFirstAsync(sql, ...params) { return db.prepare(sql).get(...params) ?? null; },
    async getAllAsync(sql, ...params) { return db.prepare(sql).all(...params); },
    async runAsync(sql, ...params) { return { changes: Number(db.prepare(sql).run(...params).changes) }; },
    async withTransactionAsync(task) { db.exec('BEGIN IMMEDIATE'); try { await task(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
  await initializeJourneySchema(database);
  db.exec("INSERT INTO vehicles (id, name, mode, created_at, updated_at) VALUES ('v1', 'Car', 'car', 'now', 'now')");
  const repository = new SQLiteJourneyRepository(database);
  const vehicles = new SQLiteVehicleRepository(database);
  await repository.create({ id: 'j1', title: 'Trip', mode: 'car', lifecycle: 'draft', createdAt: '2027-01-01', vehicleId: 'v1', startLocation: 'Home', endLocation: 'Beach' });
  await vehicles.addOdometer({
    id: 'odo_previous', vehicleId: 'v1', eventType: 'manual', recordedOn: '2026-12-31',
    kilometers: 5000, createdAt: '2026-12-31T12:00:00.000Z',
  });
  assert.equal(await repository.recordEndpointEvent('j1', 'start', '2027-01-01T08:00:00.000Z', undefined, 100), 'invalid');
  assert.equal((await repository.getById('j1')).startedAt, undefined);
  db.prepare("DELETE FROM odometer_records WHERE id = 'odo_previous'").run();
  db.exec(`INSERT INTO maintenance_records (id, vehicle_id, serviced_on, odometer_km, description, created_at)
    VALUES ('maintenance_future', 'v1', '2027-01-02', 90, 'Service', 'now')`);
  assert.equal(await repository.recordEndpointEvent('j1', 'start', '2027-01-01T08:00:00.000Z', undefined, 100, { date: '2027-01-01', time: '13:30' }), 'invalid');
  db.prepare("DELETE FROM maintenance_records WHERE id = 'maintenance_future'").run();
  await vehicles.addFuel({
    id: 'fuel_future', vehicleId: 'v1', recordedOn: '2027-01-01', recordedTime: '18:00', odometerKm: 150,
    liters: 10, amountMinor: 1000, currencyCode: 'INR', createdAt: '2027-01-02T12:00:00.000Z',
  });
  assert.equal(await repository.recordEndpointEvent('j1', 'start', '2027-01-01T08:00:00.000Z', { latitude: 10, longitude: 20 }, 100, { date: '2027-01-01', time: '13:30' }), 'updated');
  assert.equal(await repository.recordEndpointEvent('j1', 'end', '2027-01-01T11:00:00.000Z', { latitude: 11, longitude: 21 }, 200, { date: '2027-01-01', time: '16:30' }), 'invalid');
  assert.equal((await repository.getById('j1')).reachedAt, undefined);
  assert.equal((await db.prepare("SELECT COUNT(*) AS count FROM odometer_records WHERE journey_id = 'j1' AND event_type = 'journey_end'").get()).count, 0);
  assert.equal(await repository.recordEndpointEvent('j1', 'end', '2027-01-01T11:00:00.000Z', { latitude: 11, longitude: 21 }, 130, { date: '2027-01-01', time: '16:30' }), 'updated');
  const journey = await repository.getById('j1');
  assert.equal(journey.lifecycle, 'completed');
  assert.equal(journey.elapsedSeconds, 10800);
  assert.equal(journey.openingOdometerKm, 100);
  assert.equal(journey.closingOdometerKm, 130);
  assert.equal((await db.prepare("SELECT COUNT(*) AS count FROM odometer_records WHERE journey_id = 'j1' AND event_type IN ('journey_start', 'journey_end')").get()).count, 2);
  assert.equal(await repository.recordEndpointEvent('j1', 'end', '2027-01-01T11:15:00.000Z', undefined, 125, { date: '2027-01-01', time: '16:45' }), 'updated');
  assert.equal((await repository.getById('j1')).closingOdometerKm, 125);
  assert.equal(await repository.recordEndpointEvent('j1', 'end', '2027-01-01T11:30:00.000Z', undefined, undefined, { date: '2027-01-01', time: '17:00' }), 'updated');
  const corrected = await repository.getById('j1');
  assert.equal(corrected.elapsedSeconds, 12600);
  assert.equal(corrected.reachedLatitude, 11);
  assert.equal(corrected.closingOdometerKm, 125);
  const endOdometer = await db.prepare("SELECT recorded_time, kilometers FROM odometer_records WHERE journey_id = 'j1' AND event_type = 'journey_end'").get();
  assert.deepEqual({ ...endOdometer }, { recorded_time: '17:00', kilometers: 125 });
  db.prepare("UPDATE vehicles SET is_archived = 1 WHERE id = 'v1'").run();
  assert.equal(await repository.recordEndpointEvent('j1', 'end', '2027-01-01T12:00:00.000Z', undefined, 160, { date: '2027-01-01', time: '18:00' }), 'invalid');
  assert.equal((await repository.getById('j1')).closingOdometerKm, 125);
  assert.equal((await db.prepare("SELECT kilometers FROM odometer_records WHERE journey_id = 'j1' AND event_type = 'journey_end'").get()).kilometers, 125);
  db.prepare("UPDATE vehicles SET is_archived = 0 WHERE id = 'v1'").run();
  assert.equal(await repository.updateDetails('j1', 'completed', {
    title: 'Trip', mode: 'car', startLocation: 'Home', endLocation: 'New beach',
  }), true);
  const changedDestination = await repository.getById('j1');
  assert.equal(changedDestination.reachedAt, undefined);
  assert.equal(changedDestination.reachedLatitude, undefined);
  assert.equal(changedDestination.closingOdometerKm, undefined);
  assert.equal(changedDestination.startedAt, '2027-01-01T08:00:00.000Z');
  assert.equal(await repository.recordEndpointEvent('j1', 'end', '2027-01-01T07:00:00.000Z', undefined, 90), 'invalid');
});

test('lists summaries in deterministic creation order and maps optional values', async () => {
  let statement;
  const database = {
    async getAllAsync(sql) {
      statement = sql;
      return [{
        id: 'jrn_456',
        title: 'Walkabout',
        mode: 'walking',
        description: null,
        lifecycle: 'draft',
        created_at: '2026-12-10T10:30:00.000Z',
        planned_start_date: null,
      }];
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  const journeys = await repository.list();

  assert.match(statement, /ORDER BY j\.created_at DESC, j\.id DESC/);
  assert.deepEqual(journeys, [{
    id: 'jrn_456',
    title: 'Walkabout',
    mode: 'walking',
    lifecycle: 'draft',
    createdAt: '2026-12-10T10:30:00.000Z',
  }]);
});

test('loads one journey by its bound identifier', async () => {
  let statement;
  let parameters;
  const database = {
    async getFirstAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return {
        id: 'jrn_789',
        title: 'Forest route',
        mode: 'bicycle',
        description: 'Greenway',
        lifecycle: 'draft',
        created_at: '2026-12-10T10:30:00.000Z',
        planned_start_date: '2027-04-01',
      };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  const journey = await repository.getById('jrn_789');

  assert.match(statement, /WHERE j\.id = \?/);
  assert.deepEqual(parameters, ['jrn_789']);
  assert.equal(journey?.description, 'Greenway');
  assert.equal(journey?.plannedStartDate, '2027-04-01');
});

test('updates non-archived journey details without changing lifecycle metadata', async () => {
  let statement;
  let parameters;
  const database = {
    async withTransactionAsync(task) { await task(); },
    async getFirstAsync() { return null; },
    async runAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return { changes: 1 };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  const updated = await repository.updateDetails('jrn_789', 'ongoing', {
    title: 'Forest route revised',
    mode: 'walking',
    description: 'New path',
    plannedStartDate: '2027-04-02',
  });

  assert.match(statement, /WHERE id = \? AND lifecycle = \? AND lifecycle <> 'archived'/);
  assert.match(statement, /SET title = \?, mode = \?, description = \?, planned_start_date = \?/);
  const updatedColumns = statement.match(/SET([\s\S]*?)WHERE/)?.[1] ?? '';
  assert.doesNotMatch(updatedColumns, /\b(created_at|lifecycle|id)\s*=/);
  assert.deepEqual(parameters, ['Forest route revised', 'walking', 'New path', '2027-04-02', null, 0, null, null, null, null, null, null, null, null, null, null, null, 'jrn_789', 'ongoing', 0, null, null, null, 0, null]);
  assert.equal(updated, true);

  database.runAsync = async () => ({ changes: 0 });
  assert.equal(await repository.updateDetails('jrn_missing', 'planned', {
    title: 'Trip',
    mode: 'car',
  }), false);
});

test('selects only available vehicles and protects linked vehicle history on reassignment', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE vehicles (id TEXT PRIMARY KEY, is_archived INTEGER NOT NULL);
    CREATE TABLE journeys (id TEXT PRIMARY KEY, title TEXT, mode TEXT, description TEXT, lifecycle TEXT,
      created_at TEXT, planned_start_date TEXT, planned_start_time TEXT, vehicle_id TEXT,
      start_location TEXT, end_location TEXT, started_at TEXT, started_latitude REAL,
      started_longitude REAL, reached_at TEXT, reached_latitude REAL, reached_longitude REAL,
      opening_odometer_km REAL, closing_odometer_km REAL);
    CREATE TABLE odometer_records (journey_id TEXT, event_type TEXT);
    CREATE TABLE fuel_records (journey_id TEXT);
    CREATE TABLE maintenance_records (journey_id TEXT);
    CREATE TABLE vehicle_accessories (journey_id TEXT);
    INSERT INTO vehicles VALUES ('active', 0), ('archived', 1), ('other', 0);`);
  const database = {
    async runAsync(sql, ...params) { return db.prepare(sql).run(...params); },
    async getFirstAsync(sql, ...params) { return db.prepare(sql).get(...params) ?? null; },
    async withTransactionAsync(task) { db.exec('BEGIN IMMEDIATE'); try { await task(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
  const journeys = new SQLiteJourneyRepository(database);
  const vehicles = new SQLiteVehicleRepository(database);
  const journey = { id: 'trip', title: 'Trip', mode: 'car', lifecycle: 'draft', createdAt: '2028-01-01', vehicleId: 'active' };
  await journeys.create(journey);
  await assert.rejects(journeys.create({ ...journey, id: 'bad', vehicleId: 'archived' }), /unavailable/);
  const fields = { title: 'Trip', mode: 'car' };
  assert.equal(await journeys.updateDetails('trip', 'draft', { ...fields, vehicleId: 'archived' }), false);
  assert.equal(await journeys.updateDetails('trip', 'draft', { ...fields, vehicleId: 'other' }), true);
  db.exec("INSERT INTO fuel_records VALUES ('trip')");
  assert.equal(await journeys.updateDetails('trip', 'draft', { ...fields, vehicleId: null }), false);
  assert.equal(await vehicles.associateJourney('trip', 'active'), false);
  assert.equal(await journeys.updateDetails('trip', 'draft', { ...fields, vehicleId: 'other' }), true);
  db.exec("DELETE FROM fuel_records; INSERT INTO vehicle_accessories VALUES ('trip')");
  assert.equal(await journeys.updateDetails('trip', 'draft', { ...fields, vehicleId: null }), false);
  assert.equal(await vehicles.associateJourney('trip', 'active'), false);
  db.exec("UPDATE vehicles SET is_archived = 1 WHERE id = 'other'");
  assert.equal(await journeys.updateDetails('trip', 'draft', { ...fields, vehicleId: 'other' }), true);
  db.close();
});

test('compares the expected status atomically when transitioning lifecycle', async () => {
  let statement;
  let parameters;
  const database = {
    async runAsync(sql, ...values) {
      statement = sql;
      parameters = values;
      return { changes: 1 };
    },
  };
  const repository = new SQLiteJourneyRepository(database);

  assert.equal(await repository.transitionLifecycle('jrn_8', 'planned', 'ongoing'), true);
  assert.match(statement, /WHERE id = \? AND lifecycle = \?/);
  assert.deepEqual(parameters, ['ongoing', 'jrn_8', 'planned']);
});

test('deletes a journey inside a transaction with a bound identifier', async () => {
  let statement;
  let parameters;
  let transactional = false;
  const database = {
    async withTransactionAsync(task) { transactional = true; await task(); },
    async runAsync(sql, ...values) { statement = sql; parameters = values; return { changes: 1 }; },
  };
  const repository = new SQLiteJourneyRepository(database);
  assert.equal(await repository.delete('jrn_delete'), true);
  assert.equal(transactional, true);
  assert.match(statement, /DELETE FROM journeys WHERE id = \?/);
  assert.deepEqual(parameters, ['jrn_delete']);
});
