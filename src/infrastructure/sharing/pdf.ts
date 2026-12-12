const WIN_ANSI: Record<number, number> = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };
const REVERSE_WIN_ANSI = new Map(Object.entries(WIN_ANSI).map(([codepoint, byte]) => [byte, Number(codepoint)]));

/** Creates a self-contained, text-only PDF using the standard Helvetica/WinAnsi font. */
export function createTextPdf(lines: readonly string[]): Uint8Array {
  const wrapped = lines.flatMap((line) => wrap(line, 92));
  const pages: string[][] = [];
  for (let index = 0; index < wrapped.length; index += 48) pages.push(wrapped.slice(index, index + 48));
  if (!pages.length) pages.push(['MyJourney']);
  const objects: Uint8Array[] = [];
  objects[1] = ascii('<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ');
  objects[2] = ascii(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  objects[3] = ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  pages.forEach((pageLines, index) => {
    const pageId = 4 + index * 2, contentId = pageId + 1;
    const commands: number[] = [...ascii('BT\n/F1 11 Tf\n48 794 Td\n14 TL\n')];
    for (const line of pageLines) commands.push(...pdfString(line), ...ascii(' Tj\nT*\n'));
    commands.push(...ascii('ET'));
    const content = Uint8Array.from(commands);
    objects[pageId] = ascii(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects[contentId] = concat([ascii(`<< /Length ${content.length} >>\nstream\n`), content, ascii('\nendstream')]);
  });
  const header = Uint8Array.from([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x34,0x0a,0x25,0xe2,0xe3,0xcf,0xd3,0x0a]);
  const parts: Uint8Array[] = [header], offsets = new Array<number>(objects.length).fill(0);
  let length = header.length;
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = length;
    const object = concat([ascii(`${id} 0 obj\n`), objects[id]!, ascii('\nendobj\n')]);
    parts.push(object); length += object.length;
  }
  const xrefOffset = length;
  const xref = ['xref', `0 ${objects.length}`, '0000000000 65535 f '];
  for (let id = 1; id < objects.length; id += 1) xref.push(`${String(offsets[id]).padStart(10, '0')} 00000 n `);
  xref.push('trailer', `<< /Size ${objects.length} /Root 1 0 R >>`, 'startxref', String(xrefOffset), '%%EOF');
  parts.push(ascii(xref.join('\n')));
  return concat(parts);
}

export function pdfHasUnsupportedCharacters(lines: readonly string[]): boolean {
  return lines.some((line) => [...line].some((char) => {
    const cp = char.codePointAt(0)!;
    return cp > 0xff && WIN_ANSI[cp] === undefined;
  }));
}

function wrap(value: string, max: number): string[] {
  const result: string[] = [];
  for (const paragraph of value.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { result.push(''); continue; }
    let line = '';
    for (const word of words) {
      if (line && line.length + word.length + 1 > max) { result.push(line); line = ''; }
      line += `${line ? ' ' : ''}${word}`;
    }
    result.push(line);
  }
  return result;
}
function pdfString(value: string): number[] {
  const output: number[] = [0x28];
  for (const char of value) {
    const cp = char.codePointAt(0)!;
    const byte = cp <= 0x7e ? cp : cp <= 0xff ? cp : WIN_ANSI[cp] ?? 0x3f;
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) output.push(0x5c);
    output.push(byte);
  }
  output.push(0x29);
  return output;
}
function ascii(value: string): Uint8Array { return Uint8Array.from([...value].map((char) => char.charCodeAt(0) & 0xff)); }
function concat(parts: readonly Uint8Array[]): Uint8Array {
  const output = new Uint8Array(parts.reduce((sum, item) => sum + item.length, 0));
  let offset = 0; for (const item of parts) { output.set(item, offset); offset += item.length; }
  return output;
}
