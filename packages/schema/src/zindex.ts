import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

/** Fractional z-index between two neighbors (null = open end). */
export function indexBetween(a: string | null, b: string | null): string {
  return generateKeyBetween(a, b);
}

/** N ordered indices after an anchor (e.g. appending several elements). */
export function indicesAfter(anchor: string | null, n: number): string[] {
  return generateNKeysBetween(anchor, null, n);
}

/** First index for an empty scene. */
export function firstIndex(): string {
  return generateKeyBetween(null, null);
}
