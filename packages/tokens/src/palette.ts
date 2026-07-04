/**
 * Canvas drawing palette — "Playful pastel" default set.
 *
 * These are TS constants (not CSS variables) because the engine paints raw hex
 * into 2D contexts and must stay headless/testable. Elements keep their true
 * colors in dark mode; the dark canvas look is a renderer-level filter, never
 * a repaint of element colors.
 */
export const STROKE_COLORS = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00'] as const;

export const BACKGROUND_COLORS = [
  'transparent',
  '#ffc9c9',
  '#b2f2bb',
  '#a5d8ff',
  '#ffec99',
] as const;

export const CANVAS_BACKGROUND = {
  light: '#ffffff',
  dark: '#121212',
} as const;

export const DEFAULT_STROKE_COLOR: string = STROKE_COLORS[0];
export const DEFAULT_BACKGROUND_COLOR: string = BACKGROUND_COLORS[0];

export const FONT_FAMILIES = {
  hand: "'Excalifont', 'Segoe Print', 'Comic Sans MS', cursive",
  normal: "'Nunito', system-ui, sans-serif",
  code: "'JetBrains Mono', ui-monospace, monospace",
} as const;

export type CanvasFontFamily = keyof typeof FONT_FAMILIES;
