import { describe, expect, it } from 'vitest';
import { hexToRgb, hexToRgbObj, hexToRgbPacked, hsvToRgb } from './utils';

// hexToRgb sits in the per-pixel render loop, so it is a natural target for
// caching and fast paths. These lock in its exact current behaviour first —
// including the quirks — so an optimisation cannot quietly change output.
describe('hexToRgb', () => {
  it('parses six-digit hex, with or without a leading hash', () => {
    expect(hexToRgb('#ff0000')).toEqual([255, 0, 0]);
    expect(hexToRgb('ff0000')).toEqual([255, 0, 0]);
    expect(hexToRgb('#20FF00')).toEqual([32, 255, 0]);
    expect(hexToRgb('#FfFfFf')).toEqual([255, 255, 255]);
    expect(hexToRgb('#000000')).toEqual([0, 0, 0]);
  });

  it('treats the short "off" forms as the unlit colour, not as black', () => {
    // #000 is three-digit hex, which the parser does not support; it is
    // short-circuited to the same unlit value as #111 rather than to black.
    expect(hexToRgb('#111')).toEqual([17, 17, 17]);
    expect(hexToRgb('#000')).toEqual([17, 17, 17]);
    expect(hexToRgb('#050505')).toEqual([5, 5, 5]);
  });

  it('falls back to the unlit colour for empty or unparseable input', () => {
    expect(hexToRgb('')).toEqual([17, 17, 17]);
    expect(hexToRgb(undefined as unknown as string)).toEqual([17, 17, 17]);
    expect(hexToRgb('#12345')).toEqual([17, 17, 17]);
    expect(hexToRgb('#gggggg')).toEqual([17, 17, 17]);
    expect(hexToRgb('rgb(1, 2, 3)')).toEqual([17, 17, 17]);
    expect(hexToRgb('#1234567')).toEqual([17, 17, 17]);
  });

  it('returns a fresh array per call so callers cannot corrupt each other', () => {
    const first = hexToRgb('#ff0000');
    const second = hexToRgb('#ff0000');
    expect(first).not.toBe(second);
    first[0] = 1;
    expect(hexToRgb('#ff0000')).toEqual([255, 0, 0]);
  });

  it('is stable across repeated calls for every input shape', () => {
    for (const hex of ['#ff0000', '#111', '#000', '#000000', '#050505', 'bad', '']) {
      expect(hexToRgb(hex)).toEqual(hexToRgb(hex));
    }
  });
});

describe('hexToRgbPacked', () => {
  const packedOf = (hex: string) => {
    const [r, g, b] = hexToRgb(hex);
    return (r << 16) | (g << 8) | b;
  };

  it('agrees with hexToRgb for every input shape', () => {
    for (const hex of [
      '#ff0000', 'ff0000', '#20FF00', '#FfFfFf', '#000000',
      '#111', '#000', '#050505',
      '', '#12345', '#gggggg', 'rgb(1, 2, 3)', '#1234567',
    ]) {
      expect(hexToRgbPacked(hex)).toBe(packedOf(hex));
    }
    expect(hexToRgbPacked(undefined as unknown as string))
      .toBe(packedOf(undefined as unknown as string));
  });

  it('distinguishes #000000 from the short #000 form', () => {
    // #000000 is true black; #000 is short-circuited to the unlit colour.
    expect(hexToRgbPacked('#000000')).toBe(0x000000);
    expect(hexToRgbPacked('#000')).toBe(0x111111);
  });

  it('returns identical results on repeat calls once cached', () => {
    expect(hexToRgbPacked('#123456')).toBe(0x123456);
    expect(hexToRgbPacked('#123456')).toBe(0x123456);
  });

  it('stays correct after the cache is evicted', () => {
    // Overflow the cap with distinct colours, then re-check an early entry.
    for (let i = 0; i < 5000; i += 1) {
      hexToRgbPacked(`#${i.toString(16).padStart(6, '0')}`);
    }
    expect(hexToRgbPacked('#000010')).toBe(0x000010);
    expect(hexToRgbPacked('#abcdef')).toBe(0xabcdef);
    expect(hexToRgb('#abcdef')).toEqual([0xab, 0xcd, 0xef]);
  });
});

describe('hexToRgbObj', () => {
  it('parses six-digit hex', () => {
    expect(hexToRgbObj('#ff0000')).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgbObj('00ff00')).toEqual({ r: 0, g: 255, b: 0 });
  });

  it('falls back to black — deliberately unlike hexToRgb, which falls back to #111', () => {
    expect(hexToRgbObj('#111')).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToRgbObj('')).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToRgbObj('nope')).toEqual({ r: 0, g: 0, b: 0 });
  });
});

describe('hsvToRgb', () => {
  it('maps primary hues onto full-scale RGB', () => {
    expect(hsvToRgb(0, 1, 1)).toEqual([255, 0, 0]);
    expect(hsvToRgb(1 / 3, 1, 1)).toEqual([255 * 0 + 0, 255, 0]);
    expect(hsvToRgb(2 / 3, 1, 1)).toEqual([0, 0, 255]);
  });

  it('collapses to greyscale at zero saturation', () => {
    expect(hsvToRgb(0.5, 0, 1)).toEqual([255, 255, 255]);
    expect(hsvToRgb(0.5, 0, 0)).toEqual([0, 0, 0]);
  });
});
