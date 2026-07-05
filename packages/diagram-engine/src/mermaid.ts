export type NodeShape = 'rectangle' | 'ellipse' | 'diamond';

export interface FlowNode {
  id: string;
  label: string;
  shape: NodeShape;
}

export interface FlowEdge {
  from: string;
  to: string;
  label: string | null;
}

export interface FlowGraph {
  direction: 'TD' | 'LR';
  nodes: Map<string, FlowNode>;
  edges: FlowEdge[];
}

const HEADER = /^\s*(graph|flowchart)\s+(TD|TB|LR)\s*$/i;
/** `A[Label]`, `A(Label)`, `A{Label}` or bare `A` */
const NODE = /^([A-Za-z0-9_]+)(?:(\[|\(|\{)([^\])}]*)(\]|\)|\}))?$/;

/**
 * Focused mermaid flowchart subset (the 95% Claude actually emits):
 * `graph TD|LR`, node shapes [] () {}, edges `-->` with optional `|labels|`,
 * chained edges. Unsupported diagram types fail loudly.
 */
export function parseMermaidFlowchart(source: string): FlowGraph {
  const lines = source
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('%%'));

  const headerLine = lines[0];
  const header = headerLine ? HEADER.exec(headerLine) : null;
  if (!header) {
    throw new Error(
      'Only mermaid flowcharts are supported: start with "graph TD", "graph LR" or "flowchart …"',
    );
  }
  const direction = header[2]?.toUpperCase() === 'LR' ? 'LR' : 'TD';

  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];

  const registerNode = (token: string): string => {
    const match = NODE.exec(token.trim());
    if (!match) throw new Error(`Cannot parse node: "${token}"`);
    const [, id, open, label] = match;
    if (!id) throw new Error(`Cannot parse node: "${token}"`);
    const shape: NodeShape = open === '(' ? 'ellipse' : open === '{' ? 'diamond' : 'rectangle';
    const existing = nodes.get(id);
    if (!existing || open) {
      nodes.set(id, {
        id,
        label: label?.trim() || id,
        shape: existing && !open ? existing.shape : shape,
      });
    }
    return id;
  };

  for (const line of lines.slice(1)) {
    if (!line.includes('-->')) {
      registerNode(line);
      continue;
    }
    // Chained: A --> B -->|label| C
    const segments = line.split('-->');
    for (let i = 0; i < segments.length - 1; i++) {
      const fromToken = segments[i];
      let toToken = segments[i + 1];
      if (fromToken === undefined || toToken === undefined) continue;
      // Edge label: -->|yes| C
      let label: string | null = null;
      const labelMatch = /^\s*\|([^|]*)\|\s*(.*)$/.exec(toToken);
      if (labelMatch) {
        label = labelMatch[1]?.trim() ?? null;
        toToken = labelMatch[2] ?? '';
      }
      // The "from" side of segment i>0 may carry a leftover label already consumed.
      const from = registerNode(stripLabel(fromToken));
      const to = registerNode(stripLabel(toToken));
      edges.push({ from, to, label });
    }
  }

  return { direction, nodes, edges };
}

function stripLabel(token: string): string {
  const match = /^\s*\|[^|]*\|\s*(.*)$/.exec(token);
  return (match ? (match[1] ?? '') : token).trim();
}
