import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  initializeJourneySchema,
  migrateJourneyVersionOneToTwo,
  migrateJourneyVersionTwoToThree,
  migrateJourneyVersionThreeToFour,
  migrateJourneyVersionFourToFive,
  migrateJourneyVersionFiveToSix,
  migrateJourneyVersionSixToSeven,
  migrateJourneyVersionSevenToEight,
  migrateJourneyVersionEightToNine,
  migrateJourneyVersionNineToTen,
  migrateJourneyVersionTenToEleven,
  VERSION_ONE_SCHEMA,
} from './schema.ts';
import { SQLiteItineraryRepository } from './SQLiteItineraryRepository.ts';
import { SQLiteVehicleRepository } from './SQLiteVehicleRepository.ts';
import { SQLiteExpenseRepository } from './SQLiteExpenseRepository.ts';
import { SQLiteDashboardRepository } from './SQLiteDashboardRepository.ts';
import { SQLiteJournalRepository } from './SQLiteJournalRepository.ts';
import { SQLiteRouteRepository } from './SQLiteRouteRepository.ts';
import { SQLiteMediaRepository } from './SQLiteMediaRepository.ts';
import { SQLiteTrackingRepository } from './SQLiteTrackingRepository.ts';
import { SQLiteJourneyRepository } from './SQLiteJourneyRepository.ts';

class NodeSqliteDriver {
  database = new DatabaseSync(':memory:');

  constructor() {
    this.database.exec('PRAGMA foreign_keys = ON;');
  }

  async execAsync(sql) {
    this.database.exec(sql);
  }

  async getFirstAsync(sql, ...parameters) {
    return this.database.prepare(sql).get(...parameters) ?? null;
  }

  async getAllAsync(sql, ...parameters) {
    return this.database.prepare(sql).all(...parameters);
  }

  async runAsync(sql, ...parameters) {
    const result = this.database.prepare(sql).run(...parameters);
    return { changes: Number(result.changes) };
  }

  async withTransactionAsync(task) {
    this.database.exec('BEGIN IMMEDIATE;');
    try {
      await task();
      this.database.exec('COMMIT;');
    } catch (error) {
      this.database.exec('ROLLBACK;');
      throw error;
    }
  }

  close() {
    this.database.close();
  }
}

test('initializes a fresh database directly to the current schema version', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());

  await initializeJourneySchema(driver);

  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 18);
  await driver.runAsync(
    `INSERT INTO journeys
      (id, title, mode, lifecycle, created_at)
     VALUES (?, ?, ?, ?, ?);`,
    'jrn_new', 'New trip', 'walking', 'archived', '2026-12-10T10:00:00.000Z',
  );
  assert.equal((await driver.getFirstAsync('SELECT lifecycle FROM journeys WHERE id = ?', 'jrn_new')).lifecycle, 'archived');
});

test('migrates version-one journeys without changing IDs, fields, or rows', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await driver.runAsync(
    `INSERT INTO journeys
      (id, title, mode, description, lifecycle, created_at, planned_start_date)
     VALUES (?, ?, ?, ?, 'draft', ?, ?), (?, ?, ?, ?, 'draft', ?, ?);`,
    'jrn_1', 'Ride west', 'motorcycle', 'First note', '2026-12-10T10:00:00.000Z', '2027-01-02',
    'jrn_2', 'Walk home', 'walking', null, '2026-12-10T09:00:00.000Z', null,
  );

  await migrateJourneyVersionOneToTwo(driver);

  const rows = await driver.database.prepare(
    `SELECT id, title, mode, description, lifecycle, created_at, planned_start_date
     FROM journeys ORDER BY id;`,
  ).all().map((row) => ({ ...row }));
  assert.deepEqual(rows, [
    {
      id: 'jrn_1', title: 'Ride west', mode: 'motorcycle', description: 'First note',
      lifecycle: 'draft', created_at: '2026-12-10T10:00:00.000Z', planned_start_date: '2027-01-02',
    },
    {
      id: 'jrn_2', title: 'Walk home', mode: 'walking', description: null,
      lifecycle: 'draft', created_at: '2026-12-10T09:00:00.000Z', planned_start_date: null,
    },
  ]);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 2);
  assert.equal((await driver.getFirstAsync(
    "SELECT name FROM sqlite_master WHERE type = 'index' AND name = ?;",
    'journeys_created_at_idx',
  )).name, 'journeys_created_at_idx');
});

