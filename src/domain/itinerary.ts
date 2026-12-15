import { isIsoCalendarDate } from './journey.ts';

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

export type JourneyDayStopStatus = 'pending' | 'ongoing' | 'completed';
export interface JourneyDayStop { id: string; journeyDayId: string; position: number; placeName: string; notes?: string; status: JourneyDayStopStatus; isDetour: boolean; arrivedAt?: string; departedAt?: string; arrivedLatitude?: number; arrivedLongitude?: number; completedLatitude?: number; completedLongitude?: number; createdAt: string; updatedAt: string }
export interface JourneyDayStopDraftInput { id?: string; placeName: string; isDetour?: boolean }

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
