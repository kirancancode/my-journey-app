export interface ZipEntry { path: string; data: Uint8Array }
const MAX_ENTRIES = 10_000;
const MAX_ENTRY_BYTES = 512 * 1024 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024;
const EOCD = 0x06054b50, LOCAL = 0x04034b50, CENTRAL = 0x02014b50;

export function isSafeArchivePath(path: string): boolean {
  return path.length > 0 && !path.startsWith('/') && !path.startsWith('\\') && !/^[A-Za-z]:/.test(path)
    && !path.includes('\\') && path.split('/').every((part) => part.length > 0 && part !== '.' && part !== '..');
}

export function encodeZipStore(entries: readonly ZipEntry[]): Uint8Array {
  if (entries.length === 0 || entries.length > MAX_ENTRIES) throw new Error('Archive has an unsupported number of files.');
  const names = new Set<string>();
  let total = 0;
  const localParts: Uint8Array[] = [], centralParts: Uint8Array[] = [];
  let localOffset = 0;
  for (const entry of entries) {
    if (!isSafeArchivePath(entry.path) || names.has(entry.path)) throw new Error('Archive contains an unsafe or duplicate path.');
    names.add(entry.path);
    if (entry.data.byteLength > MAX_ENTRY_BYTES || (total += entry.data.byteLength) > MAX_TOTAL_BYTES) throw new Error('Archive exceeds the supported size limit.');
    const name = utf8Encode(entry.path);
    if (name.length > 0xffff) throw new Error('Archive path is too long.');
    const crc = crc32(entry.data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, LOCAL, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint16(10, 0, true); lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, entry.data.length, true); lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true); local.set(name, 30);
    localParts.push(local, entry.data);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, CENTRAL, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, entry.data.length, true); cv.setUint32(24, entry.data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, localOffset, true); central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length + entry.data.length;
  }
  const centralOffset = localOffset;
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  if (centralOffset > 0xffffffff || centralSize > 0xffffffff) throw new Error('ZIP64 archives are not supported.');
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, EOCD, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, centralOffset, true); ev.setUint16(20, 0, true);
  return concat([...localParts, ...centralParts, end]);
}

export function decodeZipStore(archive: Uint8Array): ZipEntry[] {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const min = Math.max(0, archive.length - 65_557);
  let eocd = -1;
  for (let offset = archive.length - 22; offset >= min; offset -= 1) if (view.getUint32(offset, true) === EOCD) { eocd = offset; break; }
  if (eocd < 0) throw new Error('Archive directory is missing or corrupt.');
  const disk = view.getUint16(eocd + 4, true), centralDisk = view.getUint16(eocd + 6, true);
  const countDisk = view.getUint16(eocd + 8, true), count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true), centralOffset = view.getUint32(eocd + 16, true);
  const commentLength = view.getUint16(eocd + 20, true);
  if (disk !== 0 || centralDisk !== 0 || countDisk !== count || count > MAX_ENTRIES || centralOffset + centralSize !== eocd || eocd + 22 + commentLength !== archive.length) throw new Error('Multi-disk, ZIP64, or malformed archives are unsupported.');
  const entries: ZipEntry[] = [], names = new Set<string>();
  let cursor = centralOffset, total = 0;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > eocd || view.getUint32(cursor, true) !== CENTRAL) throw new Error('Archive directory entry is malformed.');
    const madeBy = view.getUint16(cursor + 4, true), flags = view.getUint16(cursor + 8, true), method = view.getUint16(cursor + 10, true);
    const checksum = view.getUint32(cursor + 16, true), compressed = view.getUint32(cursor + 20, true), size = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true), extraLen = view.getUint16(cursor + 30, true), commentLen = view.getUint16(cursor + 32, true);
    const externalAttrs = view.getUint32(cursor + 38, true), localOffset = view.getUint32(cursor + 42, true);
    const nextCursor = cursor + 46 + nameLen + extraLen + commentLen;
    if (nextCursor > eocd || size !== compressed || size > MAX_ENTRY_BYTES || (total += size) > MAX_TOTAL_BYTES) throw new Error('Archive entry has unsupported compression or size.');
    if ((flags & 1) !== 0 || (flags & 0x0008) !== 0 || method !== 0) throw new Error('Encrypted, streamed, or compressed ZIP entries are unsupported.');
    const name = utf8Decode(archive.subarray(cursor + 46, cursor + 46 + nameLen));
    if (!isSafeArchivePath(name) || names.has(name)) throw new Error('Archive contains an unsafe or duplicate path.');
    names.add(name);
    // Unix creators encode file type in the upper external attributes. Reject symbolic links.
    if ((madeBy >>> 8) === 3 && ((externalAttrs >>> 16) & 0xf000) === 0xa000) throw new Error('Symbolic links are unsupported in archives.');
    if (localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== LOCAL) throw new Error('Archive file header is malformed.');
    const localFlags = view.getUint16(localOffset + 6, true), localMethod = view.getUint16(localOffset + 8, true);
    const localNameLen = view.getUint16(localOffset + 26, true), localExtraLen = view.getUint16(localOffset + 28, true);
    const localName = utf8Decode(archive.subarray(localOffset + 30, localOffset + 30 + localNameLen));
    const dataStart = localOffset + 30 + localNameLen + localExtraLen, dataEnd = dataStart + size;
    if (localFlags !== flags || localMethod !== method || localName !== name || dataEnd > centralOffset) throw new Error('Local and central archive entries do not match.');
    const data = archive.slice(dataStart, dataEnd);
    if (crc32(data) !== checksum) throw new Error('Archive entry checksum failed.');
    entries.push({ path: name, data });
    cursor = nextCursor;
  }
  if (cursor !== eocd) throw new Error('Archive directory contains trailing data.');
  return entries;
}

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function utf8Encode(value: string): Uint8Array {
  const encoded = unescape(encodeURIComponent(value));
  const bytes = new Uint8Array(encoded.length);
  for (let index = 0; index < encoded.length; index += 1) bytes[index] = encoded.charCodeAt(index);
  return bytes;
}
function utf8Decode(value: Uint8Array): string {
  let binary = '';
  for (const byte of value) binary += `%${byte.toString(16).padStart(2, '0')}`;
  try { return decodeURIComponent(binary); } catch { throw new Error('Archive path is not valid UTF-8.'); }
}
function concat(parts: readonly Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}
