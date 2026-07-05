import { mermaidToElements } from '@whiteboard/diagram-engine';
import { exportBoundsOf } from '@whiteboard/engine';
import { connectToBoard } from './board';

export interface ToolConfig {
  syncUrl: string;
}

export interface DiagramResult {
  created: number;
  room: string;
  boardUrl: string;
}

/**
 * Render a mermaid flowchart into a live board room. Elements stream in
 * through the normal sync path — collaborators watch the diagram appear.
 */
export async function createDiagramFromMermaid(
  config: ToolConfig,
  args: { room: string; mermaid: string; x?: number; y?: number },
): Promise<DiagramResult> {
  const board = connectToBoard(config.syncUrl, args.room);
  try {
    await board.ready;

    // Place below existing content unless the caller pinned an origin.
    let originX = args.x;
    let originY = args.y;
    if (originX === undefined || originY === undefined) {
      const bounds = exportBoundsOf([...board.scene.getVisibleElements()]);
      originX = originX ?? 100;
      originY = originY ?? (bounds ? bounds.minY + bounds.height + 80 : 100);
    }

    const elements = mermaidToElements(args.mermaid, { x: originX, y: originY });
    for (const element of elements) {
      // Re-index on top of whatever the board already contains.
      board.scene.add({ ...element, index: board.scene.nextIndex() });
    }
    return {
      created: elements.length,
      room: args.room,
      boardUrl: `#room=${args.room}`,
    };
  } finally {
    await board.close();
  }
}

/** Read a board's current elements (agents can inspect diagrams). */
export async function getBoard(
  config: ToolConfig,
  args: { room: string },
): Promise<{ elements: unknown[]; count: number }> {
  const board = connectToBoard(config.syncUrl, args.room);
  try {
    await board.ready;
    const elements = [...board.scene.getVisibleElements()];
    return { elements, count: elements.length };
  } finally {
    await board.close();
  }
}
