import { isIsoCalendarDate } from './journey.ts';
import { calculateTrackDistance, type TrackingSession } from './tracking.ts';

export const ITINERARY_ITEM_KINDS = [
  'stop',
  'activity',
  'accommodation',
  'sightseeing',
] as const;

export type ItineraryItemKind = (typeof ITINERARY_ITEM_KINDS)[number];

export interface JourneyDay {
  id: string;
  journeyId: string;
  dayNumber: number;
  travelDate: string;
  travelTime?: string;
  startDestination?: string;
  endDestination?: string;
  plannedKilometers?: number;
  actualKilometers?: number;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineOrderEntry {
  position: number;
  timeMinutes?: number;
}

export function mergeTimelineEntries<T extends TimelineOrderEntry, U extends TimelineOrderEntry>(
  places: readonly T[],
  activities: readonly U[],
): Array<T | U> {
  const result: Array<T | U> = [];
  let placeIndex = 0;
  let activityIndex = 0;
  while (placeIndex < places.length || activityIndex < activities.length) {
    const place = places[placeIndex];
    const activity = activities[activityIndex];
    if (!place) {
      result.push(activity!);
      activityIndex += 1;
    } else if (!activity) {
      result.push(place);
      placeIndex += 1;
    } else {
      const byTime = place.timeMinutes !== undefined && activity.timeMinutes !== undefined
        ? place.timeMinutes - activity.timeMinutes
        : 0;
      const takePlace = byTime < 0 || (byTime === 0 && place.position <= activity.position);
      result.push(takePlace ? place : activity);
      if (takePlace) placeIndex += 1;
      else activityIndex += 1;
    }
  }
  return result;
}

export function addCalendarDays(value: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match || !isIsoCalendarDate(value) || !Number.isInteger(days)) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCFullYear(Number(match[1]));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function journeyScheduleStartDate(days: readonly JourneyDay[], configuredStartDate?: string): string | undefined {
  if (configuredStartDate && isIsoCalendarDate(configuredStartDate)) return configuredStartDate;
  const firstDay = [...days].sort((a, b) => a.dayNumber - b.dayNumber || a.travelDate.localeCompare(b.travelDate))[0];
  return firstDay ? addCalendarDays(firstDay.travelDate, 1 - firstDay.dayNumber) : undefined;
}

export function journeyDaysForDisplay(days: readonly JourneyDay[], configuredStartDate?: string): JourneyDay[] {
  const startDate = journeyScheduleStartDate(days, configuredStartDate);
  if (!startDate) return [...days].sort((a, b) => a.dayNumber - b.dayNumber);
  return days
    .map((day) => ({ ...day, travelDate: addCalendarDays(startDate, day.dayNumber - 1) }))
    .sort((a, b) => a.dayNumber - b.dayNumber || a.travelDate.localeCompare(b.travelDate));
}

export function nextJourneyDayDefaults(days: readonly JourneyDay[], configuredStartDate: string | undefined, fallbackDate: string): { dayNumber: number; travelDate: string } {
  const dayNumber = days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;
  const startDate = journeyScheduleStartDate(days, configuredStartDate) ?? fallbackDate;
  return { dayNumber, travelDate: addCalendarDays(startDate, dayNumber - 1) };
}

export interface JourneyDayDraftInput {
  dayNumber: string;
  travelDate: string;
  travelTime?: string;
  startDestination?: string;
  endDestination?: string;
  plannedKilometers?: string;
  actualKilometers?: string;
  stops?: JourneyDayStopDraftInput[];
}

export type JourneyDayStopStatus = 'pending' | 'arrived' | 'completed';
export interface JourneyDayStop { id: string; journeyDayId: string; position: number; placeName: string; notes?: string; status: JourneyDayStopStatus; isDetour: boolean; plannedLatitude?: number; plannedLongitude?: number; plannedLegKm?: number; plannedLegMinutes?: number; arrivedAt?: string; departedAt?: string; arrivedLatitude?: number; arrivedLongitude?: number; completedLatitude?: number; completedLongitude?: number; createdAt: string; updatedAt: string }
export interface JourneyDayStopDraftInput { id?: string; placeName: string; isDetour?: boolean }

export interface PlacePlanning { plannedLatitude?: number; plannedLongitude?: number; plannedLegKm?: number; plannedLegMinutes?: number }

export function summarizePlannedLegs(stops: readonly JourneyDayStop[]): { kilometers?: number; minutes?: number } {
  let kilometers: number | undefined;
  let minutes: number | undefined;
  for (const stop of stops) {
    if (stop.plannedLegKm !== undefined) kilometers = (kilometers ?? 0) + stop.plannedLegKm;
    if (stop.plannedLegMinutes !== undefined) minutes = (minutes ?? 0) + stop.plannedLegMinutes;
  }
  return { ...(kilometers !== undefined ? { kilometers } : {}), ...(minutes !== undefined ? { minutes } : {}) };
}

export function validatePlacePlanning(input: { latitude: string; longitude: string; kilometers: string; minutes: string }): { value?: PlacePlanning; error?: string } {
  const parse = (value: string) => value.trim() === '' ? undefined : Number(value.trim());
  const latitude = parse(input.latitude), longitude = parse(input.longitude), kilometers = parse(input.kilometers), minutes = parse(input.minutes);
  if ((latitude === undefined) !== (longitude === undefined) || (latitude !== undefined && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) || (longitude !== undefined && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) return { error: 'Enter both valid latitude and longitude, or leave both blank.' };
  if (kilometers !== undefined && (!Number.isFinite(kilometers) || kilometers < 0)) return { error: 'Enter a non-negative planned distance.' };
  if (minutes !== undefined && (!Number.isFinite(minutes) || minutes < 0)) return { error: 'Enter a non-negative planned duration.' };
  return { value: { ...(latitude !== undefined ? { plannedLatitude: latitude, plannedLongitude: longitude } : {}), ...(kilometers !== undefined ? { plannedLegKm: kilometers } : {}), ...(minutes !== undefined ? { plannedLegMinutes: minutes } : {}) } };
}

export function placeLegMetrics(
  previous: Pick<JourneyDayStop, 'departedAt'>,
  next: Pick<JourneyDayStop, 'arrivedAt'>,
  sessions: readonly TrackingSession[],
  dayId?: string,
): { kilometers?: number; seconds?: number } | undefined {
  const start = Date.parse(previous.departedAt ?? '');
  const end = Date.parse(next.arrivedAt ?? '');
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return undefined;
  const seconds = end > start ? (end - start) / 1000 : undefined;
  let distanceMeters = 0;
  let hasGpsDistance = false;
  for (const session of sessions) {
    if (dayId && session.journeyDayId && session.journeyDayId !== dayId) continue;
    const points = session.points.filter((point) => {
      const recordedAt = Date.parse(point.recordedAt);
      return recordedAt >= start && recordedAt <= end;
    });
    const segmentCounts = new Map<number, number>();
    for (const point of points) {
      const segment = point.segmentNumber ?? 0;
      segmentCounts.set(segment, (segmentCounts.get(segment) ?? 0) + 1);
    }
    if ([...segmentCounts.values()].some((count) => count > 1)) {
      hasGpsDistance = true;
      distanceMeters += calculateTrackDistance(points);
    }
  }
  if (seconds === undefined && !hasGpsDistance) return undefined;
  return { ...(hasGpsDistance ? { kilometers: distanceMeters / 1000 } : {}), ...(seconds !== undefined ? { seconds } : {}) };
}

export function stopNextActionAnchor(stops: readonly JourneyDayStop[]): JourneyDayStop | undefined {
  const visitedIndex = stops.findLastIndex((stop) => stop.status !== 'pending');
  if (visitedIndex < 0 || !stops[visitedIndex]?.departedAt) return undefined;
  let anchor = stops[visitedIndex]!;
  for (let index = visitedIndex + 1; index < stops.length && stops[index]?.isDetour && stops[index]?.status === 'pending'; index += 1) {
    anchor = stops[index]!;
  }
  return anchor;
}

export interface ValidatedJourneyDayInput {
  dayNumber: number;
  travelDate: string;
  travelTime?: string;
  startDestination?: string;
  endDestination?: string;
  plannedKilometers?: number;
  actualKilometers?: number;
  stops: JourneyDayStopDraftInput[];
}

export interface ItineraryItem {
  id: string;
  journeyDayId: string;
  journeyDayStopId?: string;
  position: number;
  kind: ItineraryItemKind;
  title: string;
  details?: string;
  placeName?: string;
  plannedStartTime?: string;
  plannedEndTime?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItineraryItemDraftInput {
  kind: string;
  title: string;
  details?: string;
  placeName?: string;
  plannedStartTime?: string;
  plannedEndTime?: string;
}

export interface ValidatedItineraryItemInput {
  kind: ItineraryItemKind;
  title: string;
  details?: string;
  placeName?: string;
  plannedStartTime?: string;
  plannedEndTime?: string;
}

export type JourneyDayErrors = Partial<
  Record<'dayNumber' | 'travelDate' | 'startDestination' | 'endDestination' | 'plannedKilometers' | 'actualKilometers' | 'stops', string>
>;

export type ItineraryItemErrors = Partial<
  Record<'kind' | 'title' | 'plannedStartTime' | 'plannedEndTime', string>
>;

function parseOptionalKilometers(value: string | undefined): number | undefined | null {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return undefined;
  const kilometers = Number(trimmed);
  return Number.isFinite(kilometers) && kilometers >= 0 ? kilometers : null;
}

function trimOptional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function validateJourneyDay(input: JourneyDayDraftInput): {
  value?: ValidatedJourneyDayInput;
  errors: JourneyDayErrors;
} {
  const errors: JourneyDayErrors = {};
  const dayNumber = Number(input.dayNumber.trim());
  if (!Number.isInteger(dayNumber) || dayNumber < 1) errors.dayNumber = 'Enter a whole day number greater than zero.';

  const travelDate = input.travelDate.trim();
  if (!isIsoCalendarDate(travelDate)) errors.travelDate = 'Enter a valid date in YYYY-MM-DD format.';
  const travelTime = input.travelTime?.trim() ?? '';
  if (travelTime && !isValidLocalTime(travelTime)) errors.travelDate = 'Choose a valid travel time.';

  const startDestination = trimOptional(input.startDestination);
  const endDestination = trimOptional(input.endDestination);
  if (startDestination && Array.from(startDestination).length > 160) {
    errors.startDestination = 'Use 160 characters or fewer.';
  }
  if (endDestination && Array.from(endDestination).length > 160) {
    errors.endDestination = 'Use 160 characters or fewer.';
  }

  const plannedKilometers = parseOptionalKilometers(input.plannedKilometers);
  const actualKilometers = parseOptionalKilometers(input.actualKilometers);
  if (plannedKilometers === null) errors.plannedKilometers = 'Enter a non-negative distance in kilometers.';
  if (actualKilometers === null) errors.actualKilometers = 'Enter a non-negative distance in kilometers.';
  const stops = (input.stops ?? []).map((stop) => ({ ...(stop.id ? { id: stop.id } : {}), ...(stop.isDetour ? { isDetour: true } : {}), placeName: stop.placeName.trim() }));
  if (stops.some((stop) => !stop.placeName || Array.from(stop.placeName).length > 160)) errors.stops = 'Each place needs a name of 1 to 160 characters.';

  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    value: {
      dayNumber,
      travelDate,
      ...(travelTime ? { travelTime } : {}),
      ...(startDestination ? { startDestination } : {}),
      ...(endDestination ? { endDestination } : {}),
      ...(typeof plannedKilometers === 'number' ? { plannedKilometers } : {}),
      ...(typeof actualKilometers === 'number' ? { actualKilometers } : {}),
      stops,
    },
  };
}

function isValidLocalTime(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return false;
  return Number(match[1]) <= 23 && Number(match[2]) <= 59;
}

export function validateItineraryItem(input: ItineraryItemDraftInput): {
  value?: ValidatedItineraryItemInput;
  errors: ItineraryItemErrors;
} {
  const errors: ItineraryItemErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = 'Enter a title.';
  else if (Array.from(title).length > 160) errors.title = 'Use 160 characters or fewer.';

  if (!ITINERARY_ITEM_KINDS.includes(input.kind as ItineraryItemKind)) {
    errors.kind = 'Choose an itinerary type.';
  }

  const plannedStartTime = input.plannedStartTime?.trim() ?? '';
  const plannedEndTime = input.plannedEndTime?.trim() ?? '';
  if (plannedStartTime && !isValidLocalTime(plannedStartTime)) {
    errors.plannedStartTime = 'Use a valid 24-hour time in HH:MM format.';
  }
  if (plannedEndTime && !isValidLocalTime(plannedEndTime)) {
    errors.plannedEndTime = 'Use a valid 24-hour time in HH:MM format.';
  }
  if (plannedStartTime && plannedEndTime && plannedEndTime <= plannedStartTime) {
    errors.plannedEndTime = 'End time must be later than start time.';
  }

  if (Object.keys(errors).length > 0) return { errors };
  const details = trimOptional(input.details);
  const placeName = trimOptional(input.placeName);
  return {
    errors,
    value: {
      kind: input.kind as ItineraryItemKind,
      title,
      ...(details ? { details } : {}),
      ...(placeName ? { placeName } : {}),
      ...(plannedStartTime ? { plannedStartTime } : {}),
      ...(plannedEndTime ? { plannedEndTime } : {}),
    },
  };
}
