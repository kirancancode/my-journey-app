import type { BackupKind, BackupMediaPayload, InspectedBackup } from '../infrastructure/backup/archive.ts';
import { createBackupArchive, inspectBackupArchive, previewBackup } from '../infrastructure/backup/archive.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import { CURRENT_DATABASE_VERSION, initializeJourneySchema } from '../infrastructure/sqlite/schema.ts';
import type { MediaAsset } from '../domain/media.ts';
import { includeMediaFileInPortableExport } from '../domain/media.ts';
import { SQLiteMediaRepository } from '../infrastructure/sqlite/SQLiteMediaRepository.ts';
import { createLocalId } from '../domain/ids.ts';

export async function createDatabaseBackup(database: SQLiteDatabase, kind: BackupKind, createdAt = new Date().toISOString(), media: readonly BackupMediaPayload[] = []): Promise<Uint8Array> {
  const selectedMedia = kind === 'complete' && media.length === 0 ? await readManagedHighlights(database) : media;
  let snapshot!: Uint8Array;
  let journeys!: { id: string }[];
  let version!: { user_version: number } | null;
  await database.withTransactionAsync(async () => {
    snapshot = await database.serializeAsync();
    journeys = await database.getAllAsync<{ id: string }>('SELECT id FROM journeys ORDER BY id;');
    version = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  });
  const schemaVersion = version?.user_version ?? 0;
  if (schemaVersion < 1 || schemaVersion > CURRENT_DATABASE_VERSION) throw new Error('Local database schema version is unsupported for backup.');
  return createBackupArchive({ databaseBytes: snapshot, databaseSchemaVersion: schemaVersion, journeyIds: journeys.map((row) => row.id), createdAt, backupKind: kind, media: selectedMedia });
}

export function inspectDatabaseBackup(bytes: Uint8Array): InspectedBackup {
  return inspectBackupArchive(bytes, CURRENT_DATABASE_VERSION);
}

export async function previewDatabaseBackup(
  database: SQLiteDatabase,
  inspected: InspectedBackup,
  validate: (backup: InspectedBackup) => Promise<string[]> = validateSnapshot,
) {
  const importedJourneyIds = await validate(inspected);
  const local = await database.getAllAsync<{ id: string }>('SELECT id FROM journeys ORDER BY id;');
  if (importedJourneyIds.length !== inspected.manifest.journeyIds.length || importedJourneyIds.some((id, index) => id !== inspected.manifest.journeyIds[index])) {
    throw new Error('Backup manifest journey list does not match its database.');
  }
  return previewBackup(inspected.manifest, local.map((row) => row.id));
}

export async function validateSnapshot(inspected: InspectedBackup): Promise<string[]> {
  const { deserializeDatabaseAsync } = await import('expo-sqlite');
  const staging = await deserializeDatabaseAsync(inspected.databaseBytes);
  try {
    const integrity = await staging.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check;');
    if (integrity?.integrity_check !== 'ok') throw new Error('Backup database integrity check failed.');
    const version = await staging.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    if (!version || version.user_version !== inspected.manifest.databaseSchemaVersion || version.user_version > CURRENT_DATABASE_VERSION) throw new Error('Backup database version does not match its manifest or is newer than this app.');
    await staging.execAsync('PRAGMA foreign_keys = ON;');
    await initializeJourneySchema(staging);
    const foreignKeyErrors = await staging.getAllAsync<{ table: string }>('PRAGMA foreign_key_check;');
    if (foreignKeyErrors.length > 0) throw new Error('Backup database contains invalid relationships.');
    const journeys = await staging.getAllAsync<{ id: string }>('SELECT id FROM journeys ORDER BY id;');
    return journeys.map((row) => row.id);
  } finally {
    await staging.closeAsync();
  }
}

