import type { SQLiteDatabase } from 'expo-sqlite';

export const CURRENT_DATABASE_VERSION = 21;

export const VERSION_ONE_SCHEMA = `
  CREATE TABLE journeys (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
    mode TEXT NOT NULL CHECK(mode IN (
      'motorcycle', 'car', 'bicycle', 'walking', 'public_transportation', 'other'
    )),
    description TEXT,
    lifecycle TEXT NOT NULL DEFAULT 'draft' CHECK(lifecycle = 'draft'),
    created_at TEXT NOT NULL,
    planned_start_date TEXT
  );
  CREATE INDEX journeys_created_at_idx ON journeys(created_at DESC, id DESC);
  PRAGMA user_version = 1;
`;

const VERSION_TWO_JOURNEYS_TABLE = `
  CREATE TABLE journeys_v2 (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
    mode TEXT NOT NULL CHECK(mode IN (
      'motorcycle', 'car', 'bicycle', 'walking', 'public_transportation', 'other'
    )),
    description TEXT,
    lifecycle TEXT NOT NULL DEFAULT 'draft' CHECK(lifecycle IN (
      'draft', 'planned', 'ongoing', 'completed', 'archived'
    )),
    created_at TEXT NOT NULL,
    planned_start_date TEXT
  );
`;

const VERSION_THREE_ITINERARY_TABLES = `
  CREATE TABLE journey_days (
    id TEXT PRIMARY KEY NOT NULL,
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL CHECK(day_number > 0),
    travel_date TEXT NOT NULL CHECK(travel_date GLOB '????-??-??'),
    start_destination TEXT,
    end_destination TEXT,
    planned_km REAL CHECK(planned_km IS NULL OR planned_km >= 0),
    actual_km REAL CHECK(actual_km IS NULL OR actual_km >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(journey_id, day_number),
    UNIQUE(journey_id, travel_date)
  );

  CREATE INDEX journey_days_journey_order_idx
    ON journey_days(journey_id, travel_date, day_number);

  CREATE TABLE itinerary_items (
    id TEXT PRIMARY KEY NOT NULL,
    journey_day_id TEXT NOT NULL REFERENCES journey_days(id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK(position >= 0),
    kind TEXT NOT NULL CHECK(kind IN ('stop', 'activity', 'accommodation', 'sightseeing')),
    title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
    details TEXT,
    place_name TEXT,
    planned_start_time TEXT,
    planned_end_time TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(journey_day_id, position)
  );

  CREATE INDEX itinerary_items_day_order_idx
    ON itinerary_items(journey_day_id, position);
  PRAGMA user_version = 3;
`;

const VERSION_FOUR_VEHICLE_TABLES = `
  CREATE TABLE vehicles (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
    mode TEXT NOT NULL CHECK(mode IN ('motorcycle', 'car', 'bicycle', 'other')),
    make TEXT,
    model TEXT,
    identifier TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK(is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX vehicles_active_idx ON vehicles(is_archived, name COLLATE NOCASE);
  ALTER TABLE journeys ADD COLUMN vehicle_id TEXT REFERENCES vehicles(id) ON DELETE SET NULL;
  CREATE INDEX journeys_vehicle_idx ON journeys(vehicle_id);

  CREATE TABLE odometer_records (
    id TEXT PRIMARY KEY NOT NULL,
    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    journey_id TEXT REFERENCES journeys(id) ON DELETE SET NULL,
    recorded_on TEXT NOT NULL CHECK(recorded_on GLOB '????-??-??'),
    kilometers REAL NOT NULL CHECK(kilometers >= 0),
    created_at TEXT NOT NULL
  );
  CREATE INDEX odometer_vehicle_date_idx ON odometer_records(vehicle_id, recorded_on, created_at);

  CREATE TABLE fuel_records (
    id TEXT PRIMARY KEY NOT NULL,
    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    journey_id TEXT REFERENCES journeys(id) ON DELETE SET NULL,
    recorded_on TEXT NOT NULL CHECK(recorded_on GLOB '????-??-??'),
    odometer_km REAL NOT NULL CHECK(odometer_km >= 0),
    liters REAL NOT NULL CHECK(liters > 0),
    amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
    currency_code TEXT NOT NULL CHECK(currency_code GLOB '[A-Z][A-Z][A-Z]'),
    created_at TEXT NOT NULL
  );
  CREATE INDEX fuel_vehicle_date_idx ON fuel_records(vehicle_id, recorded_on, created_at);

  CREATE TABLE maintenance_records (
    id TEXT PRIMARY KEY NOT NULL,
    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    journey_id TEXT REFERENCES journeys(id) ON DELETE SET NULL,
    serviced_on TEXT NOT NULL CHECK(serviced_on GLOB '????-??-??'),
    description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 240),
    odometer_km REAL CHECK(odometer_km IS NULL OR odometer_km >= 0),
    amount_minor INTEGER CHECK(amount_minor IS NULL OR amount_minor >= 0),
    currency_code TEXT CHECK(currency_code IS NULL OR currency_code GLOB '[A-Z][A-Z][A-Z]'),
    created_at TEXT NOT NULL,
    CHECK((amount_minor IS NULL AND currency_code IS NULL) OR (amount_minor IS NOT NULL AND currency_code IS NOT NULL))
  );
  CREATE INDEX maintenance_vehicle_date_idx ON maintenance_records(vehicle_id, serviced_on, created_at);
  PRAGMA user_version = 4;
`;

