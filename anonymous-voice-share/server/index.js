const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' })); // accept large base64 blobs

// In-memory store: rooms -> array of clips
// Clip: { id, tag, data (base64), mimeType, ts }
const rooms = new Map();

function ensureRoom(roomId) {
  if (!rooms.has(roomId)) rooms.set(roomId, []);
  return rooms.get(roomId);
}

// Create a new room
app.post('/api/rooms', (req, res) => {
  const id = uuidv4();
  ensureRoom(id);
  res.json({ roomId: id, link: `/room/${id}` });
});

// Get room clips
app.get('/api/rooms/:id/clips', (req, res) => {
  const roomId = req.params.id;
  const clips = rooms.get(roomId) || [];
  // return metadata only (no large data) -- client may request individual clip data
  const meta = clips.map(c => ({ id: c.id, tag: c.tag, ts: c.ts }));
  res.json({ clips: meta });
});

// Get raw clip (base64)
app.get('/api/rooms/:id/clips/:clipId', (req, res) => {
  const { id, clipId } = { id: req.params.id, clipId: req.params.clipId };
  const clips = rooms.get(id) || [];
  const clip = clips.find(c => c.id === clipId);
  if (!clip) return res.status(404).json({ error: 'Clip not found' });
  res.json({ id: clip.id, tag: clip.tag, ts: clip.ts, mimeType: clip.mimeType, data: clip.data });
});

// Upload clip (base64)
app.post('/api/rooms/:id/clips', (req, res) => {
  const roomId = req.params.id;
  const { tag, data, mimeType } = req.body;
  if (!data || !mimeType) return res.status(400).json({ error: 'Missing data' });
  const clip = { id: uuidv4(), tag: tag || null, data, mimeType, ts: Date.now() };
  const clips = ensureRoom(roomId);
  clips.push(clip);

  // schedule deletion in 24 hours (86400000 ms)
  setTimeout(() => {
    const list = rooms.get(roomId) || [];
    const idx = list.findIndex(c => c.id === clip.id);
    if (idx !== -1) list.splice(idx, 1);
  }, 24 * 60 * 60 * 1000);

  // notify via websocket
  io.to(roomId).emit('new_clip', { id: clip.id, tag: clip.tag, ts: clip.ts });

  res.json({ ok: true, id: clip.id });
});

// Flag endpoint (basic)
app.post('/api/rooms/:id/clips/:clipId/flag', (req, res) => {
  console.log('Flag received for', req.params.clipId, 'in', req.params.id);
  // In production store flags or notify moderators
  res.json({ ok: true });
});

// Serve static client build if present
const path = require('path');
const clientBuild = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientBuild));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

io.on('connection', (socket) => {
  socket.on('join_room', (roomId) => {
    socket.join(roomId);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log('Server listening on', PORT);
});