test('rolls back a failed version-one migration and leaves the old data usable', async (context) => {
  class FailingCopyDriver extends NodeSqliteDriver {
    async execAsync(sql) {
      if (sql.includes('INSERT INTO journeys_v2')) throw new Error('injected migration failure');
      return super.execAsync(sql);
    }
  }
  const driver = new FailingCopyDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await driver.runAsync(
    `INSERT INTO journeys (id, title, mode, lifecycle, created_at)
     VALUES (?, ?, ?, 'draft', ?);`,
    'jrn_keep', 'Keep me', 'car', '2026-12-10T10:00:00.000Z',
  );

  await assert.rejects(migrateJourneyVersionOneToTwo(driver), /injected migration failure/);

  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 1);
  assert.equal((await driver.getFirstAsync('SELECT title FROM journeys WHERE id = ?', 'jrn_keep')).title, 'Keep me');
  assert.equal(await driver.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'journeys_v2';"), null);
});

test('adds itinerary tables in version three and references their parent rows', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);

  await migrateJourneyVersionTwoToThree(driver);

  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 3);
  const tableNames = await driver.database.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('journey_days', 'itinerary_items') ORDER BY name;",
  ).all();
  assert.deepEqual(tableNames.map((row) => row.name), ['itinerary_items', 'journey_days'].sort());
  const foreignKeys = await driver.database.prepare('PRAGMA foreign_key_list(itinerary_items);').all();
  assert.equal(foreignKeys.some((item) => item.table === 'journey_days'), true);
});

test('migrates populated version-two journeys and rolls back incomplete version-three schema', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync(
    `INSERT INTO journeys (id, title, mode, lifecycle, created_at)
     VALUES ('jrn_kept', 'Keep this trip', 'car', 'planned', '2026-12-10T10:00:00.000Z');`,
  );

  class FailedV3Driver extends NodeSqliteDriver {
    constructor(database) { super(); this.database.close(); this.database = database; }
    async execAsync(sql) {
      if (sql.includes('CREATE TABLE itinerary_items')) throw new Error('injected v3 failure');
      return super.execAsync(sql);
    }
  }
  await assert.rejects(migrateJourneyVersionTwoToThree(new FailedV3Driver(driver.database)), /injected v3 failure/);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 2);
  assert.equal((await driver.getFirstAsync('SELECT title FROM journeys WHERE id = ?', 'jrn_kept')).title, 'Keep this trip');
  assert.equal(await driver.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'journey_days';"), null);

  await migrateJourneyVersionTwoToThree(driver);
  const day = { id: 'day_1', journeyId: 'jrn_kept', dayNumber: 1, travelDate: '2027-01-01', createdAt: 'now', updatedAt: 'now' };
  const repository = new SQLiteItineraryRepository(driver);
  await repository.createDay(day);
  await repository.createItem({ id: 'itm_1', journeyDayId: 'day_1', position: 0, kind: 'stop', title: 'Fuel', createdAt: 'now', updatedAt: 'now' });
  assert.equal((await repository.listItems('day_1'))[0].title, 'Fuel');
  await repository.deleteDay('jrn_kept', 'day_1');
  assert.deepEqual(await repository.listItems('day_1'), []);
  await assert.rejects(repository.createDay({ ...day, id: 'day_orphan', journeyId: 'missing' }), /FOREIGN KEY constraint failed/);
});

