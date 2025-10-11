# Anonymous Voice-Sharing - Prototype

This is a minimal full-stack prototype of the Anonymous Voice-Sharing Platform.

Structure:
- server/  -> Node + Express + Socket.IO
- client/  -> Vite + React prototype (Tailwind via CDN)

Quick start (development):
1. Start server
   cd server
   npm install
   npm start
2. Start client (in another terminal)
   cd client
   npm install
   npm run dev
3. Open the client (Vite will show localhost URL). Click "Create Room" to get a shareable link.

Notes & Limitations:
- This is a starter prototype. Audio is stored in server memory (not persistent).
- Clips are scheduled for deletion after 24 hours (setTimeout).
- Anonymization uses a simple playbackRate pitch shift via OfflineAudioContext; this is a basic transform and should be improved for production.
- No authentication. HTTPS, encryption, production hardening needed before deployment.

You can export to GitHub by unzipping the provided archive and pushing to your repo.
