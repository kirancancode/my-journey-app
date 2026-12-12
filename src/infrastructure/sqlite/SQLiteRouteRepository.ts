import type { PlannedRoute, RouteWaypoint } from '../../domain/route.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface RouteRepository {
  listRoutes(journeyId: string): Promise<PlannedRoute[]>;
  saveRoute(route: PlannedRoute): Promise<void>;
  deleteRoute(journeyId: string, routeId: string): Promise<boolean>;
}

interface RouteRow { id: string; journey_id: string; name: string; is_active: number; planned_distance_meters: number | null; estimated_duration_seconds: number | null; created_at: string; updated_at: string }
interface WaypointRow { id: string; route_id: string; sequence_number: number; kind: RouteWaypoint['kind']; label: string | null; latitude: number; longitude: number; created_at: string }

export class SQLiteRouteRepository implements RouteRepository {
  private readonly database: SQLiteDatabase;
  constructor(database: SQLiteDatabase) { this.database = database; }

  async listRoutes(journeyId: string): Promise<PlannedRoute[]> {
    const rows = await this.database.getAllAsync<RouteRow>('SELECT * FROM planned_routes WHERE journey_id = ? ORDER BY is_active DESC, created_at, id;', journeyId);
    const routes: PlannedRoute[] = [];
    for (const row of rows) {
      const points = await this.database.getAllAsync<WaypointRow>('SELECT * FROM route_waypoints WHERE route_id = ? ORDER BY sequence_number;', row.id);
      routes.push({
        id: row.id, journeyId: row.journey_id, name: row.name, active: row.is_active === 1,
        createdAt: row.created_at, updatedAt: row.updated_at,
        ...(row.planned_distance_meters !== null ? { plannedDistanceMeters: row.planned_distance_meters } : {}),
        ...(row.estimated_duration_seconds !== null ? { estimatedDurationSeconds: row.estimated_duration_seconds } : {}),
        waypoints: points.map(mapWaypoint),
      });
    }
    return routes;
  }

  async saveRoute(route: PlannedRoute): Promise<void> {
    await this.database.withTransactionAsync(async () => {
      const existing = await this.database.getFirstAsync<{ journey_id: string }>('SELECT journey_id FROM planned_routes WHERE id = ?;', route.id);
      if (existing && existing.journey_id !== route.journeyId) throw new Error('A route identifier cannot be moved to another journey.');
      if (route.active) await this.database.runAsync('UPDATE planned_routes SET is_active = 0, updated_at = ? WHERE journey_id = ? AND id <> ?;', route.updatedAt, route.journeyId, route.id);
      await this.database.runAsync(
        `INSERT INTO planned_routes (id, journey_id, name, is_active, planned_distance_meters, estimated_duration_seconds, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, is_active = excluded.is_active,
           planned_distance_meters = excluded.planned_distance_meters, estimated_duration_seconds = excluded.estimated_duration_seconds,
           updated_at = excluded.updated_at WHERE planned_routes.journey_id = excluded.journey_id;`,
        route.id, route.journeyId, route.name.trim(), route.active ? 1 : 0, route.plannedDistanceMeters ?? null,
        route.estimatedDurationSeconds ?? null, route.createdAt, route.updatedAt,
      );
      await this.database.runAsync('DELETE FROM route_waypoints WHERE route_id = ?;', route.id);
      for (const point of [...route.waypoints].sort((a, b) => a.sequenceNumber - b.sequenceNumber)) {
        await this.database.runAsync(
          `INSERT INTO route_waypoints (id, route_id, sequence_number, kind, label, latitude, longitude, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          point.id, route.id, point.sequenceNumber, point.kind, point.label?.trim() || null,
          point.latitude, point.longitude, point.createdAt,
        );
      }
    });
  }

  async deleteRoute(journeyId: string, routeId: string): Promise<boolean> {
    const result = await this.database.runAsync('DELETE FROM planned_routes WHERE id = ? AND journey_id = ?;', routeId, journeyId);
    return result.changes === 1;
  }
}

function mapWaypoint(row: WaypointRow): RouteWaypoint {
  return { id: row.id, routeId: row.route_id, sequenceNumber: row.sequence_number, kind: row.kind, latitude: row.latitude, longitude: row.longitude, createdAt: row.created_at, ...(row.label ? { label: row.label } : {}) };
}
