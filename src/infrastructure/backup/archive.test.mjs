import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackupArchive, inspectBackupArchive, previewBackup } from './archive.ts';
import { decodeZipStore, encodeZipStore } from './zipStore.ts';
import { sha256, utf8Bytes } from './sha256.ts';

const db = Uint8Array.from([0x53,0x51,0x4c,0x69,0x74,0x65,0x20,0x66,0x6f,0x72,0x6d,0x61,0x74,0x20,0x33,0,...Array(16).fill(1)]);
const managed = { id: 'm1', journeyId: 'j1', mediaType: 'photo', provenance: 'managed_highlight', managedRelativePath: 'journeys/j1/highlights/pic.jpg', fileName: 'pic.jpg', tags: [], availability: 'available', createdAt: 'now', updatedAt: 'now' };

test('SHA-256 matches a standard known vector', () => {
  assert.equal(sha256(utf8Bytes('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('round-trips portable essential and complete backup manifests', () => {
  const essential = createBackupArchive({ databaseBytes: db, databaseSchemaVersion: 9, journeyIds: ['j2','j1','j1'], createdAt: '2027-01-01T00:00:00Z', backupKind: 'essential', media: [{ asset: managed, data: Uint8Array.of(1,2,3) }] });
  const essentialInspection = inspectBackupArchive(essential, 9);
  assert.deepEqual(essentialInspection.manifest.journeyIds, ['j1','j2']);
  assert.equal(essentialInspection.mediaFiles.size, 0);
  assert.deepEqual(essentialInspection.databaseBytes, db);

  const complete = createBackupArchive({ databaseBytes: db, databaseSchemaVersion: 9, journeyIds: ['j1'], createdAt: '2027-01-01T00:00:00Z', backupKind: 'complete', media: [
    { asset: managed, data: Uint8Array.of(1,2,3) },
    { asset: { ...managed, id: 'm2', provenance: 'gallery_reference', managedRelativePath: undefined, sourceUri: 'content://photo' }, data: Uint8Array.of(8) },
  ] });
  const inspected = inspectBackupArchive(complete, 9);
  assert.equal(inspected.mediaFiles.size, 1);
  assert.deepEqual([...inspected.mediaFiles.values()][0], Uint8Array.of(1,2,3));
  assert.deepEqual(previewBackup(inspected.manifest, ['j1','j3']).matchingJourneyIds, ['j1']);
});

test('rejects damaged, unsupported, unsafe, duplicate, and newer backup data', () => {
  const archive = createBackupArchive({ databaseBytes: db, databaseSchemaVersion: 9, journeyIds: [], createdAt: '2027-01-01T00:00:00Z', backupKind: 'essential' });
  const damaged = archive.slice(); damaged[45] ^= 0xff;
  assert.throws(() => inspectBackupArchive(damaged, 9), /checksum|integrity|malformed/i);
  assert.throws(() => inspectBackupArchive(createBackupArchive({ databaseBytes: db, databaseSchemaVersion: 10, journeyIds: [], createdAt: '2027-01-01T00:00:00Z', backupKind: 'essential' }), 9), /version is not supported/);
  assert.throws(() => encodeZipStore([{ path: '../escape', data: Uint8Array.of(1) }]), /unsafe/);
  assert.throws(() => encodeZipStore([{ path: 'one', data: Uint8Array.of(1) }, { path: 'one', data: Uint8Array.of(2) }]), /duplicate/);
  assert.deepEqual(decodeZipStore(encodeZipStore([{ path: 'journey/旅行.txt', data: utf8Bytes('memo') }]))[0].path, 'journey/旅行.txt');
});
