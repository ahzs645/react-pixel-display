import { describe, expect, it } from 'vitest';
import type { LEDRenderer, RGBColor } from '../types';
import { TextEffects } from './text-effects';
import { ColorEffects } from './color-effects';

/**
 * Minimal renderer capturing what the effect loops write. Only the members the
 * effects touch are real; the rest satisfy the interface.
 */
function stubRenderer(width: number, height: number) {
  const buffer: RGBColor[] = Array.from({ length: width * height }, () => [0, 0, 0]);
  const renderer = {
    width,
    height,
    extendedWidth: width,
    isRunning: false,
    buffer,
    setPixel(x: number, y: number, color: RGBColor) {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      buffer[y * width + x] = color;
    },
    clear() {},
    flush() {},
    setData() {},
    setEffect() {},
    start() {},
    stop() {},
    renderStatic() {},
    setDimensions() {},
    setContainer() {},
    destroy() {},
  } as unknown as LEDRenderer;
  return { renderer, buffer };
}

describe('TextEffects fixed render', () => {
  it('maps each source pixel through to the renderer buffer', () => {
    const { renderer, buffer } = stubRenderer(3, 2);
    const effects = new TextEffects(renderer);
    const pixels = [
      '#ff0000', '#000000', '#20FF00',
      '#111', '#050505', '#ffffff',
    ];

    effects.render('fixed', { tick: 0 }, pixels, pixels, 3);

    expect(buffer).toEqual([
      [255, 0, 0], [0, 0, 0], [32, 255, 0],
      [17, 17, 17], [5, 5, 5], [255, 255, 255],
    ]);
  });

  it('treats missing pixels as unlit', () => {
    const { renderer, buffer } = stubRenderer(2, 1);
    const effects = new TextEffects(renderer);

    effects.render('fixed', { tick: 0 }, [], [], 2);

    expect(buffer).toEqual([[17, 17, 17], [17, 17, 17]]);
  });

  it('blanks lit pixels while blink is in its hidden phase', () => {
    const { renderer, buffer } = stubRenderer(2, 1);
    const effects = new TextEffects(renderer);
    const pixels = ['#ff0000', '#050505'];

    effects.render('blink', { tick: 0, visible: false }, pixels, pixels, 2);

    // The lit pixel is forced unlit; the already-dark one is left alone
    // because it never passes the isLit threshold.
    expect(buffer).toEqual([[17, 17, 17], [5, 5, 5]]);
  });

  it('leaves lit pixels intact while blink is in its visible phase', () => {
    const { renderer, buffer } = stubRenderer(2, 1);
    const effects = new TextEffects(renderer);
    const pixels = ['#ff0000', '#050505'];

    effects.render('blink', { tick: 0, visible: true }, pixels, pixels, 2);

    expect(buffer).toEqual([[255, 0, 0], [5, 5, 5]]);
  });

  it('shifts the source window for horizontal scroll', () => {
    const { renderer, buffer } = stubRenderer(3, 1);
    const effects = new TextEffects(renderer);
    const pixels = ['#ff0000', '#00ff00', '#0000ff'];

    effects.render('scroll_ltr', { tick: 0, offset: 1 }, pixels, pixels, 3);

    // offset 1 pulls each column from one position earlier, wrapping around.
    expect(buffer).toEqual([[0, 0, 255], [255, 0, 0], [0, 255, 0]]);
  });
});

describe('ColorEffects render', () => {
  it('passes unlit pixels through untouched', () => {
    const { renderer, buffer } = stubRenderer(2, 1);
    const effects = new ColorEffects(renderer);

    effects.render('color_cycle', { tick: 0, hue: 0 }, ['#111', '#050505']);

    expect(buffer).toEqual([[17, 17, 17], [5, 5, 5]]);
  });

  it('recolours lit pixels to the neon base colour scaled by intensity', () => {
    const { renderer, buffer } = stubRenderer(1, 1);
    const effects = new ColorEffects(renderer);

    effects.render('neon', { tick: 0, baseColor: '#ff0000', glowIntensity: 0.5 }, ['#00ff00']);

    expect(buffer).toEqual([[127.5, 0, 0]]);
  });

  it('drives lit pixels from the hue for color_cycle', () => {
    const { renderer, buffer } = stubRenderer(1, 1);
    const effects = new ColorEffects(renderer);

    // Pure white in, hue 0 (red) out, at the source pixel's full brightness.
    effects.render('color_cycle', { tick: 0, hue: 0 }, ['#ffffff']);

    expect(buffer).toEqual([[255, 0, 0]]);
  });
});
