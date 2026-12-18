import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, copyFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureAndStoreReceipt, managedReceiptAsset } from './receiptCapture.ts';
import { includeMediaFileInPortableExport, validateMediaAsset } from '../domain/media.ts';

const receipt = { id: 'm1', journeyId: 'j1', expenseId: 'e1', mediaType: 'receipt', provenance: 'managed_highlight', managedRelativePath: 'journeys/j1/highlights/receipt.jpg', fileName: 'receipt.jpg', tags: [], availability: 'available', createdAt: 'now', updatedAt: 'now' };

test('stores the receipt as portable managed media instead of a temporary camera reference', () => {
  const asset = managedReceiptAsset({ ...receipt, provenance: 'document_reference', sourceUri: 'cache://receipt.jpg', managedRelativePath: undefined }, receipt.managedRelativePath);
  assert.equal(asset.sourceUri, undefined);
  assert.equal(asset.expenseId, 'e1');
  assert.equal(validateMediaAsset(asset), undefined);
  assert.equal(includeMediaFileInPortableExport(asset), true);
});

test('preserves a captured receipt before linking its durable copy', async () => {
  const calls = [];
  const saved = await captureAndStoreReceipt({
    requestPermission: async () => { calls.push('permission'); return true; },
    capture: async () => { calls.push('camera'); return { uri: 'cache://receipt.jpg' }; },
    preserve: async (capture) => { calls.push(`copy:${capture.uri}`); return { asset: receipt, remove: () => calls.push('remove') }; },
    save: async (asset) => { calls.push('save'); assert.equal(asset.managedRelativePath, receipt.managedRelativePath); assert.equal(asset.expenseId, 'e1'); },
  });
  assert.deepEqual(calls, ['permission', 'camera', 'copy:cache://receipt.jpg', 'save']);
  assert.equal(saved, receipt);
});

test('the linked copy remains readable after the camera cache is removed', async () => {
  const root = await mkdtemp(join(tmpdir(), 'receipt-capture-test-'));
  try {
    const cache = join(root, 'cache.jpg');
    const destination = join(root, 'documents', 'receipt.jpg');
    await mkdir(join(root, 'documents'));
    await writeFile(cache, 'receipt bytes');
    const saved = await captureAndStoreReceipt({
      requestPermission: async () => true,
      capture: async () => cache,
      preserve: async (source) => { await copyFile(source, destination); return { asset: receipt, remove: () => {} }; },
      save: async () => {},
    });
    await rm(cache);
    assert.equal(saved?.managedRelativePath, receipt.managedRelativePath);
    assert.equal(await readFile(destination, 'utf8'), 'receipt bytes');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('does not open the camera or save when permission is denied', async () => {
  let continued = false;
  await assert.rejects(captureAndStoreReceipt({
    requestPermission: async () => false,
    capture: async () => { continued = true; },
    preserve: async () => { throw new Error('unexpected'); },
    save: async () => { continued = true; },
  }), /Camera permission/);
  assert.equal(continued, false);
});

test('does not copy or link a cancelled capture', async () => {
  let continued = false;
  const result = await captureAndStoreReceipt({
    requestPermission: async () => true,
    capture: async () => undefined,
    preserve: async () => { continued = true; throw new Error('unexpected'); },
    save: async () => { continued = true; },
  });
  assert.equal(result, undefined);
  assert.equal(continued, false);
});

test('removes the saved copy if linking fails and reports cleanup failures', async () => {
  let removed = false;
  const actions = {
    requestPermission: async () => true,
    capture: async () => 'capture',
    preserve: async () => ({ asset: receipt, remove: () => { removed = true; } }),
    save: async () => { throw new Error('database unavailable'); },
  };
  await assert.rejects(captureAndStoreReceipt(actions), /database unavailable/);
  assert.equal(removed, true);
  await assert.rejects(captureAndStoreReceipt({ ...actions, preserve: async () => ({ asset: receipt, remove: () => { throw new Error('disk error'); } }) }), /saved copy could not be removed/);
});