const VERSION_FIVE_EXPENSE_TABLES = `
  CREATE UNIQUE INDEX journey_days_id_journey_idx ON journey_days(id, journey_id);

  CREATE TABLE journey_budgets (
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    currency_code TEXT NOT NULL CHECK(currency_code GLOB '[A-Z][A-Z][A-Z]'),
    budget_minor INTEGER NOT NULL CHECK(budget_minor >= 0),
    updated_at TEXT NOT NULL,
    PRIMARY KEY(journey_id, currency_code)
  );

  CREATE TABLE expenses (
    id TEXT PRIMARY KEY NOT NULL,
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    journey_day_id TEXT,
    category TEXT NOT NULL CHECK(category IN ('fuel', 'food', 'accommodation', 'toll', 'parking', 'maintenance', 'tickets', 'miscellaneous')),
    amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
    currency_code TEXT NOT NULL CHECK(currency_code GLOB '[A-Z][A-Z][A-Z]'),
    spent_on TEXT NOT NULL CHECK(spent_on GLOB '????-??-??'),
    notes TEXT CHECK(notes IS NULL OR length(trim(notes)) <= 1000),
    receipt_media_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(journey_day_id, journey_id) REFERENCES journey_days(id, journey_id) ON DELETE NO ACTION
  );
  CREATE INDEX expenses_journey_date_idx ON expenses(journey_id, spent_on, id);
  CREATE INDEX expenses_journey_day_idx ON expenses(journey_day_id, spent_on);
  CREATE INDEX expenses_category_currency_idx ON expenses(journey_id, currency_code, category);

  CREATE TRIGGER journey_days_clear_expense_day_link
  BEFORE DELETE ON journey_days
  BEGIN
    UPDATE expenses SET journey_day_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE journey_day_id = OLD.id;
  END;
  PRAGMA user_version = 5;
`;

const VERSION_SIX_JOURNAL_TABLES = `
  CREATE TABLE journal_entries (
    id TEXT PRIMARY KEY NOT NULL,
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    journey_day_id TEXT,
    entry_date TEXT NOT NULL CHECK(entry_date GLOB '????-??-??'),
    title TEXT CHECK(title IS NULL OR length(trim(title)) BETWEEN 1 AND 160),
    body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 20000),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(journey_day_id, journey_id) REFERENCES journey_days(id, journey_id) ON DELETE NO ACTION
  );
  CREATE INDEX journal_entries_timeline_idx ON journal_entries(journey_id, entry_date, created_at, id);
  CREATE INDEX journal_entries_day_idx ON journal_entries(journey_day_id, entry_date);
  CREATE TRIGGER journey_days_clear_journal_day_link
  BEFORE DELETE ON journey_days
  BEGIN
    UPDATE journal_entries SET journey_day_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE journey_day_id = OLD.id;
  END;
  PRAGMA user_version = 6;
`;

