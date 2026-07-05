import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { RoomRegistry } from './rooms';

const port = Number(process.env.PORT ?? 8081);

export function startSyncServer(listenPort: number) {
  const rooms = new RoomRegistry();
  const httpServer = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  const wss = new WebSocketServer({ server: httpServer });

  wss.on('connection', (socket, req) => {
    // y-websocket clients connect to ws://host/<room-name>
    const roomName = (req.url ?? '/').slice(1).split('?')[0] || 'default';
    rooms.connect(roomName, socket);
  });

  httpServer.listen(listenPort);
  return { httpServer, wss, rooms };
}

if (process.env.VITEST === undefined) {
  startSyncServer(port);
  console.log(`sync listening on ws://localhost:${port}`);
}
