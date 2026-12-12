import type { JourneyLifecycle } from '../domain/journey.ts';
import {
  validateItineraryItem,
  validateJourneyDay,
  type ItineraryItem,
  type ItineraryItemDraftInput,
  type JourneyDay,
  type JourneyDayDraftInput,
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
  const day: JourneyDay = {
    id: existing?.id ?? createLocalId('day'),
    journeyId,
    ...validation.value,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  try {
    if (existing) return (await repository.updateDay(day)) ? { ok: true } : { ok: false, kind: 'not-found' };
    await repository.createDay(day);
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
): Promise<ItineraryMutationResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  const validation = validateItineraryItem(input);
  if (!validation.value) return { ok: false, kind: 'validation', errors: validation.errors };
  try {
    const now = new Date().toISOString();
    const item: ItineraryItem = {
      id: existing?.id ?? createLocalId('itm'),
      journeyDayId,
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