const VERSION_SEVEN_TRACKING_TABLES = `
  CREATE TABLE gps_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    journey_day_id TEXT,
    state TEXT NOT NULL CHECK(state IN ('recording', 'paused', 'stopped', 'recovery_needed')),
    started_at TEXT NOT NULL,
    ended_at TEXT,
    paused_duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK(paused_duration_seconds >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(journey_day_id, journey_id) REFERENCES journey_days(id, journey_id) ON DELETE NO ACTION
  );
  CREATE INDEX gps_sessions_journey_started_idx ON gps_sessions(journey_id, started_at);
  CREATE UNIQUE INDEX gps_sessions_one_active_per_journey_idx ON gps_sessions(journey_id)
    WHERE state IN ('recording', 'paused', 'recovery_needed');
  CREATE TRIGGER journey_days_clear_gps_day_link
  BEFORE DELETE ON journey_days
  BEGIN
    UPDATE gps_sessions SET journey_day_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE journey_day_id = OLD.id;
  END;

  CREATE TABLE gps_track_points (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES gps_sessions(id) ON DELETE CASCADE,
    sequence_number INTEGER NOT NULL CHECK(sequence_number >= 0),
    recorded_at TEXT NOT NULL,
    latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
    accuracy_meters REAL CHECK(accuracy_meters IS NULL OR accuracy_meters >= 0),
    altitude_meters REAL,
    speed_meters_per_second REAL CHECK(speed_meters_per_second IS NULL OR speed_meters_per_second >= 0),
    UNIQUE(session_id, sequence_number)
  );
  CREATE INDEX gps_track_points_session_order_idx ON gps_track_points(session_id, sequence_number);
  PRAGMA user_version = 7;
`;

const VERSION_EIGHT_ROUTE_TABLES = `
  CREATE TABLE planned_routes (
    id TEXT PRIMARY KEY NOT NULL,
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
    is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0, 1)),
    planned_distance_meters REAL CHECK(planned_distance_meters IS NULL OR planned_distance_meters >= 0),
    estimated_duration_seconds INTEGER CHECK(estimated_duration_seconds IS NULL OR estimated_duration_seconds >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX planned_routes_journey_idx ON planned_routes(journey_id, created_at, id);
  CREATE UNIQUE INDEX planned_routes_one_active_idx ON planned_routes(journey_id) WHERE is_active = 1;

  CREATE TABLE route_waypoints (
    id TEXT PRIMARY KEY NOT NULL,
    route_id TEXT NOT NULL REFERENCES planned_routes(id) ON DELETE CASCADE,
    sequence_number INTEGER NOT NULL CHECK(sequence_number >= 0),
    kind TEXT NOT NULL CHECK(kind IN ('origin', 'waypoint', 'destination')),
    label TEXT CHECK(label IS NULL OR length(trim(label)) <= 160),
    latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
    created_at TEXT NOT NULL,
    UNIQUE(route_id, sequence_number)
  );
  CREATE INDEX route_waypoints_route_order_idx ON route_waypoints(route_id, sequence_number);
  PRAGMA user_version = 8;
`;

