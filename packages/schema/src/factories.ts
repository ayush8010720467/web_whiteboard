import type { ElementBase } from './base';
import { DEFAULT_ELEMENT_STYLES } from './defaults';
import type { DiamondElement, EllipseElement, RectangleElement } from './elements/shape';
import { newElementId, newNonce, newSeed } from './ids';
import { firstIndex } from './zindex';

export interface CreateElementOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  index?: string;
  styles?: Partial<typeof DEFAULT_ELEMENT_STYLES>;
}

/** Base props shared by every freshly created element. */
function baseProps(opts: CreateElementOptions): Omit<ElementBase, 'id'> & { id: string } {
  return {
    id: newElementId(),
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
    angle: 0,
    ...DEFAULT_ELEMENT_STYLES,
    ...opts.styles,
    seed: newSeed(),
    version: 1,
    versionNonce: newNonce(),
    updated: Date.now(),
    isDeleted: false,
    groupIds: [],
    frameId: null,
    locked: false,
    link: null,
    boundElements: null,
    index: opts.index ?? firstIndex(),
  };
}

export function createRectangle(opts: CreateElementOptions): RectangleElement {
  return { ...baseProps(opts), type: 'rectangle', roundness: { type: 'adaptive' } };
}

export function createEllipse(opts: CreateElementOptions): EllipseElement {
  return { ...baseProps(opts), type: 'ellipse' };
}

export function createDiamond(opts: CreateElementOptions): DiamondElement {
  return { ...baseProps(opts), type: 'diamond' };
}
