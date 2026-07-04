import { indexBetween } from '@whiteboard/schema';
import type { Scene } from './Scene';

/**
 * Z-order operations over fractional indices. Each op mutates the scene
 * (recorded by history like any other mutation) and preserves the relative
 * order of multi-selections.
 */

export function bringToFront(scene: Scene, ids: readonly string[]): void {
  const moving = orderedSubset(scene, ids);
  let anchor = topIndexExcluding(scene, new Set(ids));
  for (const id of moving) {
    anchor = indexBetween(anchor, null);
    scene.mutate(id, { index: anchor });
  }
}

export function sendToBack(scene: Scene, ids: readonly string[]): void {
  const moving = orderedSubset(scene, ids).reverse();
  let anchor = bottomIndexExcluding(scene, new Set(ids));
  for (const id of moving) {
    anchor = indexBetween(null, anchor);
    scene.mutate(id, { index: anchor });
  }
}

export function bringForward(scene: Scene, ids: readonly string[]): void {
  const elements = scene.getVisibleElements();
  const moving = new Set(ids);
  // Walk from top: each moving element hops over the nearest non-moving
  // element directly above it.
  for (let i = elements.length - 2; i >= 0; i--) {
    const el = elements[i];
    if (!el || !moving.has(el.id)) continue;
    const above = elements[i + 1];
    if (!above || moving.has(above.id)) continue;
    const afterAbove = elements[i + 2];
    scene.mutate(el.id, { index: indexBetween(above.index, afterAbove ? afterAbove.index : null) });
  }
}

export function sendBackward(scene: Scene, ids: readonly string[]): void {
  const elements = scene.getVisibleElements();
  const moving = new Set(ids);
  for (let i = 1; i < elements.length; i++) {
    const el = elements[i];
    if (!el || !moving.has(el.id)) continue;
    const below = elements[i - 1];
    if (!below || moving.has(below.id)) continue;
    const beforeBelow = elements[i - 2];
    scene.mutate(el.id, {
      index: indexBetween(beforeBelow ? beforeBelow.index : null, below.index),
    });
  }
}

function orderedSubset(scene: Scene, ids: readonly string[]): string[] {
  const wanted = new Set(ids);
  return scene
    .getVisibleElements()
    .filter((el) => wanted.has(el.id))
    .map((el) => el.id);
}

function topIndexExcluding(scene: Scene, excluded: ReadonlySet<string>): string | null {
  const elements = scene.getVisibleElements();
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el && !excluded.has(el.id)) return el.index;
  }
  return null;
}

function bottomIndexExcluding(scene: Scene, excluded: ReadonlySet<string>): string | null {
  for (const el of scene.getVisibleElements()) {
    if (!excluded.has(el.id)) return el.index;
  }
  return null;
}