const VERSION_NINE_MEDIA_TABLES = `
  CREATE TABLE media_assets (
    id TEXT PRIMARY KEY NOT NULL,
    journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
    journey_day_id TEXT REFERENCES journey_days(id) ON DELETE SET NULL,
    journal_entry_id TEXT REFERENCES journal_entries(id) ON DELETE SET NULL,
    expense_id TEXT REFERENCES expenses(id) ON DELETE SET NULL,
    media_type TEXT NOT NULL CHECK(media_type IN ('photo', 'video', 'document', 'receipt')),
    provenance TEXT NOT NULL CHECK(provenance IN ('gallery_reference', 'document_reference', 'managed_highlight')),
    source_uri TEXT,
    managed_relative_path TEXT,
    file_name TEXT NOT NULL CHECK(length(trim(file_name)) BETWEEN 1 AND 240),
    mime_type TEXT,
    caption TEXT CHECK(caption IS NULL OR length(trim(caption)) <= 1000),
    tags_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(tags_json)),
    captured_at TEXT,
    latitude REAL CHECK(latitude IS NULL OR latitude BETWEEN -90 AND 90),
    longitude REAL CHECK(longitude IS NULL OR longitude BETWEEN -180 AND 180),
    availability TEXT NOT NULL DEFAULT 'available' CHECK(availability IN ('available', 'permission_expired', 'missing')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK((provenance = 'managed_highlight' AND managed_relative_path IS NOT NULL AND source_uri IS NULL)
      OR (provenance <> 'managed_highlight' AND source_uri IS NOT NULL AND managed_relative_path IS NULL)),
    CHECK((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL))
  );
  CREATE INDEX media_assets_journey_idx ON media_assets(journey_id, captured_at, created_at);
  CREATE INDEX media_assets_day_idx ON media_assets(journey_day_id, captured_at);
  CREATE INDEX media_assets_journal_idx ON media_assets(journal_entry_id);
  CREATE INDEX media_assets_expense_idx ON media_assets(expense_id);
  CREATE UNIQUE INDEX media_assets_managed_path_idx ON media_assets(managed_relative_path) WHERE managed_relative_path IS NOT NULL;
  CREATE TRIGGER journey_days_clear_media_day_link
  BEFORE DELETE ON journey_days
  BEGIN
    UPDATE media_assets SET journey_day_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE journey_day_id = OLD.id;
  END;
  CREATE TRIGGER journal_entries_clear_media_link
  BEFORE DELETE ON journal_entries
  BEGIN
    UPDATE media_assets SET journal_entry_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE journal_entry_id = OLD.id;
  END;
  CREATE TRIGGER expenses_clear_media_link
  BEFORE DELETE ON expenses
  BEGIN
    UPDATE media_assets SET expense_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE expense_id = OLD.id;
  END;
  CREATE TRIGGER media_assets_validate_associations_insert
  BEFORE INSERT ON media_assets
  WHEN (NEW.journey_day_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM journey_days WHERE id = NEW.journey_day_id AND journey_id = NEW.journey_id))
    OR (NEW.journal_entry_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM journal_entries WHERE id = NEW.journal_entry_id AND journey_id = NEW.journey_id))
    OR (NEW.expense_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM expenses WHERE id = NEW.expense_id AND journey_id = NEW.journey_id))
  BEGIN SELECT RAISE(ABORT, 'media association must belong to the same journey'); END;
  CREATE TRIGGER media_assets_validate_associations_update
  BEFORE UPDATE OF journey_id, journey_day_id, journal_entry_id, expense_id ON media_assets
  WHEN (NEW.journey_day_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM journey_days WHERE id = NEW.journey_day_id AND journey_id = NEW.journey_id))
    OR (NEW.journal_entry_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM journal_entries WHERE id = NEW.journal_entry_id AND journey_id = NEW.journey_id))
    OR (NEW.expense_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM expenses WHERE id = NEW.expense_id AND journey_id = NEW.journey_id))
  BEGIN SELECT RAISE(ABORT, 'media association must belong to the same journey'); END;
  PRAGMA user_version = 9;
`;

const VERSION_TEN_MEDIA_RECEIPT_LINK = `
  CREATE TRIGGER media_assets_sync_receipt_insert
  AFTER INSERT ON media_assets
  WHEN NEW.media_type = 'receipt' AND NEW.expense_id IS NOT NULL
  BEGIN UPDATE expenses SET receipt_media_id = NEW.id, updated_at = NEW.updated_at WHERE id = NEW.expense_id AND journey_id = NEW.journey_id; END;
  CREATE TRIGGER media_assets_sync_receipt_update
  AFTER UPDATE OF media_type, expense_id ON media_assets
  BEGIN
    UPDATE expenses SET receipt_media_id = NULL, updated_at = NEW.updated_at WHERE receipt_media_id = OLD.id;
    UPDATE expenses SET receipt_media_id = NEW.id, updated_at = NEW.updated_at
      WHERE NEW.media_type = 'receipt' AND NEW.expense_id IS NOT NULL AND id = NEW.expense_id AND journey_id = NEW.journey_id;
  END;
  CREATE TRIGGER media_assets_clear_expense_receipt
  BEFORE DELETE ON media_assets
  BEGIN UPDATE expenses SET receipt_media_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE receipt_media_id = OLD.id; END;
  PRAGMA user_version = 10;
`;

const VERSION_ELEVEN_GPS_SEGMENTS = `
  ALTER TABLE gps_sessions ADD COLUMN active_segment_number INTEGER NOT NULL DEFAULT 0 CHECK(active_segment_number >= 0);
  ALTER TABLE gps_track_points ADD COLUMN segment_number INTEGER NOT NULL DEFAULT 0 CHECK(segment_number >= 0);
  CREATE INDEX gps_track_points_session_segment_order_idx ON gps_track_points(session_id, segment_number, sequence_number);
  PRAGMA user_version = 11;
`;

const VERSION_TWELVE_GPS_PAUSE_CLOCK = `
  ALTER TABLE gps_sessions ADD COLUMN paused_at TEXT;
  UPDATE gps_sessions SET paused_at = updated_at WHERE state IN ('paused', 'recovery_needed');
  PRAGMA user_version = 12;
`;

