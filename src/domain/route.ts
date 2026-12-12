export type WaypointKind = 'origin' | 'waypoint' | 'destination';
export interface RouteWaypoint {
  id: string; routeId: string; sequenceNumber: number; kind: WaypointKind;
  label?: string; latitude: number; longitude: number; createdAt: string;
}
export interface PlannedRoute {
  id: string; journeyId: string; name: string; active: boolean;
  plannedDistanceMeters?: number; estimatedDurationSeconds?: number;
  createdAt: string; updatedAt: string; waypoints: RouteWaypoint[];
}

export interface RecordedTrackPoint { id: string; sequenceNumber: number; segmentNumber?: number; recordedAt: string; latitude: number; longitude: number }

export function validateRoute(input: { name: string; plannedDistanceMeters?: number; estimatedDurationSeconds?: number }): string | undefined {
  if (!input.name.trim() || Array.from(input.name.trim()).length > 120) return 'Enter a route name using 1 to 120 characters.';
  if (input.plannedDistanceMeters !== undefined && (!Number.isFinite(input.plannedDistanceMeters) || input.plannedDistanceMeters < 0)) return 'Route distance must be a non-negative number.';
  if (input.estimatedDurationSeconds !== undefined && (!Number.isInteger(input.estimatedDurationSeconds) || input.estimatedDurationSeconds < 0)) return 'Estimated duration must be a non-negative whole number of seconds.';
}

export function validateWaypoints(waypoints: readonly RouteWaypoint[]): string | undefined {
  if (waypoints.length < 2) return 'Add an origin and destination.';
  const ordered = [...waypoints].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  if (ordered.some((point, index) => point.sequenceNumber !== index)) return 'Waypoint order must be continuous starting at zero.';
  if (ordered[0]?.kind !== 'origin' || ordered.at(-1)?.kind !== 'destination') return 'Route must start at an origin and end at a destination.';
  if (ordered.slice(1, -1).some((point) => point.kind !== 'waypoint')) return 'Only intermediate points can be waypoints.';
  if (ordered.some((point) => !Number.isFinite(point.latitude) || point.latitude < -90 || point.latitude > 90 || !Number.isFinite(point.longitude) || point.longitude < -180 || point.longitude > 180)) return 'Enter valid latitude and longitude coordinates.';
}

export function reorderWaypoint(waypoints: readonly RouteWaypoint[], waypointId: string, offset: -1 | 1): RouteWaypoint[] {
  const ordered = [...waypoints].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const index = ordered.findIndex((point) => point.id === waypointId);
  const target = index + offset;
  if (index < 0 || target < 1 || target >= ordered.length - 1) return ordered;
  [ordered[index], ordered[target]] = [ordered[target]!, ordered[index]!];
  return ordered.map((point, sequenceNumber) => ({ ...point, sequenceNumber }));
}

export function toGeoJson(route: PlannedRoute): string {
  const points = [...route.waypoints].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const error = validateWaypoints(points);
  if (error) throw new Error(error);
  return JSON.stringify({ type: 'Feature', properties: { name: route.name, journeyId: route.journeyId, routeId: route.id }, geometry: { type: 'LineString', coordinates: points.map((point) => [point.longitude, point.latitude]) } });
}

export function toGpx(route: PlannedRoute): string {
  const points = [...route.waypoints].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const error = validateWaypoints(points);
  if (error) throw new Error(error);
  const escapeXml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
  const waypoints = points.map((point) => `    <rtept lat="${point.latitude}" lon="${point.longitude}">${point.label ? `<name>${escapeXml(point.label)}</name>` : ''}</rtept>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="MyJourney" xmlns="http://www.topografix.com/GPX/1/1"><rte><name>${escapeXml(route.name)}</name>\n${waypoints}\n  </rte></gpx>`;
}

/** GPX track serialization retains pause/recovery boundaries as separate track segments. */
export function toGpxTrack(name: string, points: readonly RecordedTrackPoint[]): string {
  const ordered = [...points].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  validateRecordedTrack(ordered);
  const segments = groupTrackSegments(ordered);
  const escapeXml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
  const trackSegments = segments.map((segment) => `    <trkseg>\n${segment.map((point) => `      <trkpt lat="${point.latitude}" lon="${point.longitude}"><time>${escapeXml(point.recordedAt)}</time></trkpt>`).join('\n')}\n    </trkseg>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="MyJourney" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${escapeXml(name)}</name>\n${trackSegments}\n  </trk></gpx>`;
}

/** Each pause-delimited segment becomes its own GeoJSON feature; singleton segments remain points. */
export function toGeoJsonTrack(name: string, points: readonly RecordedTrackPoint[]): string {
  const ordered = [...points].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  validateRecordedTrack(ordered);
  const features = groupTrackSegments(ordered).map((segment) => ({
    type: 'Feature', properties: { name, segmentNumber: segment[0]?.segmentNumber ?? 0 },
    geometry: segment.length === 1
      ? { type: 'Point', coordinates: [segment[0]!.longitude, segment[0]!.latitude] }
      : { type: 'LineString', coordinates: segment.map((point) => [point.longitude, point.latitude]) },
  }));
  return JSON.stringify({ type: 'FeatureCollection', features });
}

function validTrackPoint(point: RecordedTrackPoint): boolean {
  return Number.isInteger(point.sequenceNumber) && point.sequenceNumber >= 0
    && Number.isInteger(point.segmentNumber ?? 0) && (point.segmentNumber ?? 0) >= 0
    && Number.isFinite(Date.parse(point.recordedAt))
    && Number.isFinite(point.latitude) && point.latitude >= -90 && point.latitude <= 90
    && Number.isFinite(point.longitude) && point.longitude >= -180 && point.longitude <= 180;
}

function validateRecordedTrack(points: readonly RecordedTrackPoint[]): void {
  if (points.length < 2 || points.some((point) => !validTrackPoint(point))) throw new Error('A recorded track needs at least two valid points.');
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1]!, current = points[i]!;
    if (current.sequenceNumber <= previous.sequenceNumber || (current.segmentNumber ?? 0) < (previous.segmentNumber ?? 0) || Date.parse(current.recordedAt) <= Date.parse(previous.recordedAt)) {
      throw new Error('Recorded track points must have increasing time, sequence, and segment order.');
    }
  }
}

function groupTrackSegments(points: readonly RecordedTrackPoint[]): RecordedTrackPoint[][] {
  const segments: RecordedTrackPoint[][] = [];
  let currentSegment: number | undefined;
  for (const point of points) {
    const segmentNumber = point.segmentNumber ?? 0;
    if (segmentNumber !== currentSegment) { segments.push([]); currentSegment = segmentNumber; }
    segments.at(-1)!.push(point);
  }
  return segments;
}
