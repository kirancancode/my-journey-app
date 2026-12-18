import type { JourneyLifecycle, JourneySummary } from '../domain/journey.ts';

export function journeySectionLifecycle(
  journey: Pick<JourneySummary, 'lifecycle' | 'plannedStartDate' | 'journeyStartDate'>,
  hasOngoingPlace: boolean,
  today: string,
): JourneyLifecycle {
  if (journey.lifecycle === 'draft' || journey.lifecycle === 'archived' || journey.lifecycle === 'completed') return journey.lifecycle;
  if (hasOngoingPlace) return 'ongoing';

  const startDate = journey.plannedStartDate ?? journey.journeyStartDate;
  if (!startDate) return journey.lifecycle === 'ongoing' ? 'ongoing' : 'planned';
  return startDate > today ? 'planned' : 'ongoing';
}
