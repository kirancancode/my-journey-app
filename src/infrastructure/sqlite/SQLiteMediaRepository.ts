import type { MediaAsset, MediaAvailability } from '../../domain/media.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface MediaRepository {
  listForJourney(journeyId: string): Promise<MediaAsset[]>;
  save(asset: MediaAsset): Promise<void>;
  setAvailability(mediaId: string, journeyId: string, availability: MediaAvailability, updatedAt: string): Promise<boolean>;
  removeAssociation(mediaId: string, journeyId: string): Promise<boolean>;
}

interface MediaRow {
  id: string; journey_id: string; journey_day_id: string | null; journey_day_stop_id: string | null; journal_entry_id: string | null; expense_id: string | null;
  media_type: MediaAsset['mediaType']; provenance: MediaAsset['provenance']; source_uri: string | null; managed_relative_path: string | null;
  file_name: string; mime_type: string | null; caption: string | null; tags_json: string; captured_at: string | null;
  latitude: number | null; longitude: number | null; availability: MediaAvailability; created_at: string; updated_at: string;
}

export class SQLiteMediaRepository implements MediaRepository {
  private readonly database: SQLiteDatabase;
  constructor(database: SQLiteDatabase) { this.database = database; }

  async listForJourney(journeyId: string): Promise<MediaAsset[]> {
    const rows = await this.database.getAllAsync<MediaRow>('SELECT * FROM media_assets WHERE journey_id = ? ORDER BY captured_at, created_at, id;', journeyId);
    return rows.map(mapAsset);
  }

  async save(asset: MediaAsset): Promise<void> {
    await this.database.withTransactionAsync(async () => {
      const existing = await this.database.getFirstAsync<{ journey_id: string }>('SELECT journey_id FROM media_assets WHERE id = ?;', asset.id);
      if (existing && existing.journey_id !== asset.journeyId) throw new Error('A media identifier cannot be moved to another journey.');
        await this.database.runAsync(
      `INSERT INTO media_assets (id, journey_id, journey_day_id, journey_day_stop_id, journal_entry_id, expense_id, media_type, provenance, source_uri, managed_relative_path, file_name, mime_type, caption, tags_json, captured_at, latitude, longitude, availability, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET journey_day_id = excluded.journey_day_id, journey_day_stop_id = excluded.journey_day_stop_id, journal_entry_id = excluded.journal_entry_id,
         expense_id = excluded.expense_id, file_name = excluded.file_name, mime_type = excluded.mime_type,
         caption = excluded.caption, tags_json = excluded.tags_json, captured_at = excluded.captured_at,
         latitude = excluded.latitude, longitude = excluded.longitude, availability = excluded.availability,
         updated_at = excluded.updated_at WHERE media_assets.journey_id = excluded.journey_id;`,
      asset.id, asset.journeyId, asset.journeyDayId ?? null, asset.journeyDayStopId ?? null, asset.journalEntryId ?? null, asset.expenseId ?? null,
      asset.mediaType, asset.provenance, asset.sourceUri ?? null, asset.managedRelativePath ?? null,
      asset.fileName.trim(), asset.mimeType ?? null, asset.caption?.trim() || null, JSON.stringify(asset.tags),
      asset.capturedAt ?? null, asset.latitude ?? null, asset.longitude ?? null, asset.availability,
        asset.createdAt, asset.updatedAt,
      );
    });
  }

  async setAvailability(mediaId: string, journeyId: string, availability: MediaAvailability, updatedAt: string): Promise<boolean> {
    const result = await this.database.runAsync('UPDATE media_assets SET availability = ?, updated_at = ? WHERE id = ? AND journey_id = ?;', availability, updatedAt, mediaId, journeyId);
    return result.changes === 1;
  }

  async removeAssociation(mediaId: string, journeyId: string): Promise<boolean> {
    // Metadata is removed only. Neither an original reference nor a managed file is deleted here.
    const result = await this.database.runAsync('DELETE FROM media_assets WHERE id = ? AND journey_id = ?;', mediaId, journeyId);
    return result.changes === 1;
  }
}

function mapAsset(row: MediaRow): MediaAsset {
  const tags: unknown = JSON.parse(row.tags_json);
  return {
    id: row.id, journeyId: row.journey_id, mediaType: row.media_type, provenance: row.provenance, fileName: row.file_name,
    tags: Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : [],
    availability: row.availability, createdAt: row.created_at, updatedAt: row.updated_at,
    ...(row.source_uri ? { sourceUri: row.source_uri } : {}), ...(row.managed_relative_path ? { managedRelativePath: row.managed_relative_path } : {}),
    ...(row.mime_type ? { mimeType: row.mime_type } : {}), ...(row.caption ? { caption: row.caption } : {}),
    ...(row.captured_at ? { capturedAt: row.captured_at } : {}), ...(row.latitude !== null ? { latitude: row.latitude } : {}),
    ...(row.longitude !== null ? { longitude: row.longitude } : {}), ...(row.journey_day_id ? { journeyDayId: row.journey_day_id } : {}), ...(row.journey_day_stop_id ? { journeyDayStopId: row.journey_day_stop_id } : {}),
    ...(row.journal_entry_id ? { journalEntryId: row.journal_entry_id } : {}), ...(row.expense_id ? { expenseId: row.expense_id } : {}),
  };
}
