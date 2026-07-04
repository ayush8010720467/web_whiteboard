import type { Element } from '@whiteboard/schema';

export type Operation =
  | { kind: 'add'; element: Element }
  | { kind: 'remove'; element: Element }
  | { kind: 'update'; id: string; before: Partial<Element>; after: Partial<Element> };

export function invert(op: Operation): Operation {
  switch (op.kind) {
    case 'add':
      return { kind: 'remove', element: op.element };
    case 'remove':
      return { kind: 'add', element: op.element };
    case 'update':
      return { kind: 'update', id: op.id, before: op.after, after: op.before };
  }
}
