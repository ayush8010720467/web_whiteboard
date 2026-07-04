import { describe, expect, it } from 'vitest';
import {
  createRectangle,
  ElementSchema,
  newElementId,
  newNonce,
  newSeed,
  RectangleElementSchema,
} from './index';

describe('RectangleElement schema', () => {
  it('parses a freshly created rectangle (round-trip)', () => {
    const rect = createRectangle({ x: 10, y: 20, width: 100, height: 50 });
    const parsed = RectangleElementSchema.parse(rect);
    expect(parsed).toEqual(rect);
  });

  it('survives JSON serialization round-trip', () => {
    const rect = createRectangle({ x: 0, y: 0, width: 1, height: 1 });
    const revived = RectangleElementSchema.parse(JSON.parse(JSON.stringify(rect)));
    expect(revived).toEqual(rect);
  });

  it('rejects an unknown element type via the discriminated union', () => {
    const rect = createRectangle({ x: 0, y: 0, width: 1, height: 1 });
    const bogus = { ...rect, type: 'hexagon' };
    expect(ElementSchema.safeParse(bogus).success).toBe(false);
  });

  it('rejects out-of-range opacity', () => {
    const rect = createRectangle({ x: 0, y: 0, width: 1, height: 1 });
    expect(RectangleElementSchema.safeParse({ ...rect, opacity: 101 }).success).toBe(false);
    expect(RectangleElementSchema.safeParse({ ...rect, opacity: -1 }).success).toBe(false);
  });

  it('applies default styles on creation', () => {
    const rect = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    expect(rect.type).toBe('rectangle');
    expect(rect.angle).toBe(0);
    expect(rect.opacity).toBe(100);
    expect(rect.isDeleted).toBe(false);
    expect(rect.version).toBe(1);
    expect(rect.groupIds).toEqual([]);
    expect(rect.frameId).toBeNull();
    expect(typeof rect.seed).toBe('number');
    expect(rect.index.length).toBeGreaterThan(0);
  });

  it('generates unique ids, nonces and seeds', () => {
    expect(newElementId()).not.toBe(newElementId());
    expect(new Set([newSeed(), newSeed(), newSeed()]).size).toBeGreaterThan(1);
    expect(typeof newNonce()).toBe('number');
  });
});
