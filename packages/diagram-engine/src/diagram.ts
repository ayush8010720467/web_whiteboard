import {
  bindArrowEnd,
  createTextMeasurer,
  type LineMeasurer,
  layoutContainerText,
  Scene,
} from '@whiteboard/engine';
import {
  createArrow,
  createDiamond,
  createEllipse,
  createRectangle,
  createText,
  type Element,
} from '@whiteboard/schema';
import { type FlowGraph, parseMermaidFlowchart } from './mermaid';

export interface DiagramOptions {
  x?: number;
  y?: number;
}

const NODE_MIN_WIDTH = 140;
const NODE_HEIGHT = 64;
const RANK_GAP = 110;
const SIBLING_GAP = 60;
/** Headless width estimate: no canvas in Node/MCP contexts. */
const CHAR_WIDTH = 9;

const headlessMeasurer: LineMeasurer = { measure: (line) => line.length * CHAR_WIDTH };

/**
 * Mermaid flowchart → whiteboard elements with layered auto-layout.
 * Everything runs through a temporary Scene so container text and arrow
 * bindings use the exact same invariants as interactive drawing.
 */
export function mermaidToElements(source: string, options: DiagramOptions = {}): Element[] {
  const graph = parseMermaidFlowchart(source);
  const ranks = assignRanks(graph);
  const originX = options.x ?? 0;
  const originY = options.y ?? 0;

  const scene = new Scene();
  const measurer = createTextMeasurer(() => headlessMeasurer);

  // Rank layout: TD stacks ranks vertically, LR stacks horizontally.
  const byRank = new Map<number, string[]>();
  for (const [id, rank] of ranks) {
    const bucket = byRank.get(rank) ?? [];
    bucket.push(id);
    byRank.set(rank, bucket);
  }

  const shapeIds = new Map<string, string>();
  for (const [rank, ids] of [...byRank.entries()].sort((a, b) => a[0] - b[0])) {
    const widths = ids.map((id) => {
      const node = graph.nodes.get(id);
      const labelWidth = (node?.label.length ?? 2) * CHAR_WIDTH + 48;
      return Math.max(NODE_MIN_WIDTH, labelWidth);
    });
    const totalMain = widths.reduce((sum, w) => sum + w, 0) + SIBLING_GAP * (ids.length - 1);
    let cursor = -totalMain / 2;

    ids.forEach((id, i) => {
      const node = graph.nodes.get(id);
      if (!node) return;
      const width = widths[i] ?? NODE_MIN_WIDTH;
      // Diamonds need extra room for the same inner label area.
      const w = node.shape === 'diamond' ? width * 1.35 : width;
      const h = node.shape === 'diamond' ? NODE_HEIGHT * 1.5 : NODE_HEIGHT;
      const main = cursor + w / 2;
      cursor += width + SIBLING_GAP;
      const cross = rank * (NODE_HEIGHT + RANK_GAP);

      const x = originX + (graph.direction === 'TD' ? 400 + main - w / 2 : cross);
      const y = originY + (graph.direction === 'TD' ? cross : 300 + main - h / 2);

      const factory =
        node.shape === 'ellipse'
          ? createEllipse
          : node.shape === 'diamond'
            ? createDiamond
            : createRectangle;
      const shape = factory({
        x,
        y,
        width: w,
        height: h,
        index: scene.nextIndex(),
        styles: { backgroundColor: '#e7f5ff', fillStyle: 'solid' },
      });
      scene.add(shape);
      shapeIds.set(id, shape.id);

      const text = createText({
        x,
        y,
        text: node.label,
        containerId: shape.id,
        index: scene.nextIndex(),
      });
      scene.add(text);
      scene.mutate(shape.id, { boundElements: [{ id: text.id, type: 'text' }] });
      layoutContainerText(scene, shape.id, measurer);
    });
  }

  // Arrows: rough endpoints at shape centers, then bind (binding derives the
  // real outline endpoints exactly like interactive drawing).
  for (const edge of graph.edges) {
    const fromId = shapeIds.get(edge.from);
    const toId = shapeIds.get(edge.to);
    if (!fromId || !toId) continue;
    const from = scene.get(fromId);
    const to = scene.get(toId);
    if (!from || !to) continue;
    const start: [number, number] = [from.x + from.width / 2, from.y + from.height / 2];
    const end: [number, number] = [to.x + to.width / 2, to.y + to.height / 2];
    const arrow = createArrow({
      x: start[0],
      y: start[1],
      points: [
        [0, 0],
        [end[0] - start[0], end[1] - start[1]],
      ],
      index: scene.nextIndex(),
    });
    scene.add(arrow);
    bindArrowEnd(scene, arrow.id, 'start', fromId);
    bindArrowEnd(scene, arrow.id, 'end', toId);

    if (edge.label) {
      const mid: [number, number] = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
      const label = createText({
        x: mid[0] - (edge.label.length * CHAR_WIDTH) / 2,
        y: mid[1] - 12,
        text: edge.label,
        fontSize: 14,
        index: scene.nextIndex(),
      });
      scene.add({
        ...label,
        width: edge.label.length * CHAR_WIDTH,
        height: 20,
      });
    }
  }

  return [...scene.getVisibleElements()];
}

/** Longest-path layering from the roots (classic Sugiyama step 1). */
function assignRanks(graph: FlowGraph): Map<string, number> {
  const ranks = new Map<string, number>();
  const incoming = new Map<string, number>();
  for (const id of graph.nodes.keys()) incoming.set(id, 0);
  for (const edge of graph.edges) {
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
  }
  const roots = [...graph.nodes.keys()].filter((id) => (incoming.get(id) ?? 0) === 0);
  const queue = (roots.length > 0 ? roots : [...graph.nodes.keys()].slice(0, 1)).map(
    (id) => [id, 0] as [string, number],
  );
  const visits = new Map<string, number>();
  while (queue.length > 0) {
    const entry = queue.shift();
    if (!entry) break;
    const [id, rank] = entry;
    const seen = visits.get(id) ?? 0;
    if (seen > graph.nodes.size) continue; // cycle guard
    visits.set(id, seen + 1);
    if ((ranks.get(id) ?? -1) >= rank && ranks.has(id)) continue;
    ranks.set(id, Math.max(ranks.get(id) ?? 0, rank));
    for (const edge of graph.edges) {
      if (edge.from === id) queue.push([edge.to, rank + 1]);
    }
  }
  for (const id of graph.nodes.keys()) {
    if (!ranks.has(id)) ranks.set(id, 0);
  }
  return ranks;
}
