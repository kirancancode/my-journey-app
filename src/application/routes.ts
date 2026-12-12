import type { PlannedRoute, RouteWaypoint } from '../domain/route.ts';
import { validateRoute, validateWaypoints } from '../domain/route.ts';
import type { RouteRepository } from '../infrastructure/sqlite/SQLiteRouteRepository.ts';

export async function savePlannedRoute(repository: RouteRepository, route: PlannedRoute): Promise<{ ok: true } | { ok: false; error: string }> {
  const routeError = validateRoute(route);
  if (routeError) return { ok: false, error: routeError };
  const waypointError = validateWaypoints(route.waypoints);
  if (waypointError) return { ok: false, error: waypointError };
  try {
    await repository.saveRoute(route);
    return { ok: true };
  } catch {
    return { ok: false, error: 'The route could not be saved. Please try again.' };
  }
}

export function createRoute(input: Omit<PlannedRoute, 'createdAt' | 'updatedAt'>, now = new Date().toISOString()): PlannedRoute {
  return { ...input, name: input.name.trim(), createdAt: now, updatedAt: now,
    waypoints: input.waypoints.map((point: RouteWaypoint, sequenceNumber: number) => ({ ...point, routeId: input.id, sequenceNumber, label: point.label?.trim() || undefined, createdAt: point.createdAt || now })) };
}
