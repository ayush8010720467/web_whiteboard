import type { ElementBase } from './base';
import { DEFAULT_ELEMENT_STYLES } from './defaults';
import type { FrameElement, ImageElement } from './elements/containers';
import { DEFAULT_STREAMLINE, type FreedrawElement } from './elements/freedraw';
import { type LinearElement, pointsExtent } from './elements/linear';
import type { PaintLayerElement } from './elements/paintlayer';
import type { DiamondElement, EllipseElement, RectangleElement } from './elements/shape';
import { DEFAULT_FONT_SIZE, DEFAULT_LINE_HEIGHT, type TextElement } from './elements/text';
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

export interface CreateLinearOptions {
  x: number;
  y: number;
  points: [number, number][];
  index?: string;
  styles?: Partial<typeof DEFAULT_ELEMENT_STYLES>;
}

function linearProps(opts: CreateLinearOptions) {
  const { width, height } = pointsExtent(opts.points);
  return {
    ...baseProps({ x: opts.x, y: opts.y, width, height, index: opts.index, styles: opts.styles }),
    points: opts.points,
    startBinding: null,
    endBinding: null,
  };
}

export function createLine(opts: CreateLinearOptions): LinearElement {
  return { ...linearProps(opts), type: 'line', startArrowhead: null, endArrowhead: null };
}

export interface CreateTextOptions {
  x: number;
  y: number;
  text: string;
  containerId?: string | null;
  fontSize?: number;
  fontFamily?: TextElement['fontFamily'];
  index?: string;
  styles?: Partial<typeof DEFAULT_ELEMENT_STYLES>;
}

export interface CreateFreedrawOptions {
  x: number;
  y: number;
  points: [number, number][];
  pressures?: number[];
  simulatePressure?: boolean;
  brush?: FreedrawElement['brush'];
  index?: string;
  styles?: Partial<typeof DEFAULT_ELEMENT_STYLES>;
}

export function createFreedraw(opts: CreateFreedrawOptions): FreedrawElement {
  const { width, height } = pointsExtent(opts.points);
  return {
    ...baseProps({ x: opts.x, y: opts.y, width, height, index: opts.index, styles: opts.styles }),
    type: 'freedraw',
    points: opts.points,
    pressures: opts.pressures ?? [],
    simulatePressure: opts.simulatePressure ?? true,
    streamline: DEFAULT_STREAMLINE,
    brush: opts.brush ?? 'ink',
  };
}

export interface CreateFrameOptions extends CreateElementOptions {
  name?: string;
}

export function createFrame(opts: CreateFrameOptions): FrameElement {
  return {
    ...baseProps({ ...opts, styles: { ...opts.styles, fillStyle: 'none' } }),
    type: 'frame',
    name: opts.name ?? 'Frame',
  };
}

export interface CreateImageOptions extends CreateElementOptions {
  fileId: string;
}

export function createImage(opts: CreateImageOptions): ImageElement {
  return {
    ...baseProps(opts),
    type: 'image',
    fileId: opts.fileId,
    status: 'saved',
  };
}

export interface CreatePaintLayerOptions extends CreateElementOptions {
  name?: string;
}

export function createPaintLayer(opts: CreatePaintLayerOptions): PaintLayerElement {
  return {
    ...baseProps({ ...opts, styles: { ...opts.styles, fillStyle: 'none' } }),
    type: 'paintlayer',
    name: opts.name ?? 'Layer',
    blendMode: 'normal',
    hidden: false,
    fileId: null,
  };
}

export function createText(opts: CreateTextOptions): TextElement {
  const contained = !!opts.containerId;
  return {
    ...baseProps({
      x: opts.x,
      y: opts.y,
      width: 0,
      height: 0,
      index: opts.index,
      styles: opts.styles,
    }),
    type: 'text',
    text: opts.text,
    originalText: opts.text,
    fontSize: opts.fontSize ?? DEFAULT_FONT_SIZE,
    fontFamily: opts.fontFamily ?? 'hand',
    textAlign: contained ? 'center' : 'left',
    verticalAlign: contained ? 'middle' : 'top',
    lineHeight: DEFAULT_LINE_HEIGHT,
    containerId: opts.containerId ?? null,
    autoResize: true,
  };
}

export function createArrow(opts: CreateLinearOptions): LinearElement {
  return { ...linearProps(opts), type: 'arrow', startArrowhead: null, endArrowhead: 'arrow' };
}

export function createEllipse(opts: CreateElementOptions): EllipseElement {
  return { ...baseProps(opts), type: 'ellipse' };
}

export function createDiamond(opts: CreateElementOptions): DiamondElement {
  return { ...baseProps(opts), type: 'diamond' };
}
