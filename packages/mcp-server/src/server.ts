#!/usr/bin/env tsx
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createDiagramFromMermaid, getBoard } from './tools';

const config = { syncUrl: process.env.WHITEBOARD_SYNC_URL ?? 'ws://localhost:8081' };

const server = new McpServer({ name: 'whiteboard', version: '0.1.0' });

server.tool(
  'create_diagram_from_mermaid',
  'Render a mermaid flowchart (graph TD / flowchart LR, [rect] (ellipse) {diamond} nodes, --> edges with |labels|) onto a live whiteboard room. Collaborators see it appear in realtime. Returns the element count and board URL fragment.',
  {
    room: z.string().describe('Board room id (the part after #room= in a share link)'),
    mermaid: z.string().describe('Mermaid flowchart source'),
    x: z.number().optional().describe('Origin x (defaults to below existing content)'),
    y: z.number().optional().describe('Origin y'),
  },
  async (args) => {
    const result = await createDiagramFromMermaid(config, args);
    return {
      content: [
        {
          type: 'text',
          text: `Created ${result.created} elements in room "${result.room}". Open the board at ${result.boardUrl}`,
        },
      ],
    };
  },
);

server.tool(
  'get_board',
  'Read the current elements of a whiteboard room as JSON (shapes, text, arrows with bindings).',
  {
    room: z.string().describe('Board room id'),
  },
  async (args) => {
    const result = await getBoard(config, args);
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
