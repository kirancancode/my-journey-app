import type { MediaAsset } from '../domain/media.ts';

export function managedReceiptAsset(asset: MediaAsset, path: string): MediaAsset {
  return { ...asset, provenance: 'managed_highlight', sourceUri: undefined, managedRelativePath: path };
}

export async function captureAndStoreReceipt<T>(actions: {
  requestPermission: () => Promise<boolean>;
  capture: () => Promise<T | undefined>;
  preserve: (capture: T) => Promise<{ asset: MediaAsset; remove: () => void }>;
  save: (asset: MediaAsset) => Promise<void>;
}): Promise<MediaAsset | undefined> {
  if (!await actions.requestPermission()) throw new Error('Camera permission is required to capture a receipt.');
  const capture = await actions.capture();
  if (!capture) return undefined;
  const preserved = await actions.preserve(capture);
  try {
    await actions.save(preserved.asset);
  } catch (error) {
    try { preserved.remove(); }
    catch { throw new Error('Receipt could not be linked, and its saved copy could not be removed.', { cause: error }); }
    throw error;
  }
  return preserved.asset;
}
