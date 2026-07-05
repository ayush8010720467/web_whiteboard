import type { Editor, RemoteCursor } from '@whiteboard/engine';
import { useEffect, useState } from 'react';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';

const SYNC_URL = import.meta.env.VITE_SYNC_URL ?? 'ws://localhost:8081';

const NAMES = ['Fox', 'Owl', 'Panda', 'Otter', 'Lynx', 'Heron', 'Mole', 'Wren'];
const COLORS = ['#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5', '#0c8599'];

export function roomFromHash(): string | null {
  const match = window.location.hash.match(/room=([A-Za-z0-9_-]+)/);
  return match?.[1] ?? null;
}

export interface CollabState {
  room: string | null;
  peerCount: number;
}

/**
 * Joins the room in the URL hash (#room=xyz), wiring the editor's sync
 * bridge, publishing the local cursor, and rendering remote ones.
 */
export function useCollab(editor: Editor | null): CollabState {
  const [room] = useState(roomFromHash);
  const [peerCount, setPeerCount] = useState(0);

  useEffect(() => {
    if (!editor || !room) return;
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(SYNC_URL, room, doc);
    editor.attachSync(doc);

    const me = {
      name: NAMES[Math.floor(Math.random() * NAMES.length)] ?? 'Guest',
      color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#1971c2',
    };
    provider.awareness.setLocalStateField('user', me);

    // Publish the local cursor (scene coords), lightly throttled.
    const host = document.querySelector('.engine-host');
    let lastSent = 0;
    const onMove = (e: Event) => {
      const now = performance.now();
      if (now - lastSent < 40) return;
      lastSent = now;
      const pointer = e as PointerEvent;
      const rect = (host as HTMLElement).getBoundingClientRect();
      const scene = editor.viewport.screenToScene([
        pointer.clientX - rect.left,
        pointer.clientY - rect.top,
      ]);
      provider.awareness.setLocalStateField('cursor', { x: scene[0], y: scene[1] });
    };
    host?.addEventListener('pointermove', onMove);

    const onAwareness = () => {
      const cursors: RemoteCursor[] = [];
      let peers = 0;
      provider.awareness.getStates().forEach((state, clientId) => {
        if (clientId === provider.awareness.clientID) return;
        peers += 1;
        const typed = state as {
          user?: { name?: string; color?: string };
          cursor?: { x: number; y: number };
        };
        if (typed.cursor) {
          cursors.push({
            clientId,
            name: typed.user?.name ?? 'Guest',
            color: typed.user?.color ?? '#1971c2',
            point: [typed.cursor.x, typed.cursor.y],
          });
        }
      });
      editor.setRemoteCursors(cursors);
      setPeerCount(peers);
    };
    provider.awareness.on('change', onAwareness);

    return () => {
      host?.removeEventListener('pointermove', onMove);
      provider.awareness.off('change', onAwareness);
      provider.destroy();
      doc.destroy();
      editor.setRemoteCursors([]);
    };
  }, [editor, room]);

  return { room, peerCount };
}

/** Start (or copy) a live session link. */
export function shareCurrentBoard(): string {
  const existing = roomFromHash();
  const room = existing ?? Math.random().toString(36).slice(2, 12);
  const url = `${window.location.origin}${window.location.pathname}#room=${room}`;
  navigator.clipboard?.writeText(url).catch(() => {});
  if (!existing) {
    window.location.hash = `room=${room}`;
    window.location.reload();
  }
  return url;
}