test('migrates populated itinerary data to v4 and retains vehicle history and journey links', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync(`INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_v4', 'A trip', 'car', 'planned', 'now');`);
  await migrateJourneyVersionTwoToThree(driver);
  await driver.runAsync(`INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_v4', 'jrn_v4', 1, '2027-01-01', 'now', 'now');`);
  await driver.runAsync(`INSERT INTO itinerary_items (id, journey_day_id, position, kind, title, created_at, updated_at) VALUES ('itm_v4', 'day_v4', 0, 'stop', 'Stop', 'now', 'now');`);

  await migrateJourneyVersionThreeToFour(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 4);
  assert.equal((await driver.getFirstAsync("SELECT vehicle_id FROM journeys WHERE id = 'jrn_v4';")).vehicle_id, null);
  assert.equal((await driver.getFirstAsync("SELECT title FROM journeys WHERE id = 'jrn_v4';")).title, 'A trip');
  assert.equal((await driver.getFirstAsync("SELECT id FROM journey_days WHERE id = 'day_v4';")).id, 'day_v4');
  assert.equal((await driver.getFirstAsync("SELECT title FROM itinerary_items WHERE id = 'itm_v4';")).title, 'Stop');

  const repository = new SQLiteVehicleRepository(driver);
  await repository.createVehicle({ id: 'veh_1', name: 'Tourer', mode: 'motorcycle', archived: false, createdAt: 'now', updatedAt: 'now' });
  assert.equal(await repository.associateJourney('jrn_v4', 'veh_1'), true);
  assert.equal((await driver.getFirstAsync("SELECT vehicle_id FROM journeys WHERE id = 'jrn_v4';")).vehicle_id, 'veh_1');
  await repository.addFuel({ id: 'fuel_1', vehicleId: 'veh_1', recordedOn: '2027-01-01', odometerKm: 100, liters: 8, amountMinor: 90000, currencyCode: 'INR', createdAt: 'now' });
  assert.equal((await repository.listFuel('veh_1'))[0].liters, 8);
  assert.equal(await repository.setArchived('veh_1', true, 'later'), true);
  assert.equal((await repository.getVehicle('veh_1')).archived, true);
});

test('rolls back a failed v4 migration without changing v3 data', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync(`INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_safe', 'Safe', 'car', 'draft', 'now');`);
  await migrateJourneyVersionTwoToThree(driver);
  await driver.runAsync(`INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_safe', 'jrn_safe', 1, '2027-01-01', 'now', 'now');`);

  class FailedV4Driver extends NodeSqliteDriver {
    constructor(database) { super(); this.database.close(); this.database = database; }
    async execAsync(sql) {
      if (sql.includes('CREATE TABLE fuel_records')) throw new Error('injected v4 failure');
      return super.execAsync(sql);
    }
  }
  await assert.rejects(migrateJourneyVersionThreeToFour(new FailedV4Driver(driver.database)), /injected v4 failure/);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 3);
  assert.equal((await driver.getFirstAsync("SELECT title FROM journeys WHERE id = 'jrn_safe';")).title, 'Safe');
  assert.equal((await driver.getFirstAsync("SELECT id FROM journey_days WHERE id = 'day_safe';")).id, 'day_safe');
  assert.equal(await driver.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'vehicles';"), null);
  const columns = await driver.database.prepare('PRAGMA table_info(journeys);').all();
  assert.equal(columns.some((column) => column.name === 'vehicle_id'), false);
});

