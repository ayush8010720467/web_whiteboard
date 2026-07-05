import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';
import { startSyncServer } from './server';

// Real end-to-end: two WebsocketProviders through the actual server.
const PORT = 8189;
let server: ReturnType<typeof startSyncServer>;

beforeAll(() => {
  server = startSyncServer(PORT);
});

afterAll(() => {
  server.wss.close();
  server.httpServer.close();
});

function connect(room: string) {
  const doc = new Y.Doc();
  const provider = new WebsocketProvider(`ws://localhost:${PORT}`, room, doc, {
    WebSocketPolyfill: (globalThis as { WebSocket?: unknown }).WebSocket as never,
  });
  return { doc, provider };
}

function until(check: () => boolean, timeoutMs = 5000): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      if (check()) return resolve();
      if (Date.now() - started > timeoutMs) return reject(new Error('timeout'));
      setTimeout(tick, 25);
    };
    tick();
  });
}

describe('sync server', () => {
  it('relays document updates between two clients in a room', async () => {
    const a = connect('spec-room');
    const b = connect('spec-room');
    a.doc.getMap('elements').set('el1', { hello: 'world' });
    await until(() => b.doc.getMap('elements').has('el1'));
    expect(b.doc.getMap('elements').get('el1')).toEqual({ hello: 'world' });

    b.doc.getMap('elements').set('el2', { from: 'b' });
    await until(() => a.doc.getMap('elements').has('el2'));

    a.provider.destroy();
    b.provider.destroy();
  });

  it('late joiners receive existing room state', async () => {
    const a = connect('late-room');
    a.doc.getMap('elements').set('seed', { n: 1 });
    await until(() => a.provider.synced);

    const b = connect('late-room');
    await until(() => b.doc.getMap('elements').has('seed'));
    expect(b.doc.getMap('elements').get('seed')).toEqual({ n: 1 });

    a.provider.destroy();
    b.provider.destroy();
  });

  it('rooms are isolated', async () => {
    const a = connect('room-x');
    const b = connect('room-y');
    a.doc.getMap('elements').set('only-x', { x: true });
    await until(() => a.provider.synced);
    await new Promise((r) => setTimeout(r, 200));
    expect(b.doc.getMap('elements').has('only-x')).toBe(false);
    a.provider.destroy();
    b.provider.destroy();
  });

  it('relays awareness (presence) between clients', async () => {
    const a = connect('aware-room');
    const b = connect('aware-room');
    a.provider.awareness.setLocalStateField('user', { name: 'Ada', color: '#e03131' });
    await until(() => {
      for (const state of b.provider.awareness.getStates().values()) {
        if ((state as { user?: { name?: string } }).user?.name === 'Ada') return true;
      }
      return false;
    });
    a.provider.destroy();
    b.provider.destroy();
  });
});
