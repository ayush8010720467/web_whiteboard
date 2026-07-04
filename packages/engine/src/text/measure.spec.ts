import { describe, expect, it } from 'vitest';
import { createTextMeasurer, wrapText } from './measure';

/** Stub: every character is 10px wide — makes expected widths trivial. */
const stubMeasurer = { measure: (line: string) => line.length * 10 };

describe('wrapText', () => {
  it('keeps short text on one line', () => {
    expect(wrapText('hello', stubMeasurer, 100)).toEqual(['hello']);
  });

  it('wraps at word boundaries', () => {
    // 'hello world again' → 'hello' (50), 'world' (50), 'again' fits with 'world'? 'world again' = 110 > 100
    expect(wrapText('hello world again', stubMeasurer, 100)).toEqual(['hello', 'world', 'again']);
  });

  it('packs words while they fit', () => {
    expect(wrapText('aa bb cc', stubMeasurer, 60)).toEqual(['aa bb', 'cc']);
  });

  it('breaks a single overlong word by characters', () => {
    expect(wrapText('abcdefghijkl', stubMeasurer, 50)).toEqual(['abcde', 'fghij', 'kl']);
  });

  it('honors explicit newlines', () => {
    expect(wrapText('one\ntwo', stubMeasurer, 500)).toEqual(['one', 'two']);
  });

  it('preserves empty lines', () => {
    expect(wrapText('a\n\nb', stubMeasurer, 500)).toEqual(['a', '', 'b']);
  });

  it('no wrapping when maxWidth is undefined', () => {
    expect(wrapText('a very long line of text', stubMeasurer)).toEqual([
      'a very long line of text',
    ]);
  });
});

describe('createTextMeasurer', () => {
  it('measures a text block: width = widest line, height = lines × size × lineHeight', () => {
    const measurer = createTextMeasurer(() => stubMeasurer);
    const metrics = measurer.measureBlock('hello\nhi', {
      fontSize: 20,
      fontFamily: 'hand',
      lineHeight: 1.25,
    });
    expect(metrics.lines).toEqual(['hello', 'hi']);
    expect(metrics.width).toBe(50);
    expect(metrics.height).toBe(2 * 20 * 1.25);
  });

  it('wraps against maxWidth and reports wrapped text', () => {
    const measurer = createTextMeasurer(() => stubMeasurer);
    const metrics = measurer.measureBlock('hello world', {
      fontSize: 20,
      fontFamily: 'hand',
      lineHeight: 1.25,
      maxWidth: 60,
    });
    expect(metrics.lines).toEqual(['hello', 'world']);
    expect(metrics.text).toBe('hello\nworld');
  });
});
