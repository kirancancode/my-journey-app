export type MediaType = 'photo' | 'video' | 'document' | 'receipt';
export type MediaProvenance = 'gallery_reference' | 'document_reference' | 'managed_highlight';
export type MediaAvailability = 'available' | 'permission_expired' | 'missing';
export interface MediaAsset {
  id: string; journeyId: string; mediaType: MediaType; provenance: MediaProvenance; fileName: string;
  sourceUri?: string; managedRelativePath?: string; mimeType?: string; caption?: string; tags: string[];
  capturedAt?: string; latitude?: number; longitude?: number; availability: MediaAvailability;
  journeyDayId?: string; journeyDayStopId?: string; journalEntryId?: string; expenseId?: string; createdAt: string; updatedAt: string;
}

export function findExpenseReceipt(expense: { journeyId: string; receiptMediaId?: string }, assets: readonly MediaAsset[]): MediaAsset | undefined {
  return expense.receiptMediaId ? assets.find((asset) => asset.id === expense.receiptMediaId && asset.journeyId === expense.journeyId && asset.mediaType === 'receipt') : undefined;
}

export function validateMediaAsset(asset: MediaAsset): string | undefined {
  if (!asset.fileName.trim() || Array.from(asset.fileName.trim()).length > 240) return 'Enter a file name using 1 to 240 characters.';
  if (asset.caption && Array.from(asset.caption).length > 1000) return 'Caption must be 1000 characters or fewer.';
  if (asset.capturedAt && (!Number.isFinite(Date.parse(asset.capturedAt)) || !/^\d{4}-\d\d-\d\dT/.test(asset.capturedAt))) return 'Enter a valid capture date and time in ISO format.';
  if (asset.tags.length > 100 || asset.tags.some((tag) => !tag.trim() || Array.from(tag.trim()).length > 60)) return 'Tags must contain 1 to 60 characters each, with no more than 100 tags.';
  if ((asset.latitude === undefined) !== (asset.longitude === undefined)) return 'Location metadata must include both coordinates.';
  if (asset.latitude !== undefined && (!Number.isFinite(asset.latitude) || asset.latitude < -90 || asset.latitude > 90 || !Number.isFinite(asset.longitude) || asset.longitude! < -180 || asset.longitude! > 180)) return 'Enter valid media coordinates.';
  if (asset.provenance === 'managed_highlight') {
    if (!asset.managedRelativePath || !isSafeManagedPath(asset.managedRelativePath) || asset.sourceUri) return 'A highlight needs a safe app-managed path and no external source URI.';
  } else if (!asset.sourceUri || asset.managedRelativePath) return 'A referenced file needs its source URI and no managed path.';
}

export function isSafeManagedPath(path: string): boolean {
  return path.length > 0 && !path.startsWith('/') && !path.includes('\\') && !/^[A-Za-z]:/.test(path)
    && path.split('/').every((segment) => segment.length > 0 && segment !== '.' && segment !== '..');
}

/** Only explicit, available app-managed highlights are portable media payloads. */
export function includeMediaFileInPortableExport(asset: MediaAsset): boolean {
  return asset.provenance === 'managed_highlight' && asset.availability === 'available' && !!asset.managedRelativePath && isSafeManagedPath(asset.managedRelativePath);
}
