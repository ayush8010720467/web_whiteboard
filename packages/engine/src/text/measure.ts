import type { FontFamily } from '@whiteboard/schema';
import { FONT_FAMILIES } from '@whiteboard/tokens';

/** Measures one line of text at a given font — injectable so tests stay headless. */
export interface LineMeasurer {
  measure(line: string): number;
}

export interface TextBlockOptions {
  fontSize: number;
  fontFamily: FontFamily;
  lineHeight: number;
  maxWidth?: number;
}

export interface TextBlockMetrics {
  lines: string[];
  /** Wrapped text joined with newlines. */
  text: string;
  width: number;
  height: number;
}

export interface TextMeasurer {
  measureBlock(text: string, options: TextBlockOptions): TextBlockMetrics;
}

/**
 * THE wrapping authority: greedy word wrap, breaking overlong words per
 * character. Canvas renderer and container layout both use this — never two
 * wrap implementations.
 */
export function wrapText(text: string, measurer: LineMeasurer, maxWidth?: number): string[] {
  const paragraphs = text.split('\n');
  if (maxWidth === undefined) return paragraphs;

  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph === '') {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of paragraph.split(' ')) {
      const candidate = current === '' ? word : `${current} ${word}`;
      if (measurer.measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current !== '') {
        lines.push(current);
        current = '';
      }
      // Word alone still too wide → break by characters.
      if (measurer.measure(word) > maxWidth) {
        let chunk = '';
        for (const char of word) {
          if (measurer.measure(chunk + char) > maxWidth && chunk !== '') {
            lines.push(chunk);
            chunk = char;
          } else {
            chunk += char;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
    lines.push(current);
  }
  return lines;
}

export function fontString(fontSize: number, fontFamily: FontFamily): string {
  return `${fontSize}px ${FONT_FAMILIES[fontFamily]}`;
}

/**
 * Build a TextMeasurer from a per-font LineMeasurer factory. Production uses
 * a shared offscreen canvas; tests inject a stub.
 */
export function createTextMeasurer(
  measurerFor: (fontSize: number, fontFamily: FontFamily) => LineMeasurer,
): TextMeasurer {
  const cache = new Map<string, TextBlockMetrics>();
  return {
    measureBlock(text, options) {
      const key = JSON.stringify([text, options]);
      const cached = cache.get(key);
      if (cached) return cached;

      const measurer = measurerFor(options.fontSize, options.fontFamily);
      const lines = wrapText(text, measurer, options.maxWidth);
      const width = lines.reduce((max, line) => Math.max(max, measurer.measure(line)), 0);
      const metrics: TextBlockMetrics = {
        lines,
        text: lines.join('\n'),
        width,
        height: lines.length * options.fontSize * options.lineHeight,
      };
      if (cache.size > 500) cache.clear();
      cache.set(key, metrics);
      return metrics;
    },
  };
}

/** Canvas-backed measurer for the browser. */
export function createCanvasTextMeasurer(): TextMeasurer {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  return createTextMeasurer((fontSize, fontFamily) => ({
    measure: (line: string) => {
      if (!ctx) return line.length * fontSize * 0.6;
      ctx.font = fontString(fontSize, fontFamily);
      return ctx.measureText(line).width;
    },
  }));
}
