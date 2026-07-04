import { newElementId } from '@whiteboard/schema';
import type { Scene } from './Scene';

/**
 * Group membership lives on elements as `groupIds` (innermost-first).
 * The OUTERMOST group id is the last entry — selection expansion uses it.
 */

export function groupElements(scene: Scene, ids: readonly string[]): string {
  const groupId = newElementId();
  for (const id of ids) {
    const el = scene.get(id);
    if (!el) continue;
    scene.mutate(id, { groupIds: [...el.groupIds, groupId] });
  }
  return groupId;
}

/** Remove the outermost group from each element. */
export function ungroupElements(scene: Scene, ids: readonly string[]): void {
  for (const id of ids) {
    const el = scene.get(id);
    if (!el || el.groupIds.length === 0) continue;
    scene.mutate(id, { groupIds: el.groupIds.slice(0, -1) });
  }
}

/** All element ids sharing the clicked element's outermost group. */
export function expandToGroup(scene: Scene, id: string): string[] {
  const el = scene.get(id);
  if (!el) return [];
  const outermost = el.groupIds[el.groupIds.length - 1];
  if (!outermost) return [id];
  return scene
    .getVisibleElements()
    .filter((candidate) => candidate.groupIds.includes(outermost))
    .map((candidate) => candidate.id);
}
