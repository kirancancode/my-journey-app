import test from 'node:test';
import assert from 'node:assert/strict';
import { createTextPdf, pdfHasUnsupportedCharacters } from './pdf.ts';

test('creates a paginated PDF report and discloses unsupported glyphs', () => {
  const lines = ['MyJourney trip summary', ...Array.from({ length: 60 }, (_, i) => `Day ${i + 1}: road and memory`), 'Route — café'];
  const bytes = createTextPdf(lines);
  const text = String.fromCharCode(...bytes.slice(0, 8));
  assert.equal(text, '%PDF-1.4');
  assert.ok(String.fromCharCode(...bytes.slice(-80)).includes('%%EOF'));
  assert.equal(pdfHasUnsupportedCharacters(lines), false);
  assert.equal(pdfHasUnsupportedCharacters(['यात्रा']), true);
});
