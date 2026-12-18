export interface MapCoordinate { latitude: number; longitude: number }
import type { JourneyDayStop } from './itinerary.ts';
import type { PlannedRoute } from './route.ts';
import type { TrackingSession } from './tracking.ts';

type PointFeature = { type: 'Feature'; properties: Record<string, string>; geometry: { type: 'Point'; coordinates: [number, number] } };
type LineFeature = { type: 'Feature'; properties: Record<string, string>; geometry: { type: 'LineString'; coordinates: Array<[number, number]> } };
type FeatureCollection = { type: 'FeatureCollection'; features: Array<PointFeature | LineFeature> };

export function parseSharedPlace(text: string): { name: string; latitude: number; longitude: number } {
  const input = text.trim();
  if (!input || input.length > 8192) throw new Error('The shared text is empty or too long.');
  const urlText = input.match(/https?:\/\/[^\s]+/i)?.[0];
  let coordinateText = input;
  let name = urlText ? input.slice(0, input.indexOf(urlText)).trim().replace(/[\s\-–—:]+$/, '') : '';
  if (urlText) {
    let url: URL;
    try { url = new URL(urlText); } catch { throw new Error('The shared map link is invalid.'); }
    const host = url.hostname.toLowerCase();
    if (!(host === 'google.com' || host.endsWith('.google.com') || host === 'maps.google.co.in' || host === 'maps.google.co.uk')) throw new Error('Share a full Google Maps link containing coordinates.');
    coordinateText = `${url.searchParams.get('query') ?? ''} ${url.searchParams.get('q') ?? ''} ${decodeURIComponent(url.pathname)} ${url.searchParams.get('ll') ?? ''}`;
    if (!name) {
      const placeName = /\/maps\/place\/([^/]+)/.exec(url.pathname)?.[1];
      if (placeName) name = decodeURIComponent(placeName.replaceAll('+', ' '));
    }
  }
  const placeCoordinates = /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/.exec(coordinateText);
  const match = placeCoordinates ?? /(?:^|[^0-9.\-])(?:@|!3d)?(-?\d{1,2}(?:\.\d+)?)\s*(?:,|!4d)\s*(-?\d{1,3}(?:\.\d+)?)(?:$|[^0-9.])/.exec(coordinateText);
  if (!match) throw new Error('No coordinates found. Share a full Google Maps link or latitude, longitude text.');
  const latitude = Number(match[1]), longitude = Number(match[2]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error('The shared coordinates are outside valid latitude or longitude ranges.');
  return { name: name.slice(0, 160) || 'Shared place', latitude, longitude };
}

export function projectJourneyMap(stops: readonly JourneyDayStop[], sessions: readonly TrackingSession[], routes: readonly PlannedRoute[], endpoints: { start?: MapCoordinate; end?: MapCoordinate } = {}): { planned: FeatureCollection; arrivals: FeatureCollection; track: FeatureCollection; center?: [number, number]; usingSavedRoute: boolean } {
  const placeCoordinates = stops.flatMap((stop) => stop.plannedLatitude !== undefined && stop.plannedLongitude !== undefined ? [[stop.plannedLongitude, stop.plannedLatitude] as [number, number]] : []);
  const fallback = routes.find((route) => route.active);
  const usingSavedRoute = placeCoordinates.length === 0 && Boolean(fallback?.waypoints.length);
  const planned = usingSavedRoute ? [...fallback!.waypoints].sort((a, b) => a.sequenceNumber - b.sequenceNumber).map((point) => [point.longitude, point.latitude] as [number, number]) : placeCoordinates;
  const arrivals: FeatureCollection['features'] = stops.flatMap((stop) => stop.arrivedLatitude !== undefined && stop.arrivedLongitude !== undefined ? [{ type: 'Feature' as const, properties: { name: stop.placeName, kind: 'place' }, geometry: { type: 'Point' as const, coordinates: [stop.arrivedLongitude, stop.arrivedLatitude] as [number, number] } }] : []);
  if (endpoints.start) arrivals.push({ type: 'Feature', properties: { name: 'Journey start', kind: 'endpoint' }, geometry: { type: 'Point', coordinates: [endpoints.start.longitude, endpoints.start.latitude] } });
  if (endpoints.end) arrivals.push({ type: 'Feature', properties: { name: 'Journey destination', kind: 'endpoint' }, geometry: { type: 'Point', coordinates: [endpoints.end.longitude, endpoints.end.latitude] } });
  const track: FeatureCollection['features'] = [];
  for (const session of sessions) {
    let segment: Array<[number, number]> = [];
    let segmentNumber: number | undefined;
    const addSegment = () => {
      if (segment.length >= 2) track.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: segment } });
      else if (segment.length === 1) track.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: segment[0]! } });
    };
    for (const point of [...session.points].sort((a, b) => a.sequenceNumber - b.sequenceNumber)) {
      const current = point.segmentNumber ?? 0;
      if (segmentNumber !== undefined && current !== segmentNumber) { addSegment(); segment = []; }
      segmentNumber = current;
      segment.push([point.longitude, point.latitude]);
    }
    addSegment();
  }
  const plannedFeatures: FeatureCollection['features'] = [];
  const plannedSegments: Array<Array<[number, number]>> = [];
  if (usingSavedRoute) plannedSegments.push(planned);
  else {
    let segment: Array<[number, number]> = [];
    for (const stop of stops) {
      if (stop.plannedLatitude === undefined || stop.plannedLongitude === undefined) {
        if (segment.length) plannedSegments.push(segment);
        segment = [];
      } else segment.push([stop.plannedLongitude, stop.plannedLatitude]);
    }
    if (segment.length) plannedSegments.push(segment);
  }
  for (const segment of plannedSegments) {
    if (segment.length > 1) plannedFeatures.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: segment } });
  }
  plannedFeatures.push(...planned.map((coordinate) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: coordinate } })));
  const firstTrack = track[0]?.geometry.coordinates;
  const trackCenter = firstTrack ? (typeof firstTrack[0] === 'number' ? firstTrack as [number, number] : firstTrack[0] as [number, number]) : undefined;
  return { planned: { type: 'FeatureCollection', features: plannedFeatures }, arrivals: { type: 'FeatureCollection', features: arrivals }, track: { type: 'FeatureCollection', features: track }, center: planned[0] ?? arrivals[0]?.geometry.coordinates ?? trackCenter, usingSavedRoute };
}

export function googleMapsDirectionsUrl(points: readonly MapCoordinate[]): string {
  if (!points.length || points.length > 11 || points.some(({ latitude, longitude }) => !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)) {
    throw new Error('Directions require 1 to 11 valid coordinates.');
  }
  const coordinate = ({ latitude, longitude }: MapCoordinate) => `${latitude},${longitude}`;
  const destination = coordinate(points[points.length - 1]!);
  const origin = points.length > 1 ? `&origin=${encodeURIComponent(coordinate(points[0]!))}` : '';
  const waypoints = points.length > 2 ? `&waypoints=${encodeURIComponent(points.slice(1, -1).map(coordinate).join('|'))}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}${origin}${waypoints}`;
}
