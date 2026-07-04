import { nanoid } from 'nanoid';

export function newElementId(): string {
  return nanoid(16);
}

export function newFileId(): string {
  return nanoid(21);
}

/** Random 32-bit int used as versionNonce (CRDT tiebreaker). */
export function newNonce(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

/** Random seed for rough.js — keeps the sketchy wobble stable across redraws. */
export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
