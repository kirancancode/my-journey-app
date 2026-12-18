export const TRAVEL_MODES = [
  'motorcycle',
  'car',
  'bicycle',
  'walking',
  'public_transportation',
  'other',
] as const;

export type TravelMode = (typeof TRAVEL_MODES)[number];
export const JOURNEY_LIFECYCLES = ['draft', 'planned', 'ongoing', 'completed', 'archived'] as const;
export type JourneyLifecycle = (typeof JOURNEY_LIFECYCLES)[number];

export interface JourneyDraftInput {
  title: string;
  mode: string;
  vehicleId?: string | null;
  startLocation?: string;
  endLocation?: string;
  description?: string;
  plannedStartDate?: string;
  plannedStartTime?: string;
}

export interface ValidatedJourneyDraft {
  title: string;
  mode: TravelMode;
  vehicleId?: string | null;
  startLocation?: string;
  endLocation?: string;
  description?: string;
  plannedStartDate?: string;
  plannedStartTime?: string;
}

export interface JourneySummary {
  id: string;
  title: string;
  mode: TravelMode;
  description?: string;
  lifecycle: JourneyLifecycle;
  displayLifecycle?: JourneyLifecycle;
  createdAt: string;
  plannedStartDate?: string;
  plannedStartTime?: string;
  vehicleId?: string;
  journeyStartDate?: string;
  journeyStartTime?: string;
  journeyEndDate?: string;
  totalKilometers?: number;
  totalDurationSeconds?: number;
  elapsedSeconds?: number;
  vehicleMode?: TravelMode;
  vehicleName?: string;
  startLocation?: string;
  endLocation?: string;
  startedAt?: string;
  reachedAt?: string;
  startedLatitude?: number;
  startedLongitude?: number;
  reachedLatitude?: number;
  reachedLongitude?: number;
  openingOdometerKm?: number;
  closingOdometerKm?: number;
}

export type JourneyValidationErrors = Partial<
  Record<'title' | 'mode' | 'plannedStartDate' | 'startLocation' | 'endLocation', string>
>;

const ALLOWED_LIFECYCLE_TRANSITIONS: Record<JourneyLifecycle, readonly JourneyLifecycle[]> = {
  draft: ['planned', 'ongoing', 'archived'],
  planned: ['ongoing', 'completed', 'archived'],
  ongoing: ['completed', 'archived'],
  completed: ['ongoing', 'archived'],
  archived: [],
};

export function allowedLifecycleTransitions(current: JourneyLifecycle): readonly JourneyLifecycle[] {
  return ALLOWED_LIFECYCLE_TRANSITIONS[current];
}

export function canTransitionJourney(
  current: JourneyLifecycle,
  next: JourneyLifecycle,
): boolean {
  return ALLOWED_LIFECYCLE_TRANSITIONS[current].includes(next);
}

export function isIsoCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

export function validateJourneyDraft(input: JourneyDraftInput): {
  value?: ValidatedJourneyDraft;
  errors: JourneyValidationErrors;
} {
  const title = input.title.trim();
  const errors: JourneyValidationErrors = {};

  if (title.length === 0) {
    errors.title = 'Enter a journey title.';
  } else if (Array.from(title).length > 120) {
    errors.title = 'Use 120 characters or fewer.';
  }

  if (!TRAVEL_MODES.includes(input.mode as TravelMode)) {
    errors.mode = 'Choose a travel mode.';
  }

  const plannedStartDate = input.plannedStartDate?.trim() ?? '';
  if (plannedStartDate && !isIsoCalendarDate(plannedStartDate)) {
    errors.plannedStartDate = 'Use a valid date in YYYY-MM-DD format.';
  }
  const plannedStartTime = input.plannedStartTime?.trim() ?? '';
  if (plannedStartTime && !isValidTime(plannedStartTime)) errors.plannedStartDate = 'Choose a valid start time.';
  const startLocation = input.startLocation?.trim() ?? '';
  const endLocation = input.endLocation?.trim() ?? '';
  if (Array.from(startLocation).length > 160) errors.startLocation = 'Use 160 characters or fewer.';
  if (Array.from(endLocation).length > 160) errors.endLocation = 'Use 160 characters or fewer.';

  if (Object.keys(errors).length > 0) return { errors };

  const description = input.description?.trim();
  return {
    errors,
    value: {
      title,
      mode: input.mode as TravelMode,
      ...(input.vehicleId !== undefined ? { vehicleId: input.vehicleId?.trim() || null } : {}),
      ...(startLocation ? { startLocation } : {}),
      ...(endLocation ? { endLocation } : {}),
      ...(description ? { description } : {}),
      ...(plannedStartDate ? { plannedStartDate } : {}),
      ...(plannedStartTime ? { plannedStartTime } : {}),
    },
  };
}

function isValidTime(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return Boolean(match && Number(match[1]) < 24 && Number(match[2]) < 60);
}
