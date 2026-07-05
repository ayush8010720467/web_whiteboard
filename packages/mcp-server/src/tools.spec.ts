import { startSyncServer } from '@whiteboard/sync/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectToBoard } from './board';
import { createDiagramFromMermaid, getBoard } from './tools';

const PORT = 8291;
const config = { syncUrl: `ws://localhost:${PORT}` };
let server: ReturnType<typeof startSyncServer>;

beforeAll(() => {
  server = startSyncServer(PORT);
});

afterAll(() => {
  server.wss.close();
  server.httpServer.close();
});

const MERMAID = `
graph TD
  A[User request] --> B{Authenticated?}
  B -->|yes| C[Serve dashboard]
  B -->|no| D(Redirect to login)
  D --> A
`;

describe('MCP tools against a live room', () => {
  it('create_diagram_from_mermaid populates the room; a collaborator sees it', async () => {
    const room = `mcp-${Date.now()}`;
    const result = await createDiagramFromMermaid(config, { room, mermaid: MERMAID });
    expect(result.created).toBeGreaterThanOrEqual(12); // 4 shapes + 4 labels + 4 arrows (+ edge labels)

    // A separate "human" client joins and finds the diagram, fully bound.
    const human = connectToBoard(config.syncUrl, room);
    await human.ready;
    const elements = human.scene.getVisibleElements();
    expect(elements.length).toBe(result.created);
    const arrows = elements.filter((el) => el.type === 'arrow');
    expect(arrows).toHaveLength(4);
    for (const arrow of arrows) {
      if (arrow.type !== 'arrow') continue;
      expect(arrow.startBinding).not.toBeNull();
      expect(arrow.endBinding).not.toBeNull();
    }
    await human.close();
  }, 20000);

  it('get_board reads elements back', async () => {
    const room = `mcp-read-${Date.now()}`;
    await createDiagramFromMermaid(config, { room, mermaid: 'graph LR\n  A --> B' });
    const board = await getBoard(config, { room });
    expect(board.count).toBeGreaterThanOrEqual(5);
  }, 20000);

  it('a second diagram lands below the first (auto-placement)', async () => {
    const room = `mcp-stack-${Date.now()}`;
    await createDiagramFromMermaid(config, { room, mermaid: 'graph TD\n  A --> B' });
    const first = await getBoard(config, { room });
    await createDiagramFromMermaid(config, { room, mermaid: 'graph TD\n  C --> D' });
    const second = await getBoard(config, { room });
    expect(second.count).toBeGreaterThan(first.count);

    const ys = (second.elements as { y: number; type: string }[])
      .filter((el) => el.type === 'rectangle')
      .map((el) => el.y);
    // Two vertically separated diagram groups.
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(200);
  }, 30000);
});
