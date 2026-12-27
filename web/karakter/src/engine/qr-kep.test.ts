import { describe, it, expect } from 'vitest';
import { svgMérettel } from './qr-kep';

/** The canvas functions need a browser; the SVG sizing is plain text. */
describe('svgMérettel', () => {
  it('a viewBox mérete kerül rá; viewBox nélkül változatlan', () => {
    expect(svgMérettel('<svg viewBox="0 0 41 41"><path/></svg>')).toBe('<svg width="41" height="41" viewBox="0 0 41 41"><path/></svg>');
    expect(svgMérettel('<svg><path/></svg>')).toBe('<svg><path/></svg>');
  });
});
