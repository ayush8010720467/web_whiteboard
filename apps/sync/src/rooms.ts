import { decoding, encoding } from 'lib0';
import type { WebSocket } from 'ws';
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness';
import { readSyncMessage, writeSyncStep1, writeUpdate } from 'y-protocols/sync';
import * as Y from 'yjs';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

interface Room {
  doc: Y.Doc;
  awareness: Awareness;
  connections: Map<WebSocket, Set<number>>;
}

/**
 * In-memory room registry speaking the standard y-protocols wire format —
 * compatible with y-websocket's WebsocketProvider on the client. Persistence
 * lands with Phase 3 (rooms currently live as long as the process).
 */
export class RoomRegistry {
  private rooms = new Map<string, Room>();

  get size(): number {
    return this.rooms.size;
  }

  connect(roomName: string, socket: WebSocket): void {
    const room = this.getOrCreate(roomName);
    room.connections.set(socket, new Set());

    socket.binaryType = 'arraybuffer';
    socket.on('message', (data: ArrayBuffer | Buffer) => {
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data);
      this.handleMessage(room, socket, bytes);
    });
    socket.on('close', () => this.disconnect(roomName, socket));
    socket.on('error', () => this.disconnect(roomName, socket));

    // Kick off sync: server sends its state vector (sync step 1).
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    writeSyncStep1(encoder, room.doc);
    socket.send(encoding.toUint8Array(encoder));

    // Share current awareness states with the newcomer.
    const states = room.awareness.getStates();
    if (states.size > 0) {
      const awarenessEncoder = encoding.createEncoder();
      encoding.writeVarUint(awarenessEncoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        awarenessEncoder,
        encodeAwarenessUpdate(room.awareness, [...states.keys()]),
      );
      socket.send(encoding.toUint8Array(awarenessEncoder));
    }
  }

  private handleMessage(room: Room, socket: WebSocket, bytes: Uint8Array): void {
    const decoder = decoding.createDecoder(bytes);
    const encoder = encoding.createEncoder();
    const messageType = decoding.readVarUint(decoder);

    if (messageType === MESSAGE_SYNC) {
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      readSyncMessage(decoder, encoder, room.doc, socket);
      if (encoding.length(encoder) > 1) {
        socket.send(encoding.toUint8Array(encoder));
      }
      return;
    }

    if (messageType === MESSAGE_AWARENESS) {
      const update = decoding.readVarUint8Array(decoder);
      applyAwarenessUpdate(room.awareness, update, socket);
      // Track which client ids this socket owns (cleanup on close).
      const owned = room.connections.get(socket);
      if (owned) {
        const changeDecoder = decoding.createDecoder(update);
        const count = decoding.readVarUint(changeDecoder);
        for (let i = 0; i < count; i++) {
          owned.add(decoding.readVarUint(changeDecoder));
          decoding.readVarUint(changeDecoder); // clock
          decoding.readVarString(changeDecoder); // state json
        }
      }
      // Relay to everyone else.
      const relay = encoding.createEncoder();
      encoding.writeVarUint(relay, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(relay, update);
      this.broadcast(room, encoding.toUint8Array(relay), socket);
    }
  }

  private disconnect(roomName: string, socket: WebSocket): void {
    const room = this.rooms.get(roomName);
    if (!room) return;
    const owned = room.connections.get(socket);
    room.connections.delete(socket);
    if (owned && owned.size > 0) {
      removeAwarenessStates(room.awareness, [...owned], null);
    }
    if (room.connections.size === 0) {
      // Keep the doc for reconnections; drop only when the process recycles.
      // (Phase 3 replaces this with snapshot persistence.)
    }
  }

  private getOrCreate(roomName: string): Room {
    let room = this.rooms.get(roomName);
    if (room) return room;

    const doc = new Y.Doc();
    const awareness = new Awareness(doc);
    room = { doc, awareness, connections: new Map() };
    this.rooms.set(roomName, room);

    // Fan document updates out to every connection except the origin socket.
    doc.on('update', (update: Uint8Array, origin: unknown) => {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      writeUpdate(encoder, update);
      this.broadcast(room as Room, encoding.toUint8Array(encoder), origin as WebSocket | null);
    });

    awareness.on(
      'update',
      (
        { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown,
      ) => {
        const changed = [...added, ...updated, ...removed];
        if (changed.length === 0 || origin !== null) return; // client updates relay in handleMessage
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
        encoding.writeVarUint8Array(encoder, encodeAwarenessUpdate(awareness, changed));
        this.broadcast(room as Room, encoding.toUint8Array(encoder), null);
      },
    );
    return room;
  }

  private broadcast(room: Room, bytes: Uint8Array, except: WebSocket | null): void {
    for (const socket of room.connections.keys()) {
      if (socket === except) continue;
      if (socket.readyState === 1 /* OPEN */) {
        socket.send(bytes);
      }
    }
  }
}
