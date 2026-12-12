import test from 'node:test';
import assert from 'node:assert/strict';
import { includeMediaFileInPortableExport, isSafeManagedPath, validateMediaAsset } from './media.ts';

const highlight = { id: 'm1', journeyId: 'j1', mediaType: 'photo', provenance: 'managed_highlight', managedRelativePath: 'journeys/j1/highlights/pic.jpg', fileName: 'pic.jpg', tags: ['coast'], availability: 'available', createdAt: 'now', updatedAt: 'now' };

test('validates source ownership, path safety, and paired coordinates', () => {
  assert.equal(validateMediaAsset(highlight), undefined);
  assert.equal(validateMediaAsset({ ...highlight, managedRelativePath: '../secrets' }), 'A highlight needs a safe app-managed path and no external source URI.');
  assert.equal(validateMediaAsset({ ...highlight, latitude: 10 }), 'Location metadata must include both coordinates.');
  assert.equal(isSafeManagedPath('highlights/a.jpg'), true);
  assert.equal(isSafeManagedPath('highlights/../../outside'), false);
});

test('portable exports include available managed highlights and exclude original references', () => {
  assert.equal(includeMediaFileInPortableExport(highlight), true);
  assert.equal(includeMediaFileInPortableExport({ ...highlight, availability: 'missing' }), false);
  assert.equal(includeMediaFileInPortableExport({ ...highlight, provenance: 'gallery_reference', managedRelativePath: undefined, sourceUri: 'content://photo/1' }), false);
});
