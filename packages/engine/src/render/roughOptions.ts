import type { Element } from '@whiteboard/schema';
import type { Options } from 'roughjs/bin/core';

const SLOPPINESS_TO_ROUGHNESS = {
  architect: 0.5,
  artist: 1,
  cartoonist: 2.5,
  precise: 0,
} as const;

const FILL_STYLE_TO_ROUGH = {
  solid: 'solid',
  hachure: 'hachure',
  'cross-hatch': 'cross-hatch',
  zigzag: 'zigzag',
  dots: 'dots',
} as const;

/** Shared element → rough.js options mapping (canvas and SVG backends). */
export function roughOptions(element: Element): Options {
  const options: Options = {
    seed: element.seed,
    roughness: SLOPPINESS_TO_ROUGHNESS[element.sloppiness],
    stroke: element.strokeColor,
    strokeWidth: element.strokeWidth,
  };
  if (element.strokeStyle === 'dashed') options.strokeLineDash = [8, 8];
  if (element.strokeStyle === 'dotted') options.strokeLineDash = [1.5, 6];
  if (element.backgroundColor !== 'transparent' && element.fillStyle !== 'none') {
    options.fill = element.backgroundColor;
    options.fillStyle = FILL_STYLE_TO_ROUGH[element.fillStyle];
  }
  return options;
}
