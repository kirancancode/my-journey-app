import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import type { MediaAsset, MediaType } from '../domain/media.ts';
import { createLocalId } from '../domain/ids.ts';
import type { MediaRepository } from '../infrastructure/sqlite/SQLiteMediaRepository.ts';
import { MAX_JPEG_METADATA_SCAN_BYTES, readJpegCaptureMetadataFromPrefix } from '../infrastructure/media/jpegExif.ts';

export interface PickedMedia { uri: string; name: string; mimeType?: string; sizeBytes?: number; capturedAt?: string; latitude?: number; longitude?: number }

export async function pickJourneyMedia(): Promise<PickedMedia[] | undefined> {
  const selection = await File.pickFileAsync({ multipleFiles: true, mimeTypes: ['image/*', 'video/*'] });
  if (selection.canceled) return undefined;
  return Promise.all(selection.result.map(async (file) => ({ uri: file.uri, name: file.name, ...(file.type ? { mimeType: file.type } : {}), ...(file.size ? { sizeBytes: file.size } : {}), ...(await readCaptureMetadata(file.uri, file.name, file.type)) })));
}

export async function captureReceipt(): Promise<PickedMedia | undefined> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error('Camera permission is required to capture a receipt.');

  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled || !result.assets[0]) return undefined;
  const asset = result.assets[0];
  const name = asset.fileName ?? `receipt-${Date.now()}.jpg`;
  const mimeType = asset.mimeType ?? 'image/jpeg';
  return {
    uri: asset.uri,
    name,
    mimeType,
    ...(asset.fileSize ? { sizeBytes: asset.fileSize } : {}),
    ...(await readCaptureMetadata(asset.uri, name, mimeType)),
  };
}

export function mediaAssetFromSelection(input: { journeyId: string; selected: PickedMedia; mediaType: MediaType; now?: string; journeyDayId?: string; journeyDayStopId?: string; journalEntryId?: string; expenseId?: string }): MediaAsset {
  const now = input.now ?? new Date().toISOString();
  const id = createLocalId('media');
  const mediaType = input.mediaType === 'receipt' ? 'receipt' : input.mediaType;
  return {
    id, journeyId: input.journeyId, mediaType, provenance: mediaType === 'receipt' || mediaType === 'document' ? 'document_reference' : 'gallery_reference',
    sourceUri: input.selected.uri, fileName: input.selected.name, tags: [], availability: 'available', createdAt: now, updatedAt: now,
    ...(input.selected.mimeType ? { mimeType: input.selected.mimeType } : {}),
    ...(input.selected.capturedAt ? { capturedAt: input.selected.capturedAt } : {}),
    ...(input.selected.latitude !== undefined && input.selected.longitude !== undefined ? { latitude: input.selected.latitude, longitude: input.selected.longitude } : {}),
    ...(input.journeyDayId ? { journeyDayId: input.journeyDayId } : {}),
    ...(input.journeyDayStopId ? { journeyDayStopId: input.journeyDayStopId } : {}),
    ...(input.journalEntryId ? { journalEntryId: input.journalEntryId } : {}),
    ...(input.expenseId ? { expenseId: input.expenseId } : {}),
  };
}

async function readCaptureMetadata(uri: string, name: string, mimeType?: string): Promise<{ capturedAt?: string; latitude?: number; longitude?: number }> {
  if (mimeType !== 'image/jpeg' && !/\.jpe?g$/i.test(name)) return {};
  let handle: ReturnType<File['open']> | undefined;
  try {
    handle = new File(uri).open(FileMode.ReadOnly);
    const bytes = await handle.readBytes(MAX_JPEG_METADATA_SCAN_BYTES);
    return readJpegCaptureMetadataFromPrefix(bytes) ?? {};
  } catch {
    // Some document providers deny direct metadata reads. The reference remains usable and editable.
    return {};
  } finally {
    handle?.close();
  }
}

export async function preserveJourneyHighlight(asset: MediaAsset): Promise<MediaAsset> {
  if (!asset.sourceUri) throw new Error('Select an original media item before preserving a highlight.');
  const id = createLocalId('highlight');
  const safeName = asset.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120) || 'media';
  const relativePath = `journeys/${asset.journeyId}/highlights/${id}-${safeName}`;
  const folder = new Directory(Paths.document, 'journeys', asset.journeyId, 'highlights');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const source = new File(asset.sourceUri);
  const target = new File(folder, `${id}-${safeName}`);
  await source.copy(target);
  return {
    ...asset, id, provenance: 'managed_highlight', sourceUri: undefined, managedRelativePath: relativePath,
    availability: 'available', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
}

export async function addSelectedMedia(repository: MediaRepository, input: Parameters<typeof mediaAssetFromSelection>[0]): Promise<MediaAsset> {
  const asset = mediaAssetFromSelection(input);
  await repository.save(asset);
  return asset;
}
