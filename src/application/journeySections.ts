import type { JourneyLifecycle, JourneySummary } from '../domain/journey.ts';

export function journeySectionLifecycle(
  journey: Pick<JourneySummary, 'lifecycle' | 'plannedStartDate' | 'journeyStartDate'>,
  hasOngoingPlace: boolean,
  today: string,
): JourneyLifecycle {
  if (journey.lifecycle === 'draft' || journey.lifecycle === 'archived') return journey.lifecycle;
  if (hasOngoingPlace) return 'ongoing';
  if (journey.lifecycle === 'completed') return 'completed';

  const startDate = journey.plannedStartDate ?? journey.journeyStartDate;
  if (!startDate) return journey.lifecycle === 'ongoing' ? 'ongoing' : 'planned';
  return startDate > today ? 'planned' : 'ongoing';
}
