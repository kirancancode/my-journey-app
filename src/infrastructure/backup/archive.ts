import type { MediaAsset } from '../../domain/media.ts';
import { includeMediaFileInPortableExport } from '../../domain/media.ts';
import { decodeZipStore, encodeZipStore, isSafeArchivePath } from './zipStore.ts';
import { sha256, utf8Bytes, utf8String } from './sha256.ts';

export type BackupKind = 'essential' | 'complete';
export interface BackupMediaPayload { asset: MediaAsset; data: Uint8Array }
export interface BackupFileManifest { path: string; sizeBytes: number; sha256: string }
export interface BackupManifest {
  formatId: 'myjourney-backup'; formatVersion: 1; databaseSchemaVersion: number;
  createdAt: string; backupKind: BackupKind; journeyIds: string[]; files: BackupFileManifest[];
}
export interface InspectedBackup { manifest: BackupManifest; databaseBytes: Uint8Array; mediaFiles: Map<string, Uint8Array> }

const MANIFEST_PATH = 'manifest.json', DATABASE_PATH = 'database/myjourney.sqlite';
const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;

export function createBackupArchive(input: {
  databaseBytes: Uint8Array; databaseSchemaVersion: number; journeyIds: string[]; createdAt: string;
  backupKind: BackupKind; media?: readonly BackupMediaPayload[];
}): Uint8Array {
  if (!Number.isInteger(input.databaseSchemaVersion) || input.databaseSchemaVersion < 1) throw new Error('Invalid database schema version.');
  if (!hasSqliteHeader(input.databaseBytes)) throw new Error('Database snapshot is not a SQLite database.');
  const entries = [{ path: DATABASE_PATH, data: input.databaseBytes }];
  if (input.backupKind === 'complete') {
    for (const item of input.media ?? []) {
      if (!includeMediaFileInPortableExport(item.asset)) continue;
      const path = `media/${item.asset.managedRelativePath}`;
      if (!isSafeArchivePath(path)) throw new Error('Managed media path is unsafe.');
      entries.push({ path, data: item.data });
    }
  }
  const manifest: BackupManifest = {
    formatId: 'myjourney-backup', formatVersion: 1, databaseSchemaVersion: input.databaseSchemaVersion,
    createdAt: input.createdAt, backupKind: input.backupKind,
    journeyIds: [...new Set(input.journeyIds)].sort(),
    files: entries.map(({ path, data }) => ({ path, sizeBytes: data.byteLength, sha256: sha256(data) })),
  };
  return encodeZipStore([{ path: MANIFEST_PATH, data: utf8Bytes(JSON.stringify(manifest)) }, ...entries]);
}

export function inspectBackupArchive(archive: Uint8Array, currentSchemaVersion: number): InspectedBackup {
  const entries = decodeZipStore(archive);
  const byPath = new Map(entries.map((entry) => [entry.path, entry.data]));
  const manifestBytes = byPath.get(MANIFEST_PATH);
  if (!manifestBytes || manifestBytes.byteLength > MAX_MANIFEST_BYTES) throw new Error('Backup manifest is missing or too large.');
  let candidate: unknown;
  try { candidate = JSON.parse(utf8String(manifestBytes)); } catch { throw new Error('Backup manifest is invalid JSON.'); }
  const manifest = validateManifest(candidate, currentSchemaVersion);
  if (entries.length !== manifest.files.length + 1) throw new Error('Backup contains files that are not listed in its manifest.');
  const mediaFiles = new Map<string, Uint8Array>();
  let databaseBytes: Uint8Array | undefined;
  const listed = new Set<string>();
  for (const file of manifest.files) {
    if (listed.has(file.path) || !isSafeArchivePath(file.path)) throw new Error('Backup manifest contains duplicate or unsafe paths.');
    listed.add(file.path);
    const data = byPath.get(file.path);
    if (!data || data.byteLength !== file.sizeBytes || sha256(data) !== file.sha256) throw new Error(`Backup integrity check failed for ${file.path}.`);
    if (file.path === DATABASE_PATH) databaseBytes = data;
    else if (file.path.startsWith('media/') && manifest.backupKind === 'complete') mediaFiles.set(file.path, data);
    else throw new Error('Backup contains an unsupported payload path.');
  }
  if (!databaseBytes || !hasSqliteHeader(databaseBytes)) throw new Error('Backup SQLite database payload is missing or invalid.');
  for (const path of byPath.keys()) if (path !== MANIFEST_PATH && !listed.has(path)) throw new Error('Backup contains an unlisted payload.');
  return { manifest, databaseBytes, mediaFiles };
}

export function previewBackup(manifest: BackupManifest, localJourneyIds: readonly string[]) {
  const local = new Set(localJourneyIds);
  const matchingJourneyIds = manifest.journeyIds.filter((id) => local.has(id));
  return {
    backupKind: manifest.backupKind,
    databaseSchemaVersion: manifest.databaseSchemaVersion,
    journeyCount: manifest.journeyIds.length,
    highlightFileCount: manifest.files.filter((file) => file.path.startsWith('media/')).length,
    matchingJourneyIds,
    replacementRequired: localJourneyIds.length > 0,
  };
}

function validateManifest(value: unknown, currentSchemaVersion: number): BackupManifest {
  if (!value || typeof value !== 'object') throw new Error('Backup manifest is invalid.');
  const m = value as Partial<BackupManifest>;
  if (m.formatId !== 'myjourney-backup' || m.formatVersion !== 1) throw new Error('This backup format is not supported.');
  if (!Number.isInteger(m.databaseSchemaVersion) || (m.databaseSchemaVersion as number) < 1 || (m.databaseSchemaVersion as number) > currentSchemaVersion) throw new Error('This backup database version is not supported by this app.');
  if (typeof m.createdAt !== 'string' || !Number.isFinite(Date.parse(m.createdAt))) throw new Error('Backup timestamp is invalid.');
  if (m.backupKind !== 'essential' && m.backupKind !== 'complete') throw new Error('Backup type is invalid.');
  if (!Array.isArray(m.journeyIds) || m.journeyIds.some((id) => typeof id !== 'string' || !id.trim()) || new Set(m.journeyIds).size !== m.journeyIds.length) throw new Error('Backup journey identifiers are invalid.');
  if (!Array.isArray(m.files) || m.files.length < 1 || m.files.length > 10_000) throw new Error('Backup file list is invalid.');
  if (m.files.filter((file) => file?.path === DATABASE_PATH).length !== 1) throw new Error('Backup must include exactly one database snapshot.');
  for (const file of m.files) {
    if (!file || typeof file.path !== 'string' || !Number.isInteger(file.sizeBytes) || file.sizeBytes < 0 || typeof file.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Backup file metadata is invalid.');
    if (file.path !== DATABASE_PATH && (m.backupKind !== 'complete' || !file.path.startsWith('media/'))) throw new Error('Backup file path does not match backup type.');
  }
  return m as BackupManifest;
}

function hasSqliteHeader(bytes: Uint8Array): boolean {
  const header = [0x53,0x51,0x4c,0x69,0x74,0x65,0x20,0x66,0x6f,0x72,0x6d,0x61,0x74,0x20,0x33,0];
  return bytes.length >= header.length && header.every((byte, index) => bytes[index] === byte);
}
