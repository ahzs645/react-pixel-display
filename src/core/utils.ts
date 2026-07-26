import type { RGBColor } from './types';

const HEX_RGB_PATTERN = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i;

/** Packed value for the unlit colour, used for background and unparseable input. */
const PACKED_OFF = 0x111111;
const PACKED_BLACK = 0x000000;

/**
 * Colour strings repeat heavily — a frame is mostly background plus a handful
 * of distinct foreground colours — so parses are memoised. The cap keeps a
 * caller that generates colours procedurally from growing the map without
 * bound.
 */
const packedCache = new Map<string, number>();
const PACKED_CACHE_LIMIT = 4096;

function parseHexPacked(hex: string): number {
  if (hex === '#111' || hex === '#000') return PACKED_OFF;
  if (hex === '#050505') return 0x050505;

  const result = HEX_RGB_PATTERN.exec(hex);
  return result
    ? (parseInt(result[1], 16) << 16) | (parseInt(result[2], 16) << 8) | parseInt(result[3], 16)
    : PACKED_OFF;
}

/**
 * Hex colour as a packed 0xRRGGBB integer.
 *
 * The allocation-free counterpart to {@link hexToRgb}, for the per-pixel
 * render loops where a fresh array per pixel per frame dominates GC pressure.
 * Same colour semantics, including the unlit fallback.
 */
export function hexToRgbPacked(hex: string): number {
  // Background is the single most common value in a frame, so the unlit forms
  // return before even hashing the string for a cache lookup.
  if (!hex || hex === '#111' || hex === '#000') return PACKED_OFF;
  if (hex === '#000000') return PACKED_BLACK;

  const cached = packedCache.get(hex);
  if (cached !== undefined) return cached;

  const packed = parseHexPacked(hex);
  if (packedCache.size >= PACKED_CACHE_LIMIT) packedCache.clear();
  packedCache.set(hex, packed);
  return packed;
}

/**
 * Convert hex color string to RGB array.
 * Handles short-circuit cases for common dark/background colors.
 *
 * Returns a fresh array per call; callers may mutate it freely.
 */
export function hexToRgb(hex: string): RGBColor {
  const packed = hexToRgbPacked(hex);
  return [(packed >> 16) & 0xff, (packed >> 8) & 0xff, packed & 0xff];
}

/**
 * Convert hex color to RGB object (used by canvas font renderer).
 */
export function hexToRgbObj(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 0, g: 0, b: 0 };
}

/**
 * Convert HSV values to RGB color.
 * @param h - Hue (0-1)
 * @param s - Saturation (0-1)
 * @param v - Value/brightness (0-1)
 */
export function hsvToRgb(h: number, s: number, v: number): RGBColor {
  let r = 0, g = 0, b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  return [r * 255, g * 255, b * 255];
}
