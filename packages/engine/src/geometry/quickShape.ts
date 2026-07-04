import { distanceToSegment } from './distance';
import type { Point } from './math';

export type ShapeFit =
  | { kind: 'line'; start: Point; end: Point }
  | { kind: 'rectangle' | 'ellipse'; x: number; y: number; width: number; height: number };

const MIN_POINTS = 8;
const LINE_DEVIATION_RATIO = 0.06;
const CLOSED_GAP_RATIO = 0.25;
const RECT_PERIMETER_RATIO = 0.92;

/**
 * QuickShape classifier: does a freehand stroke look like a line, rectangle
 * or ellipse? Returns the fitted shape, or null for genuine scribbles.
 * Heuristics tuned for hold-at-end snapping — favor null over wrong guesses.
 */
export function fitShapeToStroke(points: readonly Point[]): ShapeFit | null {
  if (points.length < MIN_POINTS) {
    return points.length >= 2 ? fitLine(points) : null;
  }

  const line = fitLine(points);
  if (line) return line;

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;

  const strokeLength = polylineLength(points);
  const closingGap = Math.hypot(last[0] - first[0], last[1] - first[1]);
  if (strokeLength === 0 || closingGap / strokeLength > CLOSED_GAP_RATIO) return null;

  // Closed-ish loop: fit its bbox and decide rectangle vs ellipse by how much
  // of the bbox perimeter the stroke traces (rect ≈ full perimeter, ellipse ≈ 79%).
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const width = maxX - minX;
  const height = maxY - minY;
  if (width < 8 || height < 8) return null;

  const bboxPerimeter = 2 * (width + height);
  const ratio = strokeLength / bboxPerimeter;
  if (ratio < 0.6 || ratio > 1.25) return null;

  const kind = ratio >= RECT_PERIMETER_RATIO ? 'rectangle' : 'ellipse';
  return { kind, x: minX, y: minY, width, height };
}

function fitLine(points: readonly Point[]): ShapeFit | null {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  const length = Math.hypot(last[0] - first[0], last[1] - first[1]);
  if (length < 8) return null;
  let maxDeviation = 0;
  for (const p of points) {
    maxDeviation = Math.max(maxDeviation, distanceToSegment(p, first, last));
  }
  if (maxDeviation / length > LINE_DEVIATION_RATIO) return null;
  return { kind: 'line', start: [first[0], first[1]], end: [last[0], last[1]] };
}

function polylineLength(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
}
