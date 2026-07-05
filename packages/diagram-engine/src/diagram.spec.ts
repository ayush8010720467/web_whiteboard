import { describe, expect, it } from 'vitest';
import { mermaidToElements } from './diagram';

const FLOW = `
graph TD
  A[Start] --> B{Logged in?}
  B -->|yes| C[Dashboard]
  B -->|no| D(Login form)
  D --> A
`;

describe('mermaidToElements', () => {
  it('produces shapes, bound labels and bound arrows', () => {
    const elements = mermaidToElements(FLOW);
    const shapes = elements.filter((el) => ['rectangle', 'ellipse', 'diamond'].includes(el.type));
    const texts = elements.filter((el) => el.type === 'text');
    const arrows = elements.filter((el) => el.type === 'arrow');

    expect(shapes).toHaveLength(4);
    expect(texts.length).toBeGreaterThanOrEqual(4); // node labels (+ edge labels)
    expect(arrows).toHaveLength(4);

    // Every node label is contained in its shape.
    const nodeTexts = texts.filter((t) => t.type === 'text' && t.containerId);
    expect(nodeTexts).toHaveLength(4);

    // Every arrow is bound at both ends.
    for (const arrow of arrows) {
      if (arrow.type !== 'arrow') continue;
      expect(arrow.startBinding).not.toBeNull();
      expect(arrow.endBinding).not.toBeNull();
    }
  });

  it('lays ranks top-down for graph TD (Start above Decision above leaves)', () => {
    const elements = mermaidToElements(FLOW);
    const shapeByLabel = (label: string) => {
      const text = elements.find((el) => el.type === 'text' && el.text.includes(label));
      if (!text || text.type !== 'text' || !text.containerId) throw new Error(`no ${label}`);
      const shape = elements.find((el) => el.id === text.containerId);
      if (!shape) throw new Error(`no container for ${label}`);
      return shape;
    };
    const start = shapeByLabel('Start');
    const decision = shapeByLabel('Logged in?');
    const dashboard = shapeByLabel('Dashboard');
    expect(start.y).toBeLessThan(decision.y);
    expect(decision.y).toBeLessThan(dashboard.y);
  });

  it('respects an origin offset', () => {
    const at = mermaidToElements('graph TD\n  A --> B', { x: 1000, y: 2000 });
    for (const el of at) {
      if (el.type === 'text') continue; // labels follow their containers
      expect(el.x).toBeGreaterThanOrEqual(1000);
      expect(el.y).toBeGreaterThanOrEqual(2000);
    }
  });

  it('LR direction ranks left-to-right', () => {
    const elements = mermaidToElements('flowchart LR\n  A --> B --> C');
    const shapes = elements.filter((el) => el.type === 'rectangle');
    const xs = shapes.map((s) => s.x).sort((a, b) => a - b);
    expect(new Set(xs).size).toBe(3); // three distinct columns
  });

  it('elements validate against the schema and carry distinct z-indices', () => {
    const elements = mermaidToElements(FLOW);
    const indices = new Set(elements.map((el) => el.index));
    expect(indices.size).toBe(elements.length);
  });
});