test('migrates v4 expense schema and preserves expenses when a day is deleted', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync(`INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_exp', 'Trip', 'car', 'planned', 'now'), ('jrn_other', 'Other', 'car', 'planned', 'now');`);
  await migrateJourneyVersionTwoToThree(driver);
  await driver.runAsync(`INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_exp', 'jrn_exp', 1, '2027-01-01', 'now', 'now'), ('day_other', 'jrn_other', 1, '2027-01-01', 'now', 'now');`);
  await migrateJourneyVersionThreeToFour(driver);
  await driver.runAsync(`INSERT INTO vehicles (id, name, mode, created_at, updated_at) VALUES ('veh_exp', 'Car', 'car', 'now', 'now');`);
  await driver.runAsync(`UPDATE journeys SET vehicle_id = 'veh_exp' WHERE id = 'jrn_exp';`);
  await migrateJourneyVersionFourToFive(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 5);

  await driver.runAsync(
    `INSERT INTO expenses (id, journey_id, journey_day_id, category, amount_minor, currency_code, spent_on, created_at, updated_at)
     VALUES ('exp_1', 'jrn_exp', 'day_exp', 'food', 1299, 'INR', '2027-01-01', 'now', 'now');`,
  );
  await assert.rejects(driver.runAsync(
    `INSERT INTO expenses (id, journey_id, journey_day_id, category, amount_minor, currency_code, spent_on, created_at, updated_at)
     VALUES ('exp_bad', 'jrn_other', 'day_exp', 'food', 1299, 'INR', '2027-01-01', 'now', 'now');`,
  ), /FOREIGN KEY constraint failed/);
  await driver.runAsync("DELETE FROM journey_days WHERE id = 'day_exp';");
  const retained = await driver.getFirstAsync("SELECT journey_id, journey_day_id, amount_minor FROM expenses WHERE id = 'exp_1';");
  assert.deepEqual({ ...retained }, { journey_id: 'jrn_exp', journey_day_id: null, amount_minor: 1299 });
  assert.equal((await driver.getFirstAsync("SELECT vehicle_id FROM journeys WHERE id = 'jrn_exp';")).vehicle_id, 'veh_exp');
  const expenseRepository = new SQLiteExpenseRepository(driver);
  const loadedExpenses = await expenseRepository.listExpenses('jrn_exp');
  assert.equal(loadedExpenses[0].journeyDayId, undefined);
  await expenseRepository.saveBudget({ journeyId: 'jrn_exp', currencyCode: 'INR', budgetMinor: 5000, updatedAt: 'now' });
  assert.deepEqual(await expenseRepository.listBudgets('jrn_exp'), [{ journeyId: 'jrn_exp', currencyCode: 'INR', budgetMinor: 5000, updatedAt: 'now' }]);
});

test('builds offline dashboard totals, upcoming/recent journeys, and vehicle distance', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await initializeJourneySchema(driver);
  await driver.runAsync(
    `INSERT INTO journeys (id, title, mode, lifecycle, created_at, planned_start_date)
     VALUES ('jrn_future', 'Future', 'car', 'planned', '2027-01-01T00:00:00.000Z', '2027-05-05'),
            ('jrn_archived', 'Archived', 'motorcycle', 'archived', '2026-01-01T00:00:00.000Z', '2027-05-06');`,
  );
  await driver.runAsync(`INSERT INTO journey_days (id, journey_id, day_number, travel_date, actual_km, created_at, updated_at) VALUES ('day_future', 'jrn_future', 1, '2027-05-05', 12.5, 'now', 'now'), ('day_archived', 'jrn_archived', 1, '2026-01-01', 20, 'now', 'now');`);
  await driver.runAsync(`INSERT INTO vehicles (id, name, mode, created_at, updated_at) VALUES ('veh_dashboard', 'Tourer', 'motorcycle', 'now', 'now');`);
  await driver.runAsync(`UPDATE journeys SET vehicle_id = 'veh_dashboard' WHERE id = 'jrn_archived';`);
  await driver.runAsync(
    `INSERT INTO expenses (id, journey_id, category, amount_minor, currency_code, spent_on, created_at, updated_at)
     VALUES ('exp_inr', 'jrn_future', 'food', 1000, 'INR', '2027-05-05', 'now', 'now'),
            ('exp_usd', 'jrn_future', 'toll', 250, 'USD', '2027-05-05', 'now', 'now');`,
  );

  const snapshot = await new SQLiteDashboardRepository(driver).getSnapshot('2027-05-01');
  assert.equal(snapshot.journeyCount, 2);
  assert.deepEqual(snapshot.lifecycleCounts, { planned: 1, archived: 1 });
  assert.equal(snapshot.actualKilometers, 32.5);
  assert.deepEqual(snapshot.expenseTotals, [{ currencyCode: 'INR', amountMinor: 1000 }, { currencyCode: 'USD', amountMinor: 250 }]);
  assert.deepEqual(snapshot.upcomingJourneys.map((journey) => journey.id), ['jrn_future']);
  assert.deepEqual(snapshot.recentJourneys.map((journey) => journey.id), ['jrn_future', 'jrn_archived']);
  assert.deepEqual(snapshot.vehicleDistances, [{ vehicleId: 'veh_dashboard', name: 'Tourer', kilometers: 20, archived: false }]);
  assert.equal(snapshot.trackedDurationSeconds, undefined);
});

