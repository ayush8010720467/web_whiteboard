import { describe, expect, it } from 'vitest';
import {
  createDiamond,
  createEllipse,
  DiamondElementSchema,
  ElementSchema,
  EllipseElementSchema,
} from './index';

describe('ellipse and diamond elements', () => {
  it('ellipse round-trips through its schema and the union', () => {
    const el = createEllipse({ x: 1, y: 2, width: 30, height: 40 });
    expect(EllipseElementSchema.parse(el)).toEqual(el);
    expect(ElementSchema.parse(el)).toEqual(el);
    expect(el.type).toBe('ellipse');
  });

  it('diamond round-trips through its schema and the union', () => {
    const el = createDiamond({ x: 1, y: 2, width: 30, height: 40 });
    expect(DiamondElementSchema.parse(el)).toEqual(el);
    expect(ElementSchema.parse(el)).toEqual(el);
    expect(el.type).toBe('diamond');
  });

  it('shape factories share default styles and unique identity', () => {
    const a = createEllipse({ x: 0, y: 0, width: 10, height: 10 });
    const b = createDiamond({ x: 0, y: 0, width: 10, height: 10 });
    expect(a.id).not.toBe(b.id);
    expect(a.fillStyle).toBe('hachure');
    expect(b.strokeWidth).toBe(2);
  });
});