const VERSION_THIRTEEN_DAY_STOPS = `
  CREATE TABLE journey_day_stops (
    id TEXT PRIMARY KEY NOT NULL,
    journey_day_id TEXT NOT NULL REFERENCES journey_days(id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK(position >= 0),
    place_name TEXT NOT NULL CHECK(length(trim(place_name)) BETWEEN 1 AND 160),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(journey_day_id, position)
  );
  CREATE INDEX journey_day_stops_order_idx ON journey_day_stops(journey_day_id, position);
  PRAGMA user_version = 13;
`;

const VERSION_FOURTEEN_STOP_PROGRESS = `
  ALTER TABLE journey_day_stops ADD COLUMN status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'ongoing', 'completed'));
  ALTER TABLE journey_day_stops ADD COLUMN arrived_at TEXT;
  ALTER TABLE journey_day_stops ADD COLUMN departed_at TEXT;
  PRAGMA user_version = 14;
`;

const VERSION_FIFTEEN_STOP_GPS_DETOURS = `
  ALTER TABLE journey_day_stops ADD COLUMN completed_latitude REAL CHECK(completed_latitude IS NULL OR completed_latitude BETWEEN -90 AND 90);
  ALTER TABLE journey_day_stops ADD COLUMN completed_longitude REAL CHECK(completed_longitude IS NULL OR completed_longitude BETWEEN -180 AND 180);
  ALTER TABLE journey_day_stops ADD COLUMN stop_type TEXT NOT NULL DEFAULT 'planned' CHECK(stop_type IN ('planned', 'detour'));
  PRAGMA user_version = 15;
`;

const VERSION_SIXTEEN_STOP_DETAILS = `
  ALTER TABLE journey_day_stops ADD COLUMN notes TEXT;
  ALTER TABLE journey_day_stops ADD COLUMN arrived_latitude REAL CHECK(arrived_latitude IS NULL OR arrived_latitude BETWEEN -90 AND 90);
  ALTER TABLE journey_day_stops ADD COLUMN arrived_longitude REAL CHECK(arrived_longitude IS NULL OR arrived_longitude BETWEEN -180 AND 180);
  ALTER TABLE expenses ADD COLUMN journey_day_stop_id TEXT REFERENCES journey_day_stops(id) ON DELETE SET NULL;
  ALTER TABLE media_assets ADD COLUMN journey_day_stop_id TEXT REFERENCES journey_day_stops(id) ON DELETE SET NULL;
  CREATE INDEX expenses_day_stop_idx ON expenses(journey_day_stop_id);
  CREATE INDEX media_assets_day_stop_idx ON media_assets(journey_day_stop_id);
  CREATE TRIGGER expenses_validate_day_stop_insert
  BEFORE INSERT ON expenses WHEN NEW.journey_day_stop_id IS NOT NULL
  BEGIN
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM journey_day_stops s WHERE s.id = NEW.journey_day_stop_id AND s.journey_day_id = NEW.journey_day_id)
      THEN RAISE(ABORT, 'expense stop must belong to the selected day') END;
  END;
  CREATE TRIGGER expenses_validate_day_stop_update
  BEFORE UPDATE OF journey_day_stop_id, journey_day_id ON expenses WHEN NEW.journey_day_stop_id IS NOT NULL
  BEGIN
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM journey_day_stops s WHERE s.id = NEW.journey_day_stop_id AND s.journey_day_id = NEW.journey_day_id)
      THEN RAISE(ABORT, 'expense stop must belong to the selected day') END;
  END;
  CREATE TRIGGER media_validate_day_stop_insert
  BEFORE INSERT ON media_assets WHEN NEW.journey_day_stop_id IS NOT NULL
  BEGIN
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM journey_day_stops s WHERE s.id = NEW.journey_day_stop_id AND s.journey_day_id = NEW.journey_day_id)
      THEN RAISE(ABORT, 'media stop must belong to the selected day') END;
  END;
  CREATE TRIGGER media_validate_day_stop_update
  BEFORE UPDATE OF journey_day_stop_id, journey_day_id ON media_assets WHEN NEW.journey_day_stop_id IS NOT NULL
  BEGIN
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM journey_day_stops s WHERE s.id = NEW.journey_day_stop_id AND s.journey_day_id = NEW.journey_day_id)
      THEN RAISE(ABORT, 'media stop must belong to the selected day') END;
  END;
  PRAGMA user_version = 16;
`;