test('migrates v5 to journal schema and preserves entries when a day is deleted', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync(`INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_journal', 'Memory trip', 'walking', 'planned', 'now'), ('jrn_journal2', 'Other trip', 'car', 'planned', 'now');`);
  await migrateJourneyVersionTwoToThree(driver);
  await driver.runAsync(`INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_journal', 'jrn_journal', 1, '2027-01-01', 'now', 'now'), ('day_journal2', 'jrn_journal2', 1, '2027-01-01', 'now', 'now');`);
  await migrateJourneyVersionThreeToFour(driver);
  await migrateJourneyVersionFourToFive(driver);
  await driver.runAsync(`INSERT INTO expenses (id, journey_id, category, amount_minor, currency_code, spent_on, created_at, updated_at) VALUES ('exp_keep', 'jrn_journal', 'food', 100, 'INR', '2027-01-01', 'now', 'now');`);
  await migrateJourneyVersionFiveToSix(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 6);
  assert.equal((await driver.getFirstAsync("SELECT amount_minor FROM expenses WHERE id = 'exp_keep';")).amount_minor, 100);

  const repository = new SQLiteJournalRepository(driver);
  await repository.createEntry({ id: 'jnl_1', journeyId: 'jrn_journal', journeyDayId: 'day_journal', entryDate: '2027-01-01', title: 'First morning', body: 'A quiet road.', createdAt: 'now', updatedAt: 'now' });
  await assert.rejects(repository.createEntry({ id: 'jnl_bad', journeyId: 'jrn_journal2', journeyDayId: 'day_journal', entryDate: '2027-01-01', body: 'Wrong journey', createdAt: 'now', updatedAt: 'now' }), /FOREIGN KEY constraint failed/);
  await driver.runAsync("DELETE FROM journey_days WHERE id = 'day_journal';");
  const saved = await repository.listEntries('jrn_journal');
  assert.equal(saved[0].journeyDayId, undefined);
  assert.equal(saved[0].body, 'A quiet road.');
});

test('migrates v6 to GPS tables and retains session points after day deletion', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync("INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_gps', 'Ride', 'motorcycle', 'ongoing', 'now');");
  await migrateJourneyVersionTwoToThree(driver);
  await driver.runAsync("INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_gps', 'jrn_gps', 1, '2027-01-01', 'now', 'now');");
  await migrateJourneyVersionThreeToFour(driver);
  await migrateJourneyVersionFourToFive(driver);
  await migrateJourneyVersionFiveToSix(driver);
  await migrateJourneyVersionSixToSeven(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 7);
  await driver.runAsync("INSERT INTO gps_sessions (id, journey_id, journey_day_id, state, started_at, created_at, updated_at) VALUES ('gps_1', 'jrn_gps', 'day_gps', 'paused', 'now', 'now', 'now');");
  await driver.runAsync("INSERT INTO gps_track_points (id, session_id, sequence_number, recorded_at, latitude, longitude) VALUES ('p1', 'gps_1', 0, 'now', 12, 77);");
  await driver.runAsync("DELETE FROM journey_days WHERE id = 'day_gps';");
  assert.equal((await driver.getFirstAsync("SELECT journey_day_id FROM gps_sessions WHERE id = 'gps_1';")).journey_day_id, null);
  assert.equal((await driver.getFirstAsync("SELECT COUNT(*) AS count FROM gps_track_points WHERE session_id = 'gps_1';")).count, 1);
});

test('migrates v7 to route alternatives and ordered waypoint schema', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync("INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_route', 'Ride', 'motorcycle', 'planned', 'now');");
  await migrateJourneyVersionTwoToThree(driver);
  await migrateJourneyVersionThreeToFour(driver);
  await migrateJourneyVersionFourToFive(driver);
  await migrateJourneyVersionFiveToSix(driver);
  await migrateJourneyVersionSixToSeven(driver);
  await migrateJourneyVersionSevenToEight(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 8);
  await driver.runAsync("INSERT INTO planned_routes (id, journey_id, name, is_active, created_at, updated_at) VALUES ('route_1', 'jrn_route', 'Coast', 1, 'now', 'now');");
  await driver.runAsync("INSERT INTO route_waypoints (id, route_id, sequence_number, kind, latitude, longitude, created_at) VALUES ('wp_o', 'route_1', 0, 'origin', 12, 77, 'now'), ('wp_d', 'route_1', 1, 'destination', 13, 78, 'now');");
  await assert.rejects(driver.runAsync("INSERT INTO planned_routes (id, journey_id, name, is_active, created_at, updated_at) VALUES ('route_2', 'jrn_route', 'Second active', 1, 'now', 'now');"), /UNIQUE constraint failed/);
  assert.equal((await driver.getFirstAsync("SELECT COUNT(*) AS count FROM route_waypoints WHERE route_id = 'route_1';")).count, 2);
});

