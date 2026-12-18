import type { JourneyLifecycle } from '../domain/journey.ts';
import {
  validateItineraryItem,
  validateJourneyDay,
  type ItineraryItem,
  type ItineraryItemDraftInput,
  type JourneyDay,
  type JourneyDayDraftInput,
  type JourneyDayStop,
} from '../domain/itinerary.ts';
import { createLocalId } from '../domain/ids.ts';
import type { ItineraryRepository } from '../infrastructure/sqlite/SQLiteItineraryRepository.ts';

export type ItineraryMutationResult =
  | { ok: true }
  | { ok: false; kind: 'validation'; errors: Record<string, string> }
  | { ok: false; kind: 'read-only' }
  | { ok: false; kind: 'conflict' }
  | { ok: false; kind: 'not-found' }
  | { ok: false; kind: 'persistence' };

export async function saveJourneyDay(
  repository: ItineraryRepository,
  journeyId: string,
  lifecycle: JourneyLifecycle,
  input: JourneyDayDraftInput,
  existing?: JourneyDay,
): Promise<ItineraryMutationResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  const validation = validateJourneyDay(input);
  if (!validation.value) return { ok: false, kind: 'validation', errors: validation.errors };
  const now = new Date().toISOString();
  const dayId = existing?.id ?? createLocalId('day');
  const stops: JourneyDayStop[] = validation.value.stops.map((stop, position) => ({ id: stop.id ?? createLocalId('dst'), journeyDayId: dayId, position, placeName: stop.placeName, status: 'pending', isDetour: stop.isDetour ?? false, createdAt: now, updatedAt: now }));
  const firstPlace = stops[0]?.placeName;
  const lastPlace = stops[stops.length - 1]?.placeName;
  const day: JourneyDay = {
    id: dayId,
    journeyId,
    ...validation.value,
    startDestination: firstPlace ?? validation.value.startDestination,
    endDestination: lastPlace ?? validation.value.endDestination,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  try {
    if (existing) return (await repository.updateDay(day, stops)) ? { ok: true } : { ok: false, kind: 'not-found' };
    await repository.createDay(day, stops);
    return { ok: true };
  } catch (error) {
    return isUniqueConflict(error) ? { ok: false, kind: 'conflict' } : { ok: false, kind: 'persistence' };
  }
}

export async function deleteJourneyDay(
  repository: ItineraryRepository,
  journeyId: string,
  lifecycle: JourneyLifecycle,
  dayId: string,
): Promise<ItineraryMutationResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  try {
    return (await repository.deleteDay(journeyId, dayId)) ? { ok: true } : { ok: false, kind: 'not-found' };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function saveItineraryItem(
  repository: ItineraryRepository,
  lifecycle: JourneyLifecycle,
  journeyDayId: string,
  input: ItineraryItemDraftInput,
  existing?: ItineraryItem,
  journeyDayStopId?: string,
): Promise<ItineraryMutationResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  const validation = validateItineraryItem(input);
  if (!validation.value) return { ok: false, kind: 'validation', errors: validation.errors };
  try {
    const now = new Date().toISOString();
    const item: ItineraryItem = {
      id: existing?.id ?? createLocalId('itm'),
      journeyDayId,
      ...((journeyDayStopId ?? existing?.journeyDayStopId) ? { journeyDayStopId: journeyDayStopId ?? existing?.journeyDayStopId } : {}),
      position: existing?.position ?? await repository.nextItemPosition(journeyDayId),
      ...validation.value,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    if (existing) return (await repository.updateItem(item)) ? { ok: true } : { ok: false, kind: 'not-found' };
    await repository.createItem(item);
    return { ok: true };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function deleteItineraryItem(
  repository: ItineraryRepository,
  lifecycle: JourneyLifecycle,
  journeyDayId: string,
  itemId: string,
): Promise<ItineraryMutationResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  try {
    return (await repository.deleteItem(journeyDayId, itemId)) ? { ok: true } : { ok: false, kind: 'not-found' };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed/i.test(error.message);
}
