import { isIsoCalendarDate } from './journey.ts';

export interface JournalEntry {
  id: string; journeyId: string; journeyDayId?: string; entryDate: string; entryTime?: string; title?: string; body: string; createdAt: string; updatedAt: string;
}

export interface JournalDraftInput { entryDate: string; entryTime?: string; title?: string; body: string; journeyDayId?: string }
export interface ValidatedJournalInput { entryDate: string; entryTime?: string; title?: string; body: string; journeyDayId?: string }
export type JournalErrors = Partial<Record<'entryDate' | 'entryTime' | 'title' | 'body', string>>;

export function validateJournalEntry(input: JournalDraftInput): { value?: ValidatedJournalInput; errors: JournalErrors } {
  const errors: JournalErrors = {};
  const entryDate = input.entryDate.trim();
  if (!isIsoCalendarDate(entryDate)) errors.entryDate = 'Enter a valid date in YYYY-MM-DD format.';
  const entryTime = input.entryTime?.trim() ?? '';
  if (entryTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(entryTime)) errors.entryTime = 'Enter a valid time in HH:MM format.';
  const title = input.title?.trim() ?? '';
  if (Array.from(title).length > 160) errors.title = 'Use 160 characters or fewer.';
  const body = input.body.trim();
  if (!body) errors.body = 'Write a journal entry.';
  else if (Array.from(body).length > 20000) errors.body = 'Use 20,000 characters or fewer.';
  if (Object.keys(errors).length) return { errors };
  return { errors, value: { entryDate, body, ...(entryTime ? { entryTime } : {}), ...(title ? { title } : {}), ...(input.journeyDayId?.trim() ? { journeyDayId: input.journeyDayId.trim() } : {}) } };
}
