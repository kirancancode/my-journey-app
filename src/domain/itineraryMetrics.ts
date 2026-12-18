import { placeLegMetrics, type JourneyDayStop } from './itinerary.ts';
import type { TrackingSession } from './tracking.ts';
import { calculateTrackDistance } from './tracking.ts';

export function actualMetricStops(stops: readonly JourneyDayStop[], start?: JourneyDayStop, end?: JourneyDayStop): JourneyDayStop[] {
  return [...(start ? [start] : []), ...stops.filter((stop) => stop.status !== 'pending'), ...(end ? [end] : [])];
}

export function summarizeDayTransit(stops: readonly JourneyDayStop[], sessions: readonly TrackingSession[], dayId: string, nextDayStop?: JourneyDayStop, previousDayStop?: JourneyDayStop): { kilometers?: number; seconds?: number } {
  let kilometers: number | undefined;
  let seconds: number | undefined;
  const places = stops.length
    ? [...(previousDayStop ? [previousDayStop] : []), ...stops, ...(nextDayStop ? [nextDayStop] : [])]
    : previousDayStop && nextDayStop ? [previousDayStop, nextDayStop] : [];
  for (let index = 1; index < places.length; index += 1) {
    const next = places[index]!;
    const leg = placeLegMetrics(places[index - 1]!, next, sessions, nextDayStop === next ? undefined : dayId);
    if (leg?.kilometers !== undefined) kilometers = (kilometers ?? 0) + leg.kilometers;
    if (leg?.seconds !== undefined) seconds = (seconds ?? 0) + leg.seconds;
  }

  return { ...(kilometers !== undefined ? { kilometers } : {}), ...(seconds !== undefined ? { seconds } : {}) };
}

export function summarizeTrackDistance(sessions: readonly TrackingSession[]): number | undefined {
  let meters: number | undefined;
  for (const session of sessions) {
    const counts = new Map<number, number>();
    for (const point of session.points) counts.set(point.segmentNumber ?? 0, (counts.get(point.segmentNumber ?? 0) ?? 0) + 1);
    if ([...counts.values()].some((count) => count >= 2)) meters = (meters ?? 0) + calculateTrackDistance(session.points);
  }
  return meters === undefined ? undefined : meters / 1000;
}