const VERSION_SEVENTEEN_EVENT_TIMES = `
  ALTER TABLE expenses ADD COLUMN spent_time TEXT CHECK(spent_time IS NULL OR spent_time GLOB '[0-2][0-9]:[0-5][0-9]');
  ALTER TABLE journal_entries ADD COLUMN entry_time TEXT CHECK(entry_time IS NULL OR entry_time GLOB '[0-2][0-9]:[0-5][0-9]');
  ALTER TABLE odometer_records ADD COLUMN recorded_time TEXT CHECK(recorded_time IS NULL OR recorded_time GLOB '[0-2][0-9]:[0-5][0-9]');
  ALTER TABLE fuel_records ADD COLUMN recorded_time TEXT CHECK(recorded_time IS NULL OR recorded_time GLOB '[0-2][0-9]:[0-5][0-9]');
  ALTER TABLE maintenance_records ADD COLUMN serviced_time TEXT CHECK(serviced_time IS NULL OR serviced_time GLOB '[0-2][0-9]:[0-5][0-9]');
  PRAGMA user_version = 17;
`;

const VERSION_EIGHTEEN_PLANNED_TIMES = `
  ALTER TABLE journeys ADD COLUMN planned_start_time TEXT CHECK(planned_start_time IS NULL OR planned_start_time GLOB '[0-2][0-9]:[0-5][0-9]');
  ALTER TABLE journey_days ADD COLUMN travel_time TEXT CHECK(travel_time IS NULL OR travel_time GLOB '[0-2][0-9]:[0-5][0-9]');
  PRAGMA user_version = 18;
`;

const VERSION_NINETEEN_PLACE_PLANNING = `
  ALTER TABLE journey_day_stops ADD COLUMN planned_latitude REAL CHECK(planned_latitude BETWEEN -90 AND 90);
  ALTER TABLE journey_day_stops ADD COLUMN planned_longitude REAL CHECK(planned_longitude BETWEEN -180 AND 180);
  ALTER TABLE journey_day_stops ADD COLUMN planned_leg_km REAL CHECK(planned_leg_km >= 0);
  ALTER TABLE journey_day_stops ADD COLUMN planned_leg_minutes REAL CHECK(planned_leg_minutes >= 0);
  ALTER TABLE itinerary_items ADD COLUMN journey_day_stop_id TEXT REFERENCES journey_day_stops(id) ON DELETE SET NULL;
  CREATE INDEX itinerary_items_day_stop_idx ON itinerary_items(journey_day_stop_id);
  CREATE TRIGGER itinerary_items_validate_stop_insert BEFORE INSERT ON itinerary_items WHEN NEW.journey_day_stop_id IS NOT NULL
  BEGIN
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM journey_day_stops s WHERE s.id = NEW.journey_day_stop_id AND s.journey_day_id = NEW.journey_day_id)
      THEN RAISE(ABORT, 'activity stop must belong to the selected day') END;
  END;
  CREATE TRIGGER itinerary_items_validate_stop_update BEFORE UPDATE OF journey_day_stop_id, journey_day_id ON itinerary_items WHEN NEW.journey_day_stop_id IS NOT NULL
  BEGIN
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM journey_day_stops s WHERE s.id = NEW.journey_day_stop_id AND s.journey_day_id = NEW.journey_day_id)
      THEN RAISE(ABORT, 'activity stop must belong to the selected day') END;
  END;
  CREATE TABLE vehicle_accessories (
    id TEXT PRIMARY KEY NOT NULL,
    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
    journey_id TEXT REFERENCES journeys(id) ON DELETE SET NULL,
    purchased_on TEXT NOT NULL CHECK(purchased_on GLOB '????-??-??'),
    purchased_time TEXT CHECK(purchased_time IS NULL OR purchased_time GLOB '[0-2][0-9]:[0-5][0-9]'),
    description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 240),
    odometer_km REAL CHECK(odometer_km IS NULL OR odometer_km >= 0),
    amount_minor INTEGER CHECK(amount_minor IS NULL OR amount_minor >= 0),
    currency_code TEXT CHECK(currency_code IS NULL OR currency_code GLOB '[A-Z][A-Z][A-Z]'),
    created_at TEXT NOT NULL,
    CHECK((amount_minor IS NULL AND currency_code IS NULL) OR (amount_minor IS NOT NULL AND currency_code IS NOT NULL))
  );
  CREATE INDEX vehicle_accessories_vehicle_date_idx ON vehicle_accessories(vehicle_id, purchased_on, created_at);
  PRAGMA user_version = 19;
`;

