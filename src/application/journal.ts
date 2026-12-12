import { createLocalId } from '../domain/ids.ts';
import { validateJournalEntry, type JournalDraftInput, type JournalEntry } from '../domain/journal.ts';
import type { JourneyLifecycle } from '../domain/journey.ts';
import type { JournalRepository } from '../infrastructure/sqlite/SQLiteJournalRepository.ts';

export type JournalResult = { ok: true } | { ok: false; kind: 'validation' | 'read-only' | 'not-found' | 'conflict' | 'persistence'; message?: string };

export async function saveJournalEntry(repository: JournalRepository, journeyId: string, lifecycle: JourneyLifecycle, input: JournalDraftInput, existing?: JournalEntry): Promise<JournalResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  const validation = validateJournalEntry(input);
  if (!validation.value) return { ok: false, kind: 'validation', message: Object.values(validation.errors)[0] };
  const now = new Date().toISOString();
  const entry: JournalEntry = {
    id: existing?.id ?? createLocalId('jnl'), journeyId, ...validation.value,
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  };
  try {
    if (existing) return await repository.updateEntry(entry) ? { ok: true } : { ok: false, kind: 'not-found' };
    await repository.createEntry(entry);
    return { ok: true };
  } catch (error) {
    if (error instanceof Error && /foreign key constraint/i.test(error.message)) return { ok: false, kind: 'conflict', message: 'Choose a travel day from this journey.' };
    return { ok: false, kind: 'persistence', message: 'The journal entry could not be saved. Your writing is still here.' };
  }
}

export async function deleteJournalEntry(repository: JournalRepository, journeyId: string, lifecycle: JourneyLifecycle, entryId: string): Promise<JournalResult> {
  if (lifecycle === 'archived') return { ok: false, kind: 'read-only' };
  try { return await repository.deleteEntry(journeyId, entryId) ? { ok: true } : { ok: false, kind: 'not-found' }; }
  catch { return { ok: false, kind: 'persistence', message: 'The journal entry could not be deleted.' }; }
}
