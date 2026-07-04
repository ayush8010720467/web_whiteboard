import { createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { expandToGroup, groupElements, ungroupElements } from './groups';
import { Scene } from './Scene';

function sceneWith(n: number) {
  const scene = new Scene();
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const el = createRectangle({ x: i, y: 0, width: 10, height: 10, index: scene.nextIndex() });
    scene.add(el);
    ids.push(el.id);
  }
  return { scene, ids };
}

describe('grouping', () => {
  it('groupElements assigns a shared outermost group id', () => {
    const { scene, ids } = sceneWith(3);
    const groupId = groupElements(scene, ids);
    for (const id of ids) {
      expect(scene.get(id)?.groupIds).toContain(groupId);
    }
  });

  it('expandToGroup returns all members when clicking one', () => {
    const { scene, ids } = sceneWith(3);
    const grouped = ids.slice(0, 2);
    groupElements(scene, grouped);
    const first = grouped[0];
    if (!first) throw new Error('missing');
    const expanded = expandToGroup(scene, first);
    expect(new Set(expanded)).toEqual(new Set(grouped));
    // Ungrouped element expands to itself only.
    const loner = ids[2];
    if (!loner) throw new Error('missing');
    expect(expandToGroup(scene, loner)).toEqual([loner]);
  });

  it('nested groups: expandToGroup uses the outermost group', () => {
    const { scene, ids } = sceneWith(4);
    const inner = ids.slice(0, 2);
    groupElements(scene, inner);
    groupElements(scene, ids.slice(0, 3)); // outer group wraps inner + third
    const first = ids[0];
    if (!first) throw new Error('missing');
    expect(new Set(expandToGroup(scene, first))).toEqual(new Set(ids.slice(0, 3)));
  });

  it('ungroupElements removes only the outermost group', () => {
    const { scene, ids } = sceneWith(3);
    const inner = ids.slice(0, 2);
    const innerId = groupElements(scene, inner);
    const outerId = groupElements(scene, ids);
    ungroupElements(scene, ids);
    for (const id of ids) {
      expect(scene.get(id)?.groupIds).not.toContain(outerId);
    }
    // Inner group survives.
    for (const id of inner) {
      expect(scene.get(id)?.groupIds).toContain(innerId);
    }
  });
});