const VERSION_TWENTY_PLACE_VISITS = `
  ALTER TABLE journey_day_stops ADD COLUMN visit_status TEXT NOT NULL DEFAULT 'pending' CHECK(visit_status IN ('pending', 'arrived', 'completed'));
  ALTER TABLE journey_day_stops ADD COLUMN physical_departure_at TEXT;
  UPDATE journey_day_stops SET visit_status = CASE status WHEN 'ongoing' THEN 'arrived' WHEN 'completed' THEN 'completed' ELSE 'pending' END;
  PRAGMA user_version = 20;
`;

const VERSION_TWENTY_ONE_JOURNEY_ENDPOINTS = `
  ALTER TABLE journeys ADD COLUMN start_location TEXT CHECK(start_location IS NULL OR length(trim(start_location)) BETWEEN 1 AND 160);
  ALTER TABLE journeys ADD COLUMN end_location TEXT CHECK(end_location IS NULL OR length(trim(end_location)) BETWEEN 1 AND 160);
  ALTER TABLE journeys ADD COLUMN started_at TEXT;
  ALTER TABLE journeys ADD COLUMN started_latitude REAL CHECK(started_latitude IS NULL OR started_latitude BETWEEN -90 AND 90);
  ALTER TABLE journeys ADD COLUMN started_longitude REAL CHECK(started_longitude IS NULL OR started_longitude BETWEEN -180 AND 180);
  ALTER TABLE journeys ADD COLUMN reached_at TEXT;
  ALTER TABLE journeys ADD COLUMN reached_latitude REAL CHECK(reached_latitude IS NULL OR reached_latitude BETWEEN -90 AND 90);
  ALTER TABLE journeys ADD COLUMN reached_longitude REAL CHECK(reached_longitude IS NULL OR reached_longitude BETWEEN -180 AND 180);
  ALTER TABLE journeys ADD COLUMN opening_odometer_km REAL CHECK(opening_odometer_km IS NULL OR opening_odometer_km >= 0);
  ALTER TABLE journeys ADD COLUMN closing_odometer_km REAL CHECK(closing_odometer_km IS NULL OR closing_odometer_km >= 0);
  ALTER TABLE odometer_records ADD COLUMN event_type TEXT NOT NULL DEFAULT 'manual' CHECK(event_type IN ('manual', 'journey_start', 'journey_end'));
  CREATE UNIQUE INDEX odometer_journey_endpoint_idx ON odometer_records(journey_id, event_type)
    WHERE journey_id IS NOT NULL AND event_type IN ('journey_start', 'journey_end');
  PRAGMA user_version = 21;
`;

export async function initializeJourneySchema(database: SQLiteDatabase): Promise<void> {
  const versionResult = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  let version = versionResult?.user_version ?? 0;

  if (version > CURRENT_DATABASE_VERSION) {
    throw new Error('This journey database was created by a newer version of MyJourney.');
  }

  if (version === 0) {
    await database.withTransactionAsync(async () => {
      await database.execAsync(VERSION_ONE_SCHEMA);
    });
    version = 1;
  }

  if (version === 1) {
    await migrateJourneyVersionOneToTwo(database);
    version = 2;
  }

  if (version === 2) {
    await migrateJourneyVersionTwoToThree(database);
    version = 3;
  }

  if (version === 3) {
    await migrateJourneyVersionThreeToFour(database);
    version = 4;
  }

  if (version === 4) {
    await migrateJourneyVersionFourToFive(database);
    version = 5;
  }

  if (version === 5) {
    await migrateJourneyVersionFiveToSix(database);
    version = 6;
  }

  if (version === 6) {
    await migrateJourneyVersionSixToSeven(database);
    version = 7;
  }

  if (version === 7) {
    await migrateJourneyVersionSevenToEight(database);
    version = 8;
  }

  if (version === 8) {
    await migrateJourneyVersionEightToNine(database);
    version = 9;
  }

  if (version === 9) {
    await migrateJourneyVersionNineToTen(database);
    version = 10;
  }
  if (version === 10) {
    await migrateJourneyVersionTenToEleven(database);
    version = 11;
  }
  if (version === 11) {
    await migrateJourneyVersionElevenToTwelve(database);
    version = 12;
  }
  if (version === 12) {
    await migrateJourneyVersionTwelveToThirteen(database);
    version = 13;
  }
  if (version === 13) {
    await migrateJourneyVersionThirteenToFourteen(database);
    version = 14;
  }
  if (version === 14) {
    await migrateJourneyVersionFourteenToFifteen(database);
    version = 15;
  }
  if (version === 15) {
    await migrateJourneyVersionFifteenToSixteen(database);
    version = 16;
  }
  if (version === 16) {
    await migrateJourneyVersionSixteenToSeventeen(database);
    version = 17;
  }
  if (version === 17) {
    await migrateJourneyVersionSeventeenToEighteen(database);
    version = 18;
  }
  if (version === 18) {
    await migrateJourneyVersionEighteenToNineteen(database);
    version = 19;
  }
  if (version === 19) {
    await database.withTransactionAsync(async () => { await database.execAsync(VERSION_TWENTY_PLACE_VISITS); });
    version = 20;
  }
  if (version === 20) {
    await migrateJourneyVersionTwentyToTwentyOne(database);
  }
}

