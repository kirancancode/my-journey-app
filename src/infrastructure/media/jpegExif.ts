export interface ImageCaptureMetadata {
  capturedAt?: string;
  latitude?: number;
  longitude?: number;
}

export const MAX_JPEG_METADATA_SCAN_BYTES = 512 * 1024;

/** Reads only the JPEG header/metadata prefix, never pixel data. */
export function readJpegCaptureMetadata(bytes: Uint8Array): ImageCaptureMetadata | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return undefined;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9) return undefined;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return undefined;
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    if (length < 2 || offset + length > bytes.length) return undefined;
    if (marker === 0xe1 && length >= 8 && ascii(bytes, offset + 2, 'Exif\0\0')) {
      return parseTiff(bytes, offset + 8, offset + length);
    }
    offset += length;
  }
  return undefined;
}

export function readJpegCaptureMetadataFromPrefix(bytes: Uint8Array): ImageCaptureMetadata | undefined {
  return readJpegCaptureMetadata(bytes.subarray(0, Math.min(bytes.length, MAX_JPEG_METADATA_SCAN_BYTES)));
}

function parseTiff(bytes: Uint8Array, start: number, limit: number): ImageCaptureMetadata | undefined {
  const little = bytes[start] === 0x49 && bytes[start + 1] === 0x49;
  if (!little && !(bytes[start] === 0x4d && bytes[start + 1] === 0x4d)) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at: number) => at + 2 <= limit ? view.getUint16(at, little) : undefined;
  const u32 = (at: number) => at + 4 <= limit ? view.getUint32(at, little) : undefined;
  const tiffMagic = u16(start + 2);
  const firstIfd = u32(start + 4);
  if (tiffMagic !== 42 || firstIfd === undefined) return undefined;
  const ifd0 = start + firstIfd;
  const count0 = u16(ifd0);
  if (count0 === undefined || ifd0 + 2 + count0 * 12 > limit) return undefined;
  let dateOriginal: string | undefined;
  let exifOffset: number | undefined;
  let gpsOffset: number | undefined;
  for (let i = 0; i < count0; i++) {
    const entry = ifd0 + 2 + i * 12;
    const tag = u16(entry);
    if (tag === 0x0132) dateOriginal = readAsciiTag(bytes, view, entry, start, limit, little);
    if (tag === 0x8769) exifOffset = u32(entry + 8);
    if (tag === 0x8825) gpsOffset = u32(entry + 8);
  }
  if (exifOffset !== undefined) {
    const ifd = start + exifOffset;
    const count = u16(ifd);
    if (count !== undefined && ifd + 2 + count * 12 <= limit) {
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (u16(entry) === 0x9003) dateOriginal = readAsciiTag(bytes, view, entry, start, limit, little) ?? dateOriginal;
      }
    }
  }
  const captureTime = parseExifDate(dateOriginal);
  const gps = gpsOffset === undefined ? undefined : readGps(bytes, view, start + gpsOffset, start, limit, little, u16, u32);
  return captureTime || gps ? { ...(captureTime ? { capturedAt: captureTime } : {}), ...(gps ?? {}) } : undefined;
}

function readAsciiTag(bytes: Uint8Array, view: DataView, entry: number, tiffStart: number, limit: number, little: boolean): string | undefined {
  const type = view.getUint16(entry + 2, little);
  const count = view.getUint32(entry + 4, little);
  if (type !== 2 || count < 1 || count > 128) return undefined;
  const dataAt = count <= 4 ? entry + 8 : tiffStart + view.getUint32(entry + 8, little);
  if (dataAt + count > limit) return undefined;
  let value = '';
  for (let i = 0; i < count && bytes[dataAt + i] !== 0; i++) value += String.fromCharCode(bytes[dataAt + i]);
  return value;
}

function readGps(bytes: Uint8Array, view: DataView, ifd: number, tiffStart: number, limit: number, little: boolean, u16: (at: number) => number | undefined, u32: (at: number) => number | undefined): Pick<ImageCaptureMetadata, 'latitude' | 'longitude'> | undefined {
  const count = u16(ifd);
  if (count === undefined || ifd + 2 + count * 12 > limit) return undefined;
  let latRef: string | undefined;
  let lonRef: string | undefined;
  let lat: number[] | undefined;
  let lon: number[] | undefined;
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    const tag = u16(entry);
    if (tag === 1) latRef = readAsciiTag(bytes, view, entry, tiffStart, limit, little);
    if (tag === 3) lonRef = readAsciiTag(bytes, view, entry, tiffStart, limit, little);
    if (tag === 2) lat = readRationals(view, entry, tiffStart, limit, little, u32);
    if (tag === 4) lon = readRationals(view, entry, tiffStart, limit, little, u32);
  }
  if (!lat || !lon || (latRef !== 'N' && latRef !== 'S') || (lonRef !== 'E' && lonRef !== 'W')) return undefined;
  const decimal = (parts: number[]) => parts[0] + parts[1] / 60 + parts[2] / 3600;
  const latitude = decimal(lat) * (latRef === 'S' ? -1 : 1);
  const longitude = decimal(lon) * (lonRef === 'W' ? -1 : 1);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return { latitude, longitude };
}

function readRationals(view: DataView, entry: number, tiffStart: number, limit: number, little: boolean, u32: (at: number) => number | undefined): number[] | undefined {
  if (view.getUint16(entry + 2, little) !== 5 || view.getUint32(entry + 4, little) !== 3) return undefined;
  const offset = u32(entry + 8);
  if (offset === undefined || tiffStart + offset + 24 > limit) return undefined;
  const values: number[] = [];
  for (let i = 0; i < 3; i++) {
    const numerator = u32(tiffStart + offset + i * 8);
    const denominator = u32(tiffStart + offset + i * 8 + 4);
    if (numerator === undefined || denominator === undefined || denominator === 0) return undefined;
    values.push(numerator / denominator);
  }
  return values;
}

function parseExifDate(value?: string): string | undefined {
  if (!value || !/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(value)) return undefined;
  return value.replace(/^([0-9]{4}):([0-9]{2}):([0-9]{2}) /, '$1-$2-$3T');
}

function ascii(bytes: Uint8Array, at: number, text: string): boolean {
  for (let i = 0; i < text.length; i++) if (bytes[at + i] !== text.charCodeAt(i)) return false;
  return true;
}
