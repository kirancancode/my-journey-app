import { acceptTrackPoint, transitionTracking } from '../domain/tracking.ts';
import type { TrackPoint, TrackingSession } from '../domain/tracking.ts';
import { createLocalId } from '../domain/ids.ts';
import type { TrackingRepository } from '../infrastructure/sqlite/SQLiteTrackingRepository.ts';

export async function startTracking(repository: TrackingRepository, journeyId: string, journeyDayId?: string, now = new Date().toISOString()): Promise<TrackingSession> {
  const session: TrackingSession = { id: createLocalId('gps'), journeyId, state: 'recording', startedAt: now, pausedDurationSeconds: 0, segmentNumber: 0, points: [], ...(journeyDayId ? { journeyDayId } : {}) };
  await repository.start(session);
  return session;
}

export async function changeTrackingState(repository: TrackingRepository, session: TrackingSession, action: 'pause' | 'resume' | 'stop', now = new Date().toISOString()): Promise<boolean> {
  const next = transitionTracking(session.state, action);
  if (!next) return false;
  return repository.setState(session.id, session.state, next, now, action === 'stop' ? now : undefined);
}

export async function recordTrackingPoint(repository: TrackingRepository, session: TrackingSession, point: TrackPoint): Promise<boolean> {
  if (session.state !== 'recording' || point.sessionId !== session.id || (point.segmentNumber ?? 0) !== (session.segmentNumber ?? 0) || !acceptTrackPoint(point, session.points.at(-1))) return false;
  return repository.addPoint(point);
}
