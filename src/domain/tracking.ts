export type TrackingState = 'recording' | 'paused' | 'stopped' | 'recovery_needed';

export interface TrackPoint {
  id: string;
  sessionId: string;
  sequenceNumber: number;
  segmentNumber?: number;
  recordedAt: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  altitudeMeters?: number;
  speedMetersPerSecond?: number;
}

export interface TrackingSession {
  id: string;
  journeyId: string;
  journeyDayId?: string;
  state: TrackingState;
  startedAt: string;
  endedAt?: string;
  pausedAt?: string;
  pausedDurationSeconds: number;
  segmentNumber?: number;
  points: TrackPoint[];
}

export type TrackingAction = 'pause' | 'resume' | 'stop' | 'recover';
const transitions: Record<TrackingState, readonly TrackingState[]> = {
  recording: ['paused', 'stopped', 'recovery_needed'],
  paused: ['recording', 'stopped', 'recovery_needed'],
  recovery_needed: ['recording', 'paused', 'stopped'],
  stopped: [],
};

export function transitionTracking(state: TrackingState, action: TrackingAction): TrackingState | undefined {
  const next: Record<TrackingAction, TrackingState> = {
    pause: 'paused', resume: 'recording', stop: 'stopped', recover: 'recovery_needed',
  };
  const result = next[action];
  return transitions[state].includes(result) ? result : undefined;
}

export function isValidCoordinate(point: Pick<TrackPoint, 'latitude' | 'longitude'>): boolean {
  return Number.isFinite(point.latitude) && Number.isFinite(point.longitude)
    && point.latitude >= -90 && point.latitude <= 90
    && point.longitude >= -180 && point.longitude <= 180;
}

/** Great-circle distance using the mean Earth radius. */
export function distanceMeters(a: Pick<TrackPoint, 'latitude' | 'longitude'>, b: Pick<TrackPoint, 'latitude' | 'longitude'>): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude), lat2 = radians(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function acceptTrackPoint(point: TrackPoint, previous?: TrackPoint): boolean {
  if (!isValidCoordinate(point) || !Number.isFinite(Date.parse(point.recordedAt))) return false;
  const segmentNumber = point.segmentNumber ?? 0;
  if (!Number.isInteger(segmentNumber) || segmentNumber < 0) return false;
  if (point.accuracyMeters !== undefined && (!Number.isFinite(point.accuracyMeters) || point.accuracyMeters < 0 || point.accuracyMeters > 100)) return false;
  if (previous && (point.sequenceNumber <= previous.sequenceNumber || segmentNumber < (previous.segmentNumber ?? 0) || Date.parse(point.recordedAt) <= Date.parse(previous.recordedAt))) return false;
  return true;
}

export function calculateTrackDistance(points: readonly TrackPoint[]): number {
  let meters = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1], current = points[index];
    if (previous && current && (previous.segmentNumber ?? 0) === (current.segmentNumber ?? 0) && isValidCoordinate(previous) && isValidCoordinate(current)) meters += distanceMeters(previous, current);
  }
  return meters;
}

export function elapsedTrackingSeconds(session: Pick<TrackingSession, 'startedAt' | 'endedAt' | 'pausedAt' | 'pausedDurationSeconds'>, now = new Date().toISOString()): number {
  const start = Date.parse(session.startedAt), end = Date.parse(session.endedAt ?? now);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  const pauseStart = session.pausedAt ? Date.parse(session.pausedAt) : Number.NaN;
  const activePause = Number.isFinite(pauseStart) ? Math.max(0, Math.floor((end - pauseStart) / 1000)) : 0;
  return Math.max(0, Math.floor((end - start) / 1000) - session.pausedDurationSeconds - activePause);
}
