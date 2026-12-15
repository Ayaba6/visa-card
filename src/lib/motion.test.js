import { describe, expect, it } from 'vitest';
import { viewportProgress } from './motion';

describe('viewportProgress', () => {
  const vh = 800;
  it('vaut 0 quand l’élément est encore sous l’écran', () => {
    expect(viewportProgress({ top: 900, height: 200 }, vh)).toBe(0);
  });
  it('vaut 1 quand l’élément est sorti par le haut', () => {
    expect(viewportProgress({ top: -300, height: 200 }, vh)).toBe(1);
  });
  it('vaut 0,5 quand l’élément est centré dans son trajet', () => {
    expect(viewportProgress({ top: 300, height: 200 }, vh)).toBe(0.5);
  });
});