export async function restoreDatabaseBackup(
  database: SQLiteDatabase,
  inspected: InspectedBackup,
  confirmed: boolean,
  saveRecoveryArchive: (archive: Uint8Array) => Promise<void>,
): Promise<void> {
  const { backupDatabaseAsync, deserializeDatabaseAsync } = await import('expo-sqlite');
  const { appManagedFile, saveManagedBytes } = await import('../infrastructure/files/ExpoDocumentProvider.ts');
  if (!confirmed) throw new Error('Confirm the restore preview before replacing local data.');
  const importedIds = await validateSnapshot(inspected);
  if (importedIds.length !== inspected.manifest.journeyIds.length || importedIds.some((id, index) => id !== inspected.manifest.journeyIds[index])) throw new Error('Backup manifest journey list does not match its database.');

  const staging = await deserializeDatabaseAsync(inspected.databaseBytes);
  const createdFiles: Array<{ exists: boolean; delete(): void }> = [];
  let recoveryStaging: SQLiteDatabase | undefined;
  let currentSnapshot: Uint8Array | undefined;
  let replacementStarted = false;
  try {
    await staging.execAsync('PRAGMA foreign_keys = ON;');
    await initializeJourneySchema(staging);
    const integrity = await staging.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check;');
    const foreignErrors = await staging.getAllAsync<{ table: string }>('PRAGMA foreign_key_check;');
    if (integrity?.integrity_check !== 'ok' || foreignErrors.length) throw new Error('Backup staging validation failed.');

    const managed = await staging.getAllAsync<{ id: string; managed_relative_path: string; availability: string }>("SELECT id, managed_relative_path, availability FROM media_assets WHERE provenance = 'managed_highlight';");
    const referencedArchivePaths = new Set(managed.map((media) => `media/${media.managed_relative_path}`));
    for (const path of inspected.mediaFiles.keys()) if (!referencedArchivePaths.has(path)) throw new Error('Backup contains a media file that is not referenced by its database.');
    const restorePrefix = `journeys/${createLocalId('restore')}/highlights`;
    for (const media of managed) {
      const archivePath = `media/${media.managed_relative_path}`;
      const bytes = inspected.mediaFiles.get(archivePath);
      if (!bytes) {
        await staging.runAsync("UPDATE media_assets SET availability = 'missing', updated_at = ? WHERE id = ?;", new Date().toISOString(), media.id);
        continue;
      }
      const name = media.managed_relative_path.split('/').at(-1) ?? `${media.id}.bin`;
      const relativePath = `${restorePrefix}/${name}`;
      await saveManagedBytes(relativePath, bytes);
      const file = appManagedFile(relativePath);
      createdFiles.push(file);
      await staging.runAsync("UPDATE media_assets SET managed_relative_path = ?, availability = 'available', updated_at = ? WHERE id = ?;", relativePath, new Date().toISOString(), media.id);
    }
    await staging.runAsync("UPDATE media_assets SET availability = 'permission_expired', updated_at = ? WHERE provenance <> 'managed_highlight';", new Date().toISOString());
    const foreignErrorsAfterMedia = await staging.getAllAsync<{ table: string }>('PRAGMA foreign_key_check;');
    if (foreignErrorsAfterMedia.length) throw new Error('Restored media associations are invalid.');

    const recovery = await createDatabaseBackup(database, 'complete');
    await saveRecoveryArchive(recovery);
    currentSnapshot = await database.serializeAsync();
    replacementStarted = true;
    await backupDatabaseAsync({ sourceDatabase: staging, destDatabase: database });
    // Ensure the destination now has the imported migrated schema before returning success.
    const restoredVersion = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    if (restoredVersion?.user_version !== CURRENT_DATABASE_VERSION) throw new Error('Restored database version could not be verified.');
  } catch (error) {
    if (replacementStarted && currentSnapshot) {
      try {
        recoveryStaging = await deserializeDatabaseAsync(currentSnapshot);
        await backupDatabaseAsync({ sourceDatabase: recoveryStaging, destDatabase: database });
      } catch {
        throw new Error('Restore failed after replacement began. The saved pre-restore recovery archive is required to recover your library.');
      }
    }
    for (const file of createdFiles) { try { if (file.exists) file.delete(); } catch { /* keep recovery archive as the source of truth */ } }
    throw error;
  } finally {
    await staging.closeAsync();
    await recoveryStaging?.closeAsync();
  }
}

async function readManagedHighlights(database: SQLiteDatabase): Promise<BackupMediaPayload[]> {
  const { appManagedFile } = await import('../infrastructure/files/ExpoDocumentProvider.ts');
  const repository = new SQLiteMediaRepository(database);
  const journeys = await database.getAllAsync<{ id: string }>('SELECT id FROM journeys;');
  const payloads: BackupMediaPayload[] = [];
  for (const journey of journeys) {
    for (const asset of await repository.listForJourney(journey.id)) {
      if (!includeMediaFileInPortableExport(asset)) continue;
      try {
        const file = appManagedFile(asset.managedRelativePath!);
        if (!file.exists) {
          await repository.setAvailability(asset.id, asset.journeyId, 'missing', new Date().toISOString());
          continue;
        }
        payloads.push({ asset, data: await file.bytes() });
      } catch {
        await repository.setAvailability(asset.id, asset.journeyId, 'missing', new Date().toISOString());
      }
    }
  }
  return payloads;
}
