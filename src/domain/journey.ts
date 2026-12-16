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
  description?: string;
  plannedStartDate?: string;
  plannedStartTime?: string;
}

export interface ValidatedJourneyDraft {
  title: string;
  mode: TravelMode;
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
  vehicleMode?: TravelMode;
  vehicleName?: string;
}

export type JourneyValidationErrors = Partial<
  Record<'title' | 'mode' | 'plannedStartDate', string>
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

  if (Object.keys(errors).length > 0) return { errors };

  const description = input.description?.trim();
  return {
    errors,
    value: {
      title,
      mode: input.mode as TravelMode,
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
