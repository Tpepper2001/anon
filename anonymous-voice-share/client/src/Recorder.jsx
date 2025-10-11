import React, { useState, useRef } from 'react'

export default function Recorder({ roomId, apiBase }) {
  const [recording, setRecording] = useState(false);
  const [tag, setTag] = useState('');
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    mediaRecorderRef.current = mr;
    chunksRef.current = [];
    mr.ondataavailable = e => chunksRef.current.push(e.data);
    mr.start();
    setRecording(true);
  }

  async function stopAndUpload() {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    await new Promise(resolve => {
      mr.onstop = resolve;
      mr.stop();
    });

    const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
    // anonymize by shifting pitch via OfflineAudioContext (render at different playbackRate)
    const processed = await anonymizeBlob(blob, 1.15); // 1.15 raises pitch slightly
    // convert to base64
    const base64 = await blobToBase64(processed);
    await fetch(`${apiBase}/api/rooms/${roomId}/clips`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag, data: base64, mimeType: processed.type })
    });
    setTag('');
    setRecording(false);
    alert('Uploaded (prototype).');
  }

  return (
    <div className="mb-4">
      <div className="flex gap-2 mb-2">
        <input placeholder="#tag (e.g. advice)" value={tag} onChange={e=>setTag(e.target.value)} className="flex-1 p-2 border rounded" />
        {!recording ? <button onClick={start} className="btn">Record</button> : <button onClick={stopAndUpload} className="btn">Stop & Upload</button>}
      </div>
      <p className="text-sm text-gray-500">Max 2 minutes recommended. Clips expire after 24 hours.</p>
    </div>
  );
}

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function anonymizeBlob(blob, playbackRate=1.1) {
  // Decode audio, render with OfflineAudioContext at modified playbackRate to shift pitch slightly.
  const arrayBuffer = await blob.arrayBuffer();
  const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100 * 2, 44100);
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const decoded = await audioCtx.decodeAudioData(arrayBuffer);

  // create an OfflineAudioContext sized according to playbackRate
  const length = Math.ceil(decoded.length / playbackRate);
  const offline = new OfflineAudioContext(decoded.numberOfChannels, length, decoded.sampleRate);

  // create buffer source using decoded buffer
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.playbackRate.value = playbackRate;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();

  // encode rendered AudioBuffer to WAV
  const wav = audioBufferToWav(rendered);
  return new Blob([new DataView(wav)], { type: 'audio/wav' });
}

// WAV encoder (from widely used utility)
function audioBufferToWav(buffer, opt) {
  opt = opt || {}
  var numChannels = buffer.numberOfChannels
  var sampleRate = buffer.sampleRate
  var format = opt.float32 ? 3 : 1
  var bitDepth = format === 3 ? 32 : 16

  var result
  if (numChannels === 2) {
    result = interleave(buffer.getChannelData(0), buffer.getChannelData(1))
  } else {
    result = buffer.getChannelData(0)
  }

  return encodeWAV(result, numChannels, sampleRate, bitDepth, format)
}

function interleave(inputL, inputR) {
  var length = inputL.length + inputR.length
  var result = new Float32Array(length)

  var index = 0
  var inputIndex = 0

  while (index < length) {
    result[index++] = inputL[inputIndex]
    result[index++] = inputR[inputIndex]
    inputIndex++
  }
  return result
}

function encodeWAV(samples, numChannels, sampleRate, bitDepth, format) {
  var bytesPerSample = bitDepth / 8
  var blockAlign = numChannels * bytesPerSample

  var buffer = new ArrayBuffer(44 + samples.length * bytesPerSample)
  var view = new DataView(buffer)

  /* RIFF identifier */
  writeString(view, 0, 'RIFF')
  /* file length */
  view.setUint32(4, 36 + samples.length * bytesPerSample, true)
  /* RIFF type */
  writeString(view, 8, 'WAVE')
  /* format chunk identifier */
  writeString(view, 12, 'fmt ')
  /* format chunk length */
  view.setUint32(16, 16, true)
  /* sample format (raw) */
  view.setUint16(20, format === 3 ? 3 : 1, true)
  /* channel count */
  view.setUint16(22, numChannels, true)
  /* sample rate */
  view.setUint32(24, sampleRate, true)
  /* byte rate (sample rate * block align) */
  view.setUint32(28, sampleRate * blockAlign, true)
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, blockAlign, true)
  /* bits per sample */
  view.setUint16(34, bitDepth, true)
  /* data chunk identifier */
  writeString(view, 36, 'data')
  /* data chunk length */
  view.setUint32(40, samples.length * bytesPerSample, true)

  if (format === 1) { // PCM
    floatTo16BitPCM(view, 44, samples)
  } else {
    writeFloat32(view, 44, samples)
  }

  return buffer
}

function floatTo16BitPCM(output, offset, input) {
  for (var i = 0; i < input.length; i++, offset += 2) {
    var s = Math.max(-1, Math.min(1, input[i]))
    output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true)
  }
}

function writeFloat32(output, offset, input){
  for (var i = 0; i < input.length; i++, offset += 4){
    output.setFloat32(offset, input[i], true)
  }
}

function writeString(view, offset, string) {
  for (var i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i))
  }
}
