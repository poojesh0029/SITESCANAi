import path from 'path';
import type { GeoBounds } from '../src/types/sitescan.ts';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per image
export const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export interface ParsedImage {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
  byteLength: number;
  buffer: Buffer;
}

export function resolveSafeChild(baseDir: string, relativePath: string): string {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, relativePath);
  if (!resolved.startsWith(normalizedBase + path.sep) && resolved !== normalizedBase) {
    throw new Error('Resolved path escapes permitted directory.');
  }
  return resolved;
}

function detectMimeByMagicBytes(buf: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function readPngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function readJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    // SOF0, SOF1, SOF2, SOF3
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) break;
    offset += 2 + segmentLength;
  }
  return null;
}

function readWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    const w = 1 + buf.readUIntLE(24, 3);
    const h = 1 + buf.readUIntLE(27, 3);
    return { width: w, height: h };
  }
  if (chunk === 'VP8 ') {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  return null;
}

export function validateDataUrlImage(dataUrl: string, label: string): ParsedImage {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw new Error(`${label} image must be a valid PNG, JPEG, or WebP data URL.`);
  }
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error(`${label} image payload is malformed.`);
  }
  const meta = dataUrl.slice(5, commaIdx);
  const declaredMime = meta.split(';')[0];
  if (!ALLOWED_MIME_TYPES.has(declaredMime)) {
    throw new Error(`${label} image format (${declaredMime}) is not supported. Use PNG, JPEG, or WebP.`);
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.byteLength === 0) {
    throw new Error(`${label} image file is empty.`);
  }
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error(
      `${label} image exceeds the 10 MB limit (${(buffer.byteLength / (1024 * 1024)).toFixed(1)} MB).`,
    );
  }
  const actualMime = detectMimeByMagicBytes(buffer);
  if (!actualMime) {
    throw new Error(`${label} image file signature does not match a valid PNG, JPEG, or WebP image.`);
  }
  let dims: { width: number; height: number } | null = null;
  if (actualMime === 'image/png') dims = readPngDimensions(buffer);
  if (actualMime === 'image/jpeg') dims = readJpegDimensions(buffer);
  if (actualMime === 'image/webp') dims = readWebpDimensions(buffer);
  if (!dims || dims.width < 64 || dims.height < 64 || dims.width > 12000 || dims.height > 12000) {
    throw new Error(`${label} image dimensions could not be verified (supported range: 64px to 12000px).`);
  }
  return {
    mimeType: actualMime,
    width: dims.width,
    height: dims.height,
    byteLength: buffer.byteLength,
    buffer,
  };
}

export function validateMatchingDimensions(pre: ParsedImage, post: ParsedImage): void {
  if (pre.width !== post.width || pre.height !== post.height) {
    throw new Error(
      `Pre-disaster (${pre.width}×${pre.height}px) and post-disaster (${post.width}×${post.height}px) image dimensions must match exactly.`,
    );
  }
}

export function validateOptionalBounds(bounds: unknown): GeoBounds | null {
  if (!bounds || typeof bounds !== 'object') return null;
  const b = bounds as Record<string, unknown>;
  const south = Number(b.south);
  const west = Number(b.west);
  const north = Number(b.north);
  const east = Number(b.east);
  if (![south, west, north, east].every((n) => Number.isFinite(n))) {
    throw new Error('Georeference bounds must contain valid finite numbers.');
  }
  if (south < -90 || north > 90 || south >= north) {
    throw new Error('Latitude bounds must satisfy -90 <= south < north <= 90.');
  }
  if (west < -180 || east > 180 || west >= east) {
    throw new Error('Longitude bounds must satisfy -180 <= west < east <= 180.');
  }
  return { south, west, north, east };
}
