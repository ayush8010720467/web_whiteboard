import { describe, expect, it } from 'vitest';
import { createText, ElementSchema, TextElementSchema } from './index';

describe('text elements', () => {
  it('round-trips through schema and union', () => {
    const text = createText({ x: 10, y: 20, text: 'hello world' });
    expect(TextElementSchema.parse(text)).toEqual(text);
    expect(ElementSchema.parse(text)).toEqual(text);
  });

  it('defaults: hand font, size 20, standalone (no container)', () => {
    const text = createText({ x: 0, y: 0, text: 'hi' });
    expect(text.fontFamily).toBe('hand');
    expect(text.fontSize).toBe(20);
    expect(text.containerId).toBeNull();
    expect(text.originalText).toBe('hi');
    expect(text.autoResize).toBe(true);
    expect(text.lineHeight).toBeCloseTo(1.25);
  });

  it('container text carries containerId', () => {
    const text = createText({ x: 0, y: 0, text: 'inside', containerId: 'rect1' });
    expect(text.containerId).toBe('rect1');
    expect(text.textAlign).toBe('center');
    expect(text.verticalAlign).toBe('middle');
  });
});
