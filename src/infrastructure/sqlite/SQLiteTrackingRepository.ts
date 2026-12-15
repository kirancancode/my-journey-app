import type { TrackPoint, TrackingSession, TrackingState } from '../../domain/tracking.ts';
import { acceptTrackPoint as acceptPoint } from '../../domain/tracking.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface TrackingRepository {
  getActive(journeyId: string): Promise<TrackingSession | undefined>;
  listActiveSessions(): Promise<TrackingSession[]>;
  listRecordingSessions(): Promise<TrackingSession[]>;
  listRecordingSessionIds(): Promise<string[]>;
  listSessions(journeyId: string): Promise<TrackingSession[]>;
  start(session: TrackingSession): Promise<void>;
  setState(sessionId: string, expected: TrackingState, next: TrackingState, updatedAt: string, endedAt?: string): Promise<boolean>;
  addPoint(point: TrackPoint): Promise<boolean>;
  appendPoint(point: Omit<TrackPoint, 'sequenceNumber' | 'segmentNumber'>): Promise<boolean>;
  recoverInterruptedSessions(updatedAt: string): Promise<number>;
}

interface SessionRow { id: string; journey_id: string; journey_day_id: string | null; state: TrackingState; started_at: string; ended_at: string | null; paused_at: string | null; paused_duration_seconds: number; active_segment_number: number }
interface PointRow { id: string; session_id: string; sequence_number: number; segment_number: number; recorded_at: string; latitude: number; longitude: number; accuracy_meters: number | null; altitude_meters: number | null; speed_meters_per_second: number | null }

export class SQLiteTrackingRepository implements TrackingRepository {
  private readonly database: SQLiteDatabase;

  constructor(database: SQLiteDatabase) { this.database = database; }

  async getActive(journeyId: string): Promise<TrackingSession | undefined> {
    const row = await this.database.getFirstAsync<SessionRow>(`SELECT * FROM gps_sessions WHERE journey_id = ? AND state IN ('recording','paused','recovery_needed') ORDER BY started_at DESC LIMIT 1;`, journeyId);
    return row ? this.hydrate(row) : undefined;
  }

  async listSessions(journeyId: string): Promise<TrackingSession[]> {
    const rows = await this.database.getAllAsync<SessionRow>('SELECT * FROM gps_sessions WHERE journey_id = ? ORDER BY started_at DESC;', journeyId);
    return Promise.all(rows.map((row) => this.hydrate(row)));
  }

  async listActiveSessions(): Promise<TrackingSession[]> {
    const rows = await this.database.getAllAsync<SessionRow>("SELECT * FROM gps_sessions WHERE state IN ('recording','paused','recovery_needed') ORDER BY started_at DESC;");
    return Promise.all(rows.map((row) => this.hydrate(row)));
  }

  async listRecordingSessions(): Promise<TrackingSession[]> {
    const rows = await this.database.getAllAsync<SessionRow>("SELECT * FROM gps_sessions WHERE state = 'recording' ORDER BY started_at DESC;");
    return Promise.all(rows.map((row) => this.hydrate(row)));
  }

  async listRecordingSessionIds(): Promise<string[]> {
    const rows = await this.database.getAllAsync<{ id: string }>("SELECT id FROM gps_sessions WHERE state = 'recording' ORDER BY started_at DESC;");
    return rows.map((row) => row.id);
  }

