import {
  validateJourneyDraft,
  canTransitionJourney,
  type JourneyDraftInput,
  type JourneySummary,
  type JourneyLifecycle,
  type ValidatedJourneyDraft,
} from '../domain/journey.ts';
import { createLocalId } from '../domain/ids.ts';

export interface JourneyRepository {
  create(journey: JourneySummary): Promise<void>;
  delete(id: string): Promise<boolean>;
  list(): Promise<JourneySummary[]>;
  getById(id: string): Promise<JourneySummary | undefined>;
  updateDetails(id: string, expectedLifecycle: JourneyLifecycle, fields: ValidatedJourneyDraft): Promise<boolean>;
  transitionLifecycle(
    id: string,
    expected: JourneyLifecycle,
    next: JourneyLifecycle,
  ): Promise<boolean>;
  recordEndpointEvent(
    id: string,
    endpoint: 'start' | 'end',
    timestamp: string,
    coordinates?: { latitude: number; longitude: number },
    odometerKm?: number,
    localDateTime?: { date: string; time: string },
  ): Promise<'updated' | 'not-found' | 'invalid'>;
}

export type CreateJourneyResult =
  | { ok: true; journey: JourneySummary }
  | { ok: false; kind: 'validation'; errors: Record<string, string> }
  | { ok: false; kind: 'persistence' };

export type UpdateJourneyResult =
  | { ok: true }
  | { ok: false; kind: 'validation'; errors: Record<string, string> }
  | { ok: false; kind: 'not-found' }
  | { ok: false; kind: 'read-only' }
  | { ok: false; kind: 'persistence' };

export type JourneyFormResult = CreateJourneyResult | UpdateJourneyResult;

export type TransitionJourneyResult =
  | { ok: true }
  | { ok: false; kind: 'invalid-transition' }
  | { ok: false; kind: 'not-found-or-stale' }
  | { ok: false; kind: 'persistence' };

export type DuplicateJourneyResult =
  | { ok: true; journey: JourneySummary }
  | { ok: false; kind: 'not-found' | 'persistence' };

export type DeleteJourneyResult =
  | { ok: true; journey: JourneySummary }
  | { ok: false; kind: 'not-found' | 'persistence' };

export async function createJourney(
  repository: JourneyRepository,
  input: JourneyDraftInput,
): Promise<CreateJourneyResult> {
  const validation = validateJourneyDraft(input);
  if (!validation.value) {
    return { ok: false, kind: 'validation', errors: validation.errors };
  }

  const { vehicleId, ...details } = validation.value;
  const journey: JourneySummary = {
    id: createLocalId('jrn'),
    ...details,
    ...(vehicleId ? { vehicleId } : {}),
    lifecycle: 'draft',
    createdAt: new Date().toISOString(),
  };

  try {
    await repository.create(journey);
    return { ok: true, journey };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function duplicateJourney(repository: JourneyRepository, id: string, now = new Date().toISOString()): Promise<DuplicateJourneyResult> {
  try {
    const source = await repository.getById(id);
    if (!source) return { ok: false, kind: 'not-found' };
    const suffix = ' (copy)';
    const title = `${Array.from(source.title).slice(0, 120 - Array.from(suffix).length).join('')}${suffix}`;
    const validation = validateJourneyDraft({ title, mode: source.mode, startLocation: source.startLocation, endLocation: source.endLocation, description: source.description, plannedStartDate: source.plannedStartDate, plannedStartTime: source.plannedStartTime });
    if (!validation.value) return { ok: false, kind: 'persistence' };
    const { vehicleId: _vehicleId, ...details } = validation.value;
    const journey: JourneySummary = { id: createLocalId('jrn'), ...details, lifecycle: 'draft', createdAt: now };
    await repository.create(journey);
    return { ok: true, journey };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function deleteJourney(repository: JourneyRepository, id: string): Promise<DeleteJourneyResult> {
  try {
    const journey = await repository.getById(id);
    if (!journey) return { ok: false, kind: 'not-found' };
    const deleted = await repository.delete(id);
    return deleted ? { ok: true, journey } : { ok: false, kind: 'not-found' };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function listJourneys(repository: JourneyRepository): Promise<JourneySummary[]> {
  return repository.list();
}

export async function updateJourney(
  repository: JourneyRepository,
  id: string,
  expectedLifecycle: JourneyLifecycle,
  input: JourneyDraftInput,
): Promise<UpdateJourneyResult> {
  if (expectedLifecycle === 'archived') return { ok: false, kind: 'read-only' };

  const validation = validateJourneyDraft(input);
  if (!validation.value) {
    return { ok: false, kind: 'validation', errors: validation.errors };
  }

  try {
    const updated = await repository.updateDetails(id, expectedLifecycle, validation.value);
    return updated ? { ok: true } : { ok: false, kind: 'not-found' };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function transitionJourney(
  repository: JourneyRepository,
  id: string,
  expected: JourneyLifecycle,
  next: JourneyLifecycle,
): Promise<TransitionJourneyResult> {
  if (!canTransitionJourney(expected, next)) {
    return { ok: false, kind: 'invalid-transition' };
  }

  try {
    const changed = await repository.transitionLifecycle(id, expected, next);
    return changed ? { ok: true } : { ok: false, kind: 'not-found-or-stale' };
  } catch {
    return { ok: false, kind: 'persistence' };
  }
}

export async function recordJourneyEndpoint(
  repository: JourneyRepository,
  id: string,
  endpoint: 'start' | 'end',
  timestamp: string,
  coordinates?: { latitude: number; longitude: number },
  odometerKm?: number,
  localDateTime?: { date: string; time: string },
): Promise<'updated' | 'not-found' | 'invalid' | 'persistence'> {
  if (!Number.isFinite(Date.parse(timestamp))
    || (coordinates && (!Number.isFinite(coordinates.latitude) || coordinates.latitude < -90 || coordinates.latitude > 90
      || !Number.isFinite(coordinates.longitude) || coordinates.longitude < -180 || coordinates.longitude > 180))
    || (odometerKm !== undefined && (!Number.isFinite(odometerKm) || odometerKm < 0))) return 'invalid';
  try {
    return await repository.recordEndpointEvent(id, endpoint, timestamp, coordinates, odometerKm, localDateTime);
  } catch {
    return 'persistence';
  }
}
