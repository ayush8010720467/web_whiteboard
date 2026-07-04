import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { RoughCache } from './roughCache';

describe('RoughCache', () => {
  it('returns the same drawables for an unchanged element (cache hit)', () => {
    const cache = new RoughCache();
    const el = createRectangle({ x: 10, y: 20, width: 100, height: 50 });
    const a = cache.get(el);
    const b = cache.get(el);
    expect(a).toBe(b);
  });

  it('move (x/y only) still reuses the cached drawables — local coords', () => {
    const cache = new RoughCache();
    const el = createRectangle({ x: 10, y: 20, width: 100, height: 50 });
    const before = cache.get(el);
    const moved = { ...el, x: 999, y: 999, version: el.version + 1 };
    expect(cache.get(moved)).toBe(before);
  });

  it('resize invalidates the cache', () => {
    const cache = new RoughCache();
    const el = createRectangle({ x: 0, y: 0, width: 100, height: 50 });
    const before = cache.get(el);
    const resized = { ...el, width: 200, version: el.version + 1 };
    expect(cache.get(resized)).not.toBe(before);
  });

  it('style change invalidates the cache', () => {
    const cache = new RoughCache();
    const el = createRectangle({ x: 0, y: 0, width: 100, height: 50 });
    const before = cache.get(el);
    const restyled = { ...el, strokeColor: '#ff0000', version: el.version + 1 };
    expect(cache.get(restyled)).not.toBe(before);
  });

  it('same seed produces identical ops across separate caches (determinism)', () => {
    const el = createRectangle({ x: 0, y: 0, width: 100, height: 50 });
    const a = new RoughCache().get(el);
    const b = new RoughCache().get(el);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('evicts entries for elements no longer alive', () => {
    const cache = new RoughCache();
    const el = createRectangle({ x: 0, y: 0, width: 10, height: 10 });
    cache.get(el);
    cache.retainOnly(new Set());
    expect(cache.size).toBe(0);
  });
});
