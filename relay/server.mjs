import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const port = Number(process.env.PORT || 8080);
const pairingSecret = process.env.PAIRING_SECRET;
if (!pairingSecret || pairingSecret.length < 24) throw new Error('PAIRING_SECRET must be at least 24 characters');
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
  res.end('Pocket relay online\n');
});
const wss = new WebSocketServer({ server, maxPayload: 12 * 1024 * 1024 });
const rooms = new Map();
wss.on('connection', (socket, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const room = url.searchParams.get('room');
  const code = url.searchParams.get('code');
  const role = url.searchParams.get('role');
  if (!room || !/^[a-zA-Z0-9_-]{8,64}$/.test(room) || code !== pairingSecret || !['host', 'phone'].includes(role)) return socket.close(1008, 'Invalid pairing');
  let peers = rooms.get(room);
  if (!peers) rooms.set(room, peers = new Set());
  if ([...peers].some(peer => peer.role === role)) return socket.close(1013, `${role} already connected`);
  socket.role = role; socket.room = room; peers.add(socket);
  socket.on('message', (data, binary) => {
    if (data.length > 10 * 1024 * 1024) return socket.close(1009, 'Message too large');
    for (const peer of peers) if (peer !== socket && peer.readyState === 1) peer.send(data, { binary });
  });
  socket.on('close', () => { peers.delete(socket); if (!peers.size) rooms.delete(room); });
  socket.on('error', () => {});
  socket.send(JSON.stringify({ type: 'relay.ready', role, hostOnline: [...peers].some(peer => peer.role === 'host') }));
  for (const peer of peers) if (peer !== socket && peer.readyState === 1) peer.send(JSON.stringify({ type: 'peer', role, online: true }));
});
server.listen(port, '0.0.0.0', () => console.log(`Pocket relay listening on ${port}`));
