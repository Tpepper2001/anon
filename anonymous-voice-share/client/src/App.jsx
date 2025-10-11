import React, { useState, useEffect } from 'react'
import Recorder from './Recorder'
import io from 'socket.io-client'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

export default function App() {
  const [roomId, setRoomId] = useState('');
  const [clips, setClips] = useState([]);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const s = io(API_BASE);
    setSocket(s);
    return () => s.disconnect();
  }, []);

  useEffect(() => {
    if (!roomId || !socket) return;
    socket.emit('join_room', roomId);
    socket.on('new_clip', (meta) => {
      setClips(prev => [meta, ...prev]);
    });
    fetch(`${API_BASE}/api/rooms/${roomId}/clips`).then(r=>r.json()).then(data=>setClips(data.clips || []));
  }, [roomId, socket]);

  async function createRoom() {
    const res = await fetch(`${API_BASE}/api/rooms`, { method: 'POST' }).then(r=>r.json());
    setRoomId(res.roomId);
    setClips([]);
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-3xl mx-auto bg-white p-6 rounded-xl shadow">
        <h1 className="text-2xl font-bold mb-4">Anonymous Voice-Sharing (Prototype)</h1>

        <div className="mb-4">
          {!roomId ? (
            <button onClick={createRoom} className="btn">Create Room</button>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input value={window.location.origin + '/room/' + roomId} readOnly className="flex-1 p-2 border rounded" />
                <button onClick={()=>navigator.clipboard.writeText(window.location.origin + '/room/' + roomId)} className="btn">Copy Link</button>
              </div>
              <p className="text-sm text-gray-500">Share this link. Clips expire after 24 hours.</p>
            </div>
          )}
        </div>

        {roomId && <Recorder roomId={roomId} apiBase={API_BASE} />}

        <hr className="my-4" />

        <h2 className="font-semibold mb-2">Clips</h2>
        {clips.length === 0 && <p className="text-sm text-gray-500">No clips yet.</p>}
        <ul>
          {clips.map(c=>(
            <li key={c.id} className="mb-3 p-3 border rounded">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{c.tag || '—'}</div>
                  <div className="text-xs text-gray-500">{new Date(c.ts).toLocaleString()}</div>
                </div>
                <div className="flex gap-2">
                  <PlayButton roomId={roomId} clipId={c.id} apiBase={API_BASE} />
                  <button onClick={()=>flagClip(roomId, c.id)} className="px-3 py-1 border rounded text-sm">Flag</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function flagClip(roomId, clipId) {
  fetch(`${API_BASE}/api/rooms/${roomId}/clips/${clipId}/flag`, { method: 'POST' });
  alert('Clip flagged. (Prototype)');
}

function PlayButton({roomId, clipId, apiBase}) {
  const [playing, setPlaying] = useState(false);
  const audioRef = React.useRef();

  async function play() {
    if (!audioRef.current) {
      const res = await fetch(`${apiBase}/api/rooms/${roomId}/clips/${clipId}`).then(r=>r.json());
      const blob = base64ToBlob(res.data, res.mimeType);
      const url = URL.createObjectURL(blob);
      audioRef.current = new Audio(url);
      audioRef.current.onended = ()=>setPlaying(false);
    }
    audioRef.current.play();
    setPlaying(true);
  }
  function stop() {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; setPlaying(false); }
  }

  return (
    <div>
      {!playing ? <button onClick={play} className="px-3 py-1 border rounded">Play</button> : <button onClick={stop} className="px-3 py-1 border rounded">Stop</button>}
    </div>
  )
}

function base64ToBlob(base64, mime) {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], {type: mime});
}
