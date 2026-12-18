import test from 'node:test';
import assert from 'node:assert/strict';
import { isIsoCalendarDate, validateJourneyDraft } from './journey.ts';

test('accepts a minimally valid journey and trims its title', () => {
  const result = validateJourneyDraft({ title: '  Coast ride  ', mode: 'motorcycle' });

  assert.deepEqual(result.errors, {});
  assert.equal(result.value?.title, 'Coast ride');
  assert.equal(result.value?.mode, 'motorcycle');
});

test('rejects an empty title and missing mode', () => {
  const result = validateJourneyDraft({ title: '  ', mode: '' });

  assert.equal(result.value, undefined);
  assert.ok(result.errors.title);
  assert.ok(result.errors.mode);
});

test('limits title length by Unicode code points', () => {
  assert.ok(validateJourneyDraft({ title: '🧭'.repeat(120), mode: 'walking' }).value);
  assert.ok(validateJourneyDraft({ title: '🧭'.repeat(121), mode: 'walking' }).errors.title);
});

test('accepts an optional description and valid calendar date', () => {
  const result = validateJourneyDraft({
    title: 'Weekend',
    mode: 'car',
    description: '  Along the coast  ',
    plannedStartDate: '2028-02-29',
  });

  assert.equal(result.value?.description, 'Along the coast');
  assert.equal(result.value?.plannedStartDate, '2028-02-29');
});

test('rejects impossible and malformed planned dates', () => {
  for (const value of ['2027-02-29', '2028-13-01', '2028-2-01', 'not-a-date']) {
    assert.equal(isIsoCalendarDate(value), false, value);
    assert.ok(
      validateJourneyDraft({ title: 'Trip', mode: 'other', plannedStartDate: value }).errors
        .plannedStartDate,
    );
  }
});

test('stores an empty optional description and date as absent', () => {
  const result = validateJourneyDraft({
    title: 'Trip',
    mode: 'other',
    description: '  ',
    plannedStartDate: '  ',
  });

  test('validates journey endpoint length and trims saved locations', () => {
    const valid = validateJourneyDraft({ title: 'Trip', mode: 'car', startLocation: ' Home ', endLocation: ' Beach ' });
    assert.equal(valid.value.startLocation, 'Home');
    assert.equal(valid.value.endLocation, 'Beach');
    assert.ok(validateJourneyDraft({ title: 'Trip', mode: 'car', startLocation: 'x'.repeat(161) }).errors.startLocation);
  });

  assert.equal(result.value?.description, undefined);
  assert.equal(result.value?.plannedStartDate, undefined);
});
