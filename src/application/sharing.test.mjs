import test from 'node:test';
import assert from 'node:assert/strict';
import { createJourneyShareArchive } from './sharing.ts';
import { decodeZipStore } from '../infrastructure/backup/zipStore.ts';
import { utf8String } from '../infrastructure/backup/sha256.ts';

test('creates a self-contained journey package with ordered route formats and selected media only', () => {
  const bytes = createJourneyShareArchive({ journeyId: 'j1', createdAt: '2027-01-01T00:00:00Z', data: { journey: { id: 'j1' }, expenses: [] },
    routes: [{ path: 'routes/r1.gpx', data: Uint8Array.of(1) }, { path: 'routes/r1.geojson', data: Uint8Array.of(2) }],
    highlights: [{ path: 'media/journeys/j1/highlights/a.jpg', data: Uint8Array.of(3) }],
  });
  const entries = decodeZipStore(bytes);
  const names = entries.map((entry) => entry.path);
  assert.deepEqual(names, ['manifest.json', 'journey.json', 'routes/r1.gpx', 'routes/r1.geojson', 'media/journeys/j1/highlights/a.jpg']);
  assert.equal(JSON.parse(utf8String(entries[1].data)).journeyId, 'j1');
});

test('rejects paths outside the journey package namespaces', () => {
  assert.throws(() => createJourneyShareArchive({ journeyId: 'j1', createdAt: 'now', data: {}, highlights: [{ path: 'media/../outside.jpg', data: Uint8Array.of(1) }] }), /unsafe/);
});
