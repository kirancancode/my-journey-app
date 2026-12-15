import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { createLocalId } from '../../domain/ids';
import { openJourneyDatabase } from '../sqlite/database';
import { SQLiteTrackingRepository } from '../sqlite/SQLiteTrackingRepository';

export const GPS_LOCATION_TASK = 'myjourney-background-gps-v1';

if (!TaskManager.isTaskDefined(GPS_LOCATION_TASK)) {
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(GPS_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;

    const database = await openJourneyDatabase();
    const repository = new SQLiteTrackingRepository(database);
    const sessionIds = await repository.listRecordingSessionIds();
    // A single native location stream cannot safely be attributed to two journeys.
    // The UI prevents this state; if legacy/concurrent data violates it, drop fixes
    // instead of duplicating a real route into unrelated journeys.
    if (sessionIds.length !== 1) return;

    const sessionId = sessionIds[0]!;
    const locations = [...data.locations].sort((left, right) => left.timestamp - right.timestamp);
    for (const location of locations) {
      if (!Number.isFinite(location.timestamp)) continue;
      await repository.appendPoint({
        id: createLocalId('pt'),
        sessionId,
        recordedAt: new Date(location.timestamp).toISOString(),
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        ...(location.coords.accuracy !== null ? { accuracyMeters: location.coords.accuracy } : {}),
        ...(location.coords.altitude !== null ? { altitudeMeters: location.coords.altitude } : {}),
        ...(location.coords.speed !== null && location.coords.speed >= 0 ? { speedMetersPerSecond: location.coords.speed } : {}),
      });
    }
  });
}

export async function startBackgroundLocationUpdates(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(GPS_LOCATION_TASK)) return;
  await Location.startLocationUpdatesAsync(GPS_LOCATION_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 10_000,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'MyJourney is recording your route',
      notificationBody: 'Location is saved on this device while tracking is active.',
      killServiceOnDestroy: false,
    },
  });
}

export async function stopBackgroundLocationUpdates(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(GPS_LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(GPS_LOCATION_TASK);
  }
}
