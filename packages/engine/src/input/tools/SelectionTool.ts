import { type Element, normalizePoints } from '@whiteboard/schema';
import { getElementBounds, rectsIntersect } from '../../geometry/bounds';
import type { Point } from '../../geometry/math';
import { type Handle, resizeElement, rotateElement } from '../../geometry/transform';
import { bindArrowEnd, unbindArrowEnd } from '../../scene/binding';
import { getElementsInRect } from '../../scene/culling';
import { expandToGroup } from '../../scene/groups';
import { findBindableShape, hitTestScene } from '../../selection/hitTest';
import { hitTestHandles } from '../../selection/transformHandles';
import type { EnginePointerEvent, Tool, ToolContext } from './Tool';

type State =
  | { t: 'idle' }
  | { t: 'rubberband'; start: Point }
  | { t: 'translating'; last: Point; moved: boolean }
  | { t: 'resizing'; handle: Handle; elementId: string; original: Element }
  | { t: 'rotating'; elementId: string; grabStart: Point; startAngle: number }
  | { t: 'pointEditing'; elementId: string; pointIndex: number };

const BASE_TOLERANCE = 10;
const POINT_HANDLE_TOLERANCE = 10;
const BINDING_TOLERANCE = 12;

function isLinear(el: Element): el is Element & { type: 'line' | 'arrow' } {
  return el.type === 'line' || el.type === 'arrow';
}

export class SelectionTool implements Tool {
  readonly id = 'select';
  readonly cursor = 'default';
  private state: State = { t: 'idle' };

  onPointerDown(e: EnginePointerEvent, ctx: ToolContext): void {
    const zoom = ctx.viewport.zoom;
    const point = e.scenePoint;

    // Transform handles win over element hits (single selection only).
    if (ctx.selection.size === 1) {
      const selectedId = [...ctx.selection.selectedIds][0];
      const element = selectedId ? ctx.scene.get(selectedId) : undefined;
      if (element && !element.isDeleted && isLinear(element)) {
        // Linear elements edit by point handles, not bbox handles.
        const tolerance = POINT_HANDLE_TOLERANCE / zoom;
        for (let i = 0; i < element.points.length; i++) {
          const p = element.points[i];
          if (!p) continue;
          const abs: Point = [element.x + p[0], element.y + p[1]];
          if (Math.hypot(point[0] - abs[0], point[1] - abs[1]) <= tolerance) {
            ctx.history.startBatch();
            this.state = { t: 'pointEditing', elementId: element.id, pointIndex: i };
            return;
          }
        }
      } else if (element && !element.isDeleted) {
        const handleHit = hitTestHandles(element, point, zoom);
        if (handleHit?.type === 'rotation') {
          ctx.history.startBatch();
          this.state = {
            t: 'rotating',
            elementId: element.id,
            grabStart: point,
            startAngle: element.angle,
          };
          return;
        }
        if (handleHit?.type === 'resize') {
          ctx.history.startBatch();
          this.state = {
            t: 'resizing',
            handle: handleHit.handle,
            elementId: element.id,
            original: element,
          };
          return;
        }
      }
    }

    const hit = hitTestScene(ctx.scene, point, BASE_TOLERANCE / zoom);
    if (hit) {
      // Clicking a grouped element selects its whole (outermost) group.
      const groupIds = expandToGroup(ctx.scene, hit.id);
      if (e.shiftKey) {
        if (ctx.selection.has(hit.id)) {
          const remaining = [...ctx.selection.selectedIds].filter((id) => !groupIds.includes(id));
          ctx.selection.set(remaining);
        } else {
          ctx.selection.set([...ctx.selection.selectedIds, ...groupIds]);
        }
      } else if (!ctx.selection.has(hit.id)) {
        ctx.selection.set(groupIds);
      }
      if (ctx.selection.has(hit.id)) {
        ctx.history.startBatch();
        this.state = { t: 'translating', last: point, moved: false };
      } else {
        this.state = { t: 'idle' };
      }
      return;
    }

    if (!e.shiftKey) ctx.selection.clear();
    this.state = { t: 'rubberband', start: point };
  }

