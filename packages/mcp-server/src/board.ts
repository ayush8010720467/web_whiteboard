import { RecorderFanout, Scene, SyncBridge } from '@whiteboard/engine';
import WebSocket from 'ws';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';

export interface BoardConnection {
  scene: Scene;
  /** Resolves once the initial room state has synced in. */
  ready: Promise<void>;
  /** Give pending updates time to reach the server, then disconnect. */
  close(): Promise<void>;
}

/**
 * Join a live board room as a headless collaborator — the same sync path
 * humans use, so agent edits appear on everyone's canvas in realtime.
 */
export function connectToBoard(syncUrl: string, room: string): BoardConnection {
  const doc = new Y.Doc();
  const provider = new WebsocketProvider(syncUrl, room, doc, {
    WebSocketPolyfill: WebSocket as never,
  });
  const scene = new Scene();
  const bridge = new SyncBridge(scene, doc);
  scene.setRecorder(new RecorderFanout(bridge));

  provider.awareness.setLocalStateField('user', { name: 'Claude 🤖', color: '#9c36b5' });

  const ready = new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`sync timeout for room "${room}"`)), 8000);
    if (provider.synced) {
      clearTimeout(timeout);
      resolve();
      return;
    }
    provider.on('sync', () => {
      clearTimeout(timeout);
      resolve();
    });
  });

  return {
    scene,
    ready,
    async close() {
      // ws sends are async — give the socket a beat to flush.
      await new Promise((resolve) => setTimeout(resolve, 300));
      provider.destroy();
      doc.destroy();
    },
  };
}
