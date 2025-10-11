# Anonymous Voice-Sharing - Server

Node + Express server prototype.

Endpoints:
- POST /api/rooms -> { roomId, link }
- GET /api/rooms/:id/clips -> list of clip metadata
- GET /api/rooms/:id/clips/:clipId -> full clip (base64)
- POST /api/rooms/:id/clips -> upload { tag, data (base64), mimeType }
- POST /api/rooms/:id/clips/:clipId/flag -> flag clip

Run:
cd server
npm install
npm start