  onPointerMove(e: EnginePointerEvent, ctx: ToolContext): void {
    const point = e.scenePoint;
    switch (this.state.t) {
      case 'translating': {
        const dx = point[0] - this.state.last[0];
        const dy = point[1] - this.state.last[1];
        if (dx === 0 && dy === 0) return;
        for (const id of ctx.selection.selectedIds) {
          const el = ctx.scene.get(id);
          if (el && !el.locked) ctx.scene.mutate(id, { x: el.x + dx, y: el.y + dy });
        }
        this.state = { t: 'translating', last: point, moved: true };
        return;
      }
      case 'resizing': {
        const patch = resizeElement(this.state.original, this.state.handle, point, {
          lockAspect: e.shiftKey,
          aboutCenter: e.altKey,
        });
        ctx.scene.mutate(this.state.elementId, patch);
        return;
      }
      case 'rotating': {
        const el = ctx.scene.get(this.state.elementId);
        if (!el) return;
        const patch = rotateElement(
          el,
          this.state.grabStart,
          point,
          this.state.startAngle,
          e.shiftKey,
        );
        ctx.scene.mutate(this.state.elementId, patch);
        return;
      }
      case 'pointEditing': {
        const el = ctx.scene.get(this.state.elementId);
        if (!el || !isLinear(el)) return;
        const abs = el.points.map((p) => [el.x + p[0], el.y + p[1]] as [number, number]);
        abs[this.state.pointIndex] = point;
        const rel = abs.map((p) => [p[0] - el.x, p[1] - el.y] as [number, number]);
        const normalized = normalizePoints(el.x, el.y, rel);
        const xs = normalized.points.map((p) => p[0]);
        const ys = normalized.points.map((p) => p[1]);
        ctx.scene.mutate(el.id, {
          x: normalized.x,
          y: normalized.y,
          points: normalized.points,
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
        });
        return;
      }
      case 'rubberband': {
        ctx.setRubberBand(this.bandBounds(this.state.start, point));
        return;
      }
      case 'idle':
        return;
    }
  }

  onPointerUp(e: EnginePointerEvent, ctx: ToolContext): void {
    switch (this.state.t) {
      case 'pointEditing': {
        const { elementId, pointIndex } = this.state;
        const el = ctx.scene.get(elementId);
        if (el && isLinear(el)) {
          const isEndpoint = pointIndex === 0 || pointIndex === el.points.length - 1;
          if (isEndpoint) {
            const end = pointIndex === 0 ? 'start' : 'end';
            // Re-bind if released over a shape, otherwise detach.
            unbindArrowEnd(ctx.scene, elementId, end);
            const shape = findBindableShape(
              ctx.scene,
              e.scenePoint,
              BINDING_TOLERANCE / ctx.viewport.zoom,
            );
            if (shape) bindArrowEnd(ctx.scene, elementId, end, shape.id);
          }
        }
        ctx.history.commitBatch();
        break;
      }
      case 'translating':
      case 'resizing':
      case 'rotating':
        ctx.history.commitBatch();
        break;
      case 'rubberband': {
        const bounds = this.bandBounds(this.state.start, e.scenePoint);
        const hits = getElementsInRect(ctx.scene, bounds).filter(
          (el) =>
            !el.locked &&
            !(el.type === 'text' && el.containerId) &&
            rectsIntersect(getElementBounds(el), bounds),
        );
        const ids = hits.map((el) => el.id);
        if (e.shiftKey) {
          ctx.selection.set([...ctx.selection.selectedIds, ...ids]);
        } else {
          ctx.selection.set(ids);
        }
        ctx.setRubberBand(null);
        break;
      }
      case 'idle':
        break;
    }
    this.state = { t: 'idle' };
  }

  onCancel(ctx: ToolContext): void {
    if (
      this.state.t === 'translating' ||
      this.state.t === 'resizing' ||
      this.state.t === 'rotating' ||
      this.state.t === 'pointEditing'
    ) {
      ctx.history.cancelBatch();
    }
    if (this.state.t === 'rubberband') ctx.setRubberBand(null);
    if (this.state.t === 'idle') ctx.selection.clear();
    this.state = { t: 'idle' };
  }

  private bandBounds(a: Point, b: Point) {
    return {
      minX: Math.min(a[0], b[0]),
      minY: Math.min(a[1], b[1]),
      maxX: Math.max(a[0], b[0]),
      maxY: Math.max(a[1], b[1]),
    };
  }
}