test('migrates v8 to media metadata with safe journey associations and day unlinking', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await driver.execAsync(VERSION_ONE_SCHEMA);
  await migrateJourneyVersionOneToTwo(driver);
  await driver.runAsync("INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_media', 'Trip', 'walking', 'planned', 'now'), ('jrn_other_media', 'Other', 'car', 'planned', 'now');");
  await migrateJourneyVersionTwoToThree(driver);
  await driver.runAsync("INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_media', 'jrn_media', 1, '2027-01-01', 'now', 'now'), ('day_other_media', 'jrn_other_media', 1, '2027-01-01', 'now', 'now');");
  await migrateJourneyVersionThreeToFour(driver);
  await migrateJourneyVersionFourToFive(driver);
  await migrateJourneyVersionFiveToSix(driver);
  await driver.runAsync("INSERT INTO journal_entries (id, journey_id, entry_date, body, created_at, updated_at) VALUES ('entry_media', 'jrn_media', '2027-01-01', 'Day', 'now', 'now');");
  await migrateJourneyVersionSixToSeven(driver);
  await migrateJourneyVersionSevenToEight(driver);
  await migrateJourneyVersionEightToNine(driver);
  await migrateJourneyVersionNineToTen(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 10);
  await driver.runAsync(`INSERT INTO media_assets (id, journey_id, journey_day_id, journal_entry_id, media_type, provenance, managed_relative_path, file_name, tags_json, created_at, updated_at)
    VALUES ('media_1', 'jrn_media', 'day_media', 'entry_media', 'photo', 'managed_highlight', 'journeys/jrn_media/highlights/pic.jpg', 'pic.jpg', '["coast"]', 'now', 'now');`);
  await driver.runAsync("INSERT INTO expenses (id, journey_id, category, amount_minor, currency_code, spent_on, created_at, updated_at) VALUES ('expense_receipt', 'jrn_media', 'food', 500, 'INR', '2027-01-01', 'now', 'now');");
  const mediaRepository = new SQLiteMediaRepository(driver);
  await mediaRepository.save({ id: 'receipt_1', journeyId: 'jrn_media', expenseId: 'expense_receipt', mediaType: 'receipt', provenance: 'document_reference', sourceUri: 'content://receipt', fileName: 'receipt.pdf', tags: [], availability: 'available', createdAt: 'now', updatedAt: 'now' });
  assert.equal((await driver.getFirstAsync("SELECT receipt_media_id FROM expenses WHERE id = 'expense_receipt';")).receipt_media_id, 'receipt_1');
  assert.equal(await mediaRepository.removeAssociation('receipt_1', 'jrn_media'), true);
  assert.equal((await driver.getFirstAsync("SELECT receipt_media_id FROM expenses WHERE id = 'expense_receipt';")).receipt_media_id, null);
  await assert.rejects(driver.runAsync(`INSERT INTO media_assets (id, journey_id, journey_day_id, media_type, provenance, source_uri, file_name, created_at, updated_at)
    VALUES ('media_bad', 'jrn_media', 'day_other_media', 'photo', 'gallery_reference', 'content://photo', 'bad.jpg', 'now', 'now');`), /same journey/);
  await driver.runAsync("DELETE FROM journey_days WHERE id = 'day_media';");
  const kept = await driver.getFirstAsync("SELECT journey_day_id, managed_relative_path FROM media_assets WHERE id = 'media_1';");
  assert.equal(kept.journey_day_id, null);
  assert.equal(kept.managed_relative_path, 'journeys/jrn_media/highlights/pic.jpg');
  await driver.runAsync("INSERT INTO gps_sessions (id, journey_id, state, started_at, created_at, updated_at) VALUES ('gps_migrate', 'jrn_media', 'paused', 'now', 'now', 'now');");
  await driver.runAsync("INSERT INTO gps_track_points (id, session_id, sequence_number, recorded_at, latitude, longitude) VALUES ('gps_point_migrate', 'gps_migrate', 0, 'now', 1, 2);");
  await migrateJourneyVersionTenToEleven(driver);
  assert.equal((await driver.getFirstAsync('PRAGMA user_version;')).user_version, 18);
  assert.equal((await driver.getFirstAsync("SELECT active_segment_number FROM gps_sessions WHERE id = 'gps_migrate';")).active_segment_number, 0);
  assert.equal((await driver.getFirstAsync("SELECT segment_number FROM gps_track_points WHERE id = 'gps_point_migrate';")).segment_number, 0);
  const trackingRepository = new SQLiteTrackingRepository(driver);
  assert.equal(await trackingRepository.setState('gps_migrate', 'paused', 'recording', 'later'), true);
  assert.equal((await driver.getFirstAsync("SELECT active_segment_number FROM gps_sessions WHERE id = 'gps_migrate';")).active_segment_number, 1);
  const point = { id: 'gps_point_next', sessionId: 'gps_migrate', sequenceNumber: 1, recordedAt: 'later', latitude: 2, longitude: 3 };
  assert.equal(await trackingRepository.addPoint({ ...point, segmentNumber: 0 }), false);
  assert.equal(await trackingRepository.addPoint({ ...point, segmentNumber: 1 }), true);
});

