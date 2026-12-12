import { encodeZipStore } from '../infrastructure/backup/zipStore.ts';
import { sha256, utf8Bytes } from '../infrastructure/backup/sha256.ts';
import { isSafeArchivePath } from '../infrastructure/backup/zipStore.ts';

export interface ShareFile { path: string; data: Uint8Array }
export function createJourneyShareArchive(input: { journeyId: string; createdAt: string; data: unknown; routes?: readonly ShareFile[]; highlights?: readonly ShareFile[] }): Uint8Array {
  const files: ShareFile[] = [{ path: 'journey.json', data: utf8Bytes(JSON.stringify({ formatId: 'myjourney-journey-export', formatVersion: 1, exportedAt: input.createdAt, journeyId: input.journeyId, data: input.data }, null, 2)) }];
  for (const route of input.routes ?? []) {
    if (!route.path.startsWith('routes/') || !isSafeArchivePath(route.path)) throw new Error('Route export path is unsafe.');
    files.push(route);
  }
  for (const highlight of input.highlights ?? []) {
    if (!highlight.path.startsWith('media/') || !isSafeArchivePath(highlight.path)) throw new Error('Highlight export path is unsafe.');
    files.push(highlight);
  }
  const paths = new Set<string>();
  for (const file of files) { if (paths.has(file.path)) throw new Error('Journey package contains duplicate paths.'); paths.add(file.path); }
  const manifest = {
    formatId: 'myjourney-journey-package', formatVersion: 1, createdAt: input.createdAt, journeyId: input.journeyId,
    files: files.map((file) => ({ path: file.path, sizeBytes: file.data.byteLength, sha256: sha256(file.data) })),
  };
  return encodeZipStore([{ path: 'manifest.json', data: utf8Bytes(JSON.stringify(manifest)) }, ...files]);
}
