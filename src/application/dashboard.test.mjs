import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDashboard } from './dashboard.ts';

test('uses the device local calendar date when querying upcoming journeys', async () => {
  let requestedDate;
  const snapshot = { journeyCount: 0, lifecycleCounts: {}, expenseTotals: [], upcomingJourneys: [], recentJourneys: [], vehicleDistances: [] };
  const result = await loadDashboard({ async getSnapshot(date) { requestedDate = date; return snapshot; } }, new Date(2027, 0, 2, 1));
  assert.equal(requestedDate, '2027-01-02');
  assert.deepEqual(result, { ...snapshot, lifecycleCounts: {} });
});

test('propagates repository failures for a visible retry state', async () => {
  await assert.rejects(loadDashboard({ async getSnapshot() { throw new Error('disk error'); } }), /disk error/);
});