test('route repository saves ordered alternatives and activates only one route per journey', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await initializeJourneySchema(driver);
  await driver.runAsync("INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_repo_route', 'Trip', 'car', 'planned', 'now');");
  const repository = new SQLiteRouteRepository(driver);
  const route = (id, active) => ({ id, journeyId: 'jrn_repo_route', name: id, active, createdAt: 'now', updatedAt: 'now', waypoints: [
    { id: `${id}_o`, routeId: id, sequenceNumber: 0, kind: 'origin', latitude: 1, longitude: 2, createdAt: 'now' },
    { id: `${id}_d`, routeId: id, sequenceNumber: 1, kind: 'destination', latitude: 3, longitude: 4, createdAt: 'now' },
  ] });
  await repository.saveRoute(route('route_a', true));
  await repository.saveRoute(route('route_b', true));
  const routes = await repository.listRoutes('jrn_repo_route');
  assert.equal(routes.find((item) => item.id === 'route_a').active, false);
  assert.equal(routes.find((item) => item.id === 'route_b').active, true);
  assert.deepEqual(routes.find((item) => item.id === 'route_b').waypoints.map((point) => point.sequenceNumber), [0, 1]);
  await assert.rejects(repository.saveRoute({ ...route('route_b', false), journeyId: 'another_journey' }), /cannot be moved/);
});

test('media repository round-trips metadata and only removes the association row', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await initializeJourneySchema(driver);
  await driver.runAsync("INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_repo_media', 'Trip', 'walking', 'planned', 'now');");
  const repository = new SQLiteMediaRepository(driver);
  const asset = { id: 'media_repo_1', journeyId: 'jrn_repo_media', mediaType: 'photo', provenance: 'managed_highlight', managedRelativePath: 'journeys/jrn_repo_media/highlights/pic.jpg', fileName: 'pic.jpg', tags: ['sea'], availability: 'available', createdAt: 'now', updatedAt: 'now' };
  await repository.save(asset);
  assert.equal((await repository.listForJourney('jrn_repo_media'))[0].managedRelativePath, asset.managedRelativePath);
  assert.equal(await repository.setAvailability(asset.id, asset.journeyId, 'missing', 'later'), true);
  assert.equal((await repository.listForJourney(asset.journeyId))[0].availability, 'missing');
  assert.equal(await repository.removeAssociation(asset.id, asset.journeyId), true);
  assert.equal((await repository.listForJourney(asset.journeyId)).length, 0);
});

