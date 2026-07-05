import { describe, expect, it } from 'vitest';
import { parseMermaidFlowchart } from './mermaid';

describe('parseMermaidFlowchart', () => {
  it('parses nodes with shapes and labels', () => {
    const graph = parseMermaidFlowchart(`
      graph TD
        A[Start]
        B(Process)
        C{Decision?}
    `);
    expect(graph.direction).toBe('TD');
    expect(graph.nodes.get('A')).toEqual({ id: 'A', label: 'Start', shape: 'rectangle' });
    expect(graph.nodes.get('B')).toEqual({ id: 'B', label: 'Process', shape: 'ellipse' });
    expect(graph.nodes.get('C')).toEqual({ id: 'C', label: 'Decision?', shape: 'diamond' });
  });

  it('parses edges with optional labels and inline node defs', () => {
    const graph = parseMermaidFlowchart(`
      flowchart LR
        A[Login] --> B{Valid?}
        B -->|yes| C[Dashboard]
        B -->|no| A
    `);
    expect(graph.direction).toBe('LR');
    expect(graph.nodes.size).toBe(3);
    expect(graph.edges).toEqual([
      { from: 'A', to: 'B', label: null },
      { from: 'B', to: 'C', label: 'yes' },
      { from: 'B', to: 'A', label: 'no' },
    ]);
  });

  it('bare identifiers become rectangle nodes with their id as label', () => {
    const graph = parseMermaidFlowchart('graph TD\n  X --> Y');
    expect(graph.nodes.get('X')?.label).toBe('X');
    expect(graph.nodes.get('Y')?.shape).toBe('rectangle');
  });

  it('chained edges split into pairs', () => {
    const graph = parseMermaidFlowchart('graph LR\n  A --> B --> C');
    expect(graph.edges).toEqual([
      { from: 'A', to: 'B', label: null },
      { from: 'B', to: 'C', label: null },
    ]);
  });

  it('throws a helpful error on unsupported input', () => {
    expect(() => parseMermaidFlowchart('sequenceDiagram\n  A->>B: hi')).toThrow(/flowchart/i);
  });
});