  async start(session: TrackingSession): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO gps_sessions (id, journey_id, journey_day_id, state, started_at, ended_at, paused_duration_seconds, active_segment_number, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      session.id, session.journeyId, session.journeyDayId ?? null, session.state, session.startedAt, session.endedAt ?? null,
      session.pausedDurationSeconds, session.segmentNumber ?? 0, session.startedAt, session.startedAt,
    );
  }

  async setState(sessionId: string, expected: TrackingState, next: TrackingState, updatedAt: string, endedAt?: string): Promise<boolean> {
    const result = await this.database.runAsync(
      `UPDATE gps_sessions SET state = ?, updated_at = ?, ended_at = COALESCE(?, ended_at),
         paused_duration_seconds = paused_duration_seconds + CASE
           WHEN state IN ('paused','recovery_needed') AND ? IN ('recording','stopped') AND paused_at IS NOT NULL
           THEN MAX(0, CAST((julianday(?) - julianday(paused_at)) * 86400 AS INTEGER)) ELSE 0 END,
         paused_at = CASE WHEN ? IN ('paused','recovery_needed') THEN ? WHEN ? IN ('recording','stopped') THEN NULL ELSE paused_at END,
         active_segment_number = active_segment_number + CASE WHEN ? = 'recording' AND state IN ('paused','recovery_needed') THEN 1 ELSE 0 END
       WHERE id = ? AND state = ?;`,
      next, updatedAt, endedAt ?? null, next, updatedAt, next, updatedAt, next, next, sessionId, expected,
    );
    return result.changes === 1;
  }

  async addPoint(point: TrackPoint): Promise<boolean> {
    const result = await this.database.runAsync(
      `INSERT INTO gps_track_points (id, session_id, sequence_number, segment_number, recorded_at, latitude, longitude, accuracy_meters, altitude_meters, speed_meters_per_second)
       SELECT ?, s.id, ?, ?, ?, ?, ?, ?, ?, ? FROM gps_sessions s
       WHERE s.id = ? AND s.state = 'recording' AND s.active_segment_number = ?;`,
      point.id, point.sequenceNumber, point.segmentNumber ?? 0, point.recordedAt, point.latitude, point.longitude,
      point.accuracyMeters ?? null, point.altitudeMeters ?? null, point.speedMetersPerSecond ?? null, point.sessionId, point.segmentNumber ?? 0,
    );
    return result.changes === 1;
  }

  async appendPoint(input: Omit<TrackPoint, 'sequenceNumber' | 'segmentNumber'>): Promise<boolean> {
    let accepted = false;
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const session = await transaction.getFirstAsync<{ state: TrackingState; active_segment_number: number }>(
        "SELECT state, active_segment_number FROM gps_sessions WHERE id = ?;", input.sessionId,
      );
      if (!session || session.state !== 'recording') return;
      const previousRow = await transaction.getFirstAsync<PointRow>(
        'SELECT * FROM gps_track_points WHERE session_id = ? ORDER BY sequence_number DESC LIMIT 1;', input.sessionId,
      );
      const previous = previousRow ? this.hydratePoint(previousRow) : undefined;
      const point: TrackPoint = {
        ...input,
        sequenceNumber: (previous?.sequenceNumber ?? -1) + 1,
        segmentNumber: session.active_segment_number,
      };
      if (!acceptPoint(point, previous)) return;
      await transaction.runAsync(
        `INSERT INTO gps_track_points (id, session_id, sequence_number, segment_number, recorded_at, latitude, longitude, accuracy_meters, altitude_meters, speed_meters_per_second)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        point.id, point.sessionId, point.sequenceNumber, point.segmentNumber ?? 0, point.recordedAt,
        point.latitude, point.longitude, point.accuracyMeters ?? null, point.altitudeMeters ?? null, point.speedMetersPerSecond ?? null,
      );
      accepted = true;
    });
    return accepted;
  }

  async recoverInterruptedSessions(updatedAt: string): Promise<number> {
    const result = await this.database.runAsync(
      "UPDATE gps_sessions SET state = 'recovery_needed', paused_at = ?, updated_at = ? WHERE state = 'recording';", updatedAt, updatedAt,
    );
    return result.changes;
  }

  private async hydrate(row: SessionRow): Promise<TrackingSession> {
    const rows = await this.database.getAllAsync<PointRow>(
      'SELECT * FROM gps_track_points WHERE session_id = ? ORDER BY sequence_number;', row.id,
    );
    return {
      id: row.id, journeyId: row.journey_id, state: row.state, startedAt: row.started_at,
      pausedDurationSeconds: row.paused_duration_seconds, segmentNumber: row.active_segment_number,
      ...(row.paused_at ? { pausedAt: row.paused_at } : {}),
      ...(row.journey_day_id ? { journeyDayId: row.journey_day_id } : {}),
      ...(row.ended_at ? { endedAt: row.ended_at } : {}),
      points: rows.map((point) => this.hydratePoint(point)),
    };
  }

  private hydratePoint(point: PointRow): TrackPoint {
    return {
      id: point.id, sessionId: point.session_id, sequenceNumber: point.sequence_number, segmentNumber: point.segment_number,
      recordedAt: point.recorded_at, latitude: point.latitude, longitude: point.longitude,
      ...(point.accuracy_meters !== null ? { accuracyMeters: point.accuracy_meters } : {}),
      ...(point.altitude_meters !== null ? { altitudeMeters: point.altitude_meters } : {}),
      ...(point.speed_meters_per_second !== null ? { speedMetersPerSecond: point.speed_meters_per_second } : {}),
    };
  }
}
