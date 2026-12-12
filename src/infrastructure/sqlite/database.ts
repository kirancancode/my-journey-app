import * as SQLite from 'expo-sqlite';
import { initializeJourneySchema } from './schema';

const DATABASE_NAME = 'myjourney.db';

export async function openJourneyDatabase(): Promise<SQLite.SQLiteDatabase> {
  const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await database.execAsync('PRAGMA foreign_keys = ON;');
  await initializeJourneySchema(database);

  return database;
}