test('journey deletion cascades owned records and retains detached vehicle service history', async (context) => {
  const driver = new NodeSqliteDriver();
  context.after(() => driver.close());
  await initializeJourneySchema(driver);
  await driver.runAsync("INSERT INTO journeys (id, title, mode, lifecycle, created_at) VALUES ('jrn_delete', 'Delete me', 'car', 'completed', 'now');");
  await driver.runAsync("INSERT INTO vehicles (id, name, mode, created_at, updated_at) VALUES ('veh_delete', 'Car', 'car', 'now', 'now');");
  await driver.runAsync("UPDATE journeys SET vehicle_id = 'veh_delete' WHERE id = 'jrn_delete';");
  await driver.runAsync("INSERT INTO maintenance_records (id, vehicle_id, journey_id, serviced_on, description, created_at) VALUES ('service_keep', 'veh_delete', 'jrn_delete', '2027-01-01', 'Oil change', 'now');");
  await driver.runAsync("INSERT INTO journey_days (id, journey_id, day_number, travel_date, created_at, updated_at) VALUES ('day_delete', 'jrn_delete', 1, '2027-01-01', 'now', 'now');");
  await driver.runAsync("INSERT INTO itinerary_items (id, journey_day_id, position, kind, title, created_at, updated_at) VALUES ('item_delete', 'day_delete', 0, 'stop', 'Stop', 'now', 'now');");
  await driver.runAsync("INSERT INTO journey_budgets (journey_id, currency_code, budget_minor, updated_at) VALUES ('jrn_delete', 'INR', 1000, 'now');");
  await driver.runAsync("INSERT INTO expenses (id, journey_id, journey_day_id, category, amount_minor, currency_code, spent_on, created_at, updated_at) VALUES ('expense_delete', 'jrn_delete', 'day_delete', 'food', 100, 'INR', '2027-01-01', 'now', 'now');");
  await driver.runAsync("INSERT INTO journal_entries (id, journey_id, journey_day_id, entry_date, body, created_at, updated_at) VALUES ('journal_delete', 'jrn_delete', 'day_delete', '2027-01-01', 'Memory', 'now', 'now');");
  await driver.runAsync("INSERT INTO planned_routes (id, journey_id, name, is_active, created_at, updated_at) VALUES ('route_delete', 'jrn_delete', 'Route', 1, 'now', 'now');");
  await driver.runAsync("INSERT INTO route_waypoints (id, route_id, sequence_number, kind, latitude, longitude, created_at) VALUES ('wp_delete', 'route_delete', 0, 'origin', 1, 2, 'now');");
  await driver.runAsync("INSERT INTO gps_sessions (id, journey_id, journey_day_id, state, started_at, ended_at, created_at, updated_at) VALUES ('gps_delete', 'jrn_delete', 'day_delete', 'stopped', 'now', 'later', 'now', 'later');");
  await driver.runAsync("INSERT INTO gps_track_points (id, session_id, sequence_number, recorded_at, latitude, longitude) VALUES ('point_delete', 'gps_delete', 0, 'now', 1, 2);");
  await driver.runAsync("INSERT INTO media_assets (id, journey_id, journey_day_id, media_type, provenance, managed_relative_path, file_name, tags_json, created_at, updated_at) VALUES ('media_delete', 'jrn_delete', 'day_delete', 'photo', 'managed_highlight', 'journeys/jrn_delete/highlights/photo.jpg', 'photo.jpg', '[]', 'now', 'now');");

  assert.equal(await new SQLiteJourneyRepository(driver).delete('jrn_delete'), true);
  for (const table of ['journeys', 'journey_days', 'itinerary_items', 'journey_budgets', 'expenses', 'journal_entries', 'planned_routes', 'route_waypoints', 'gps_sessions', 'gps_track_points', 'media_assets']) {
    assert.equal((await driver.getFirstAsync(`SELECT COUNT(*) AS count FROM ${table};`)).count, 0, `${table} should be empty`);
  }
  assert.deepEqual({ ...await driver.getFirstAsync("SELECT vehicle_id, journey_id, serviced_on FROM maintenance_records WHERE id = 'service_keep';") }, { vehicle_id: 'veh_delete', journey_id: null, serviced_on: '2027-01-01' });
});