export async function migrateJourneyVersionTwentyToTwentyOne(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_TWENTY_ONE_JOURNEY_ENDPOINTS);
  });
}

export async function migrateJourneyVersionSixToSeven(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_SEVEN_TRACKING_TABLES);
  });
}

export async function migrateJourneyVersionSevenToEight(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_EIGHT_ROUTE_TABLES);
  });
}

export async function migrateJourneyVersionEightToNine(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_NINE_MEDIA_TABLES);
  });
}

export async function migrateJourneyVersionNineToTen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_TEN_MEDIA_RECEIPT_LINK);
  });
}

export async function migrateJourneyVersionTenToEleven(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_ELEVEN_GPS_SEGMENTS);
  });
}

export async function migrateJourneyVersionElevenToTwelve(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_TWELVE_GPS_PAUSE_CLOCK);
  });
}

export async function migrateJourneyVersionTwelveToThirteen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_THIRTEEN_DAY_STOPS); });
}

export async function migrateJourneyVersionThirteenToFourteen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_FOURTEEN_STOP_PROGRESS); });
}

export async function migrateJourneyVersionFourteenToFifteen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_FIFTEEN_STOP_GPS_DETOURS); });
}

export async function migrateJourneyVersionFifteenToSixteen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_SIXTEEN_STOP_DETAILS); });
}

export async function migrateJourneyVersionSixteenToSeventeen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_SEVENTEEN_EVENT_TIMES); });
}

export async function migrateJourneyVersionSeventeenToEighteen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_EIGHTEEN_PLANNED_TIMES); });
}

export async function migrateJourneyVersionEighteenToNineteen(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => { await database.execAsync(VERSION_NINETEEN_PLACE_PLANNING); });
}

export async function migrateJourneyVersionOneToTwo(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_TWO_JOURNEYS_TABLE);
    await database.execAsync(`
      INSERT INTO journeys_v2
        (id, title, mode, description, lifecycle, created_at, planned_start_date)
      SELECT id, title, mode, description, lifecycle, created_at, planned_start_date
      FROM journeys;
    `);

    const oldCount = await database.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM journeys;',
    );
    const newCount = await database.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM journeys_v2;',
    );
    if (oldCount?.count !== newCount?.count) {
      throw new Error('Journey migration row count verification failed.');
    }

    await database.execAsync(`
      DROP INDEX IF EXISTS journeys_created_at_idx;
      DROP TABLE journeys;
      ALTER TABLE journeys_v2 RENAME TO journeys;
      CREATE INDEX journeys_created_at_idx ON journeys(created_at DESC, id DESC);
      PRAGMA user_version = 2;
    `);
  });
}

export async function migrateJourneyVersionTwoToThree(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_THREE_ITINERARY_TABLES);
  });
}

export async function migrateJourneyVersionThreeToFour(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_FOUR_VEHICLE_TABLES);
  });
}

export async function migrateJourneyVersionFourToFive(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_FIVE_EXPENSE_TABLES);
  });
}

export async function migrateJourneyVersionFiveToSix(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    await database.execAsync(VERSION_SIX_JOURNAL_TABLES);
  });
}
