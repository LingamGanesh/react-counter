import React, { useEffect, useRef, useState } from 'react';
import { apiRequest } from './services/founderosApi.js';

const formatDate = value => value ? new Date(value).toLocaleString() : 'Date not recorded';

export default function VoiceRecorder({ retailerId, consentGranted = false }) {
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [memos, setMemos] = useState([]);
  const [playing, setPlaying] = useState('');
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const urlsRef = useRef([]);

  async function loadMemos() {
    try {
      const result = await apiRequest(`/retailers/${retailerId}/voice-memos`);
      setMemos(result.data || []);
    } catch (err) { setError(err.message); }
  }
  useEffect(() => {
    loadMemos();
    return () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach(track => track.stop());
      urlsRef.current.forEach(url => URL.revokeObjectURL(url));
    };
  }, [retailerId]);

  async function startRecording() {
    setError(''); setNotice('');
    if (!consentGranted) { setError('Confirm permission from the people being recorded in this shop profile before recording.'); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Audio recording is not supported here. Use the latest Chrome or Edge over HTTPS or localhost.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'];
      const mimeType = candidates.find(type => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data?.size) chunksRef.current.push(event.data); };
      recorder.onerror = () => setError('The browser could not complete this recording.');
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (!blob.size) { setError('No audio was captured. Please try again.'); return; }
        if (blob.size > 5 * 1024 * 1024) { setError('Recording is larger than 5 MB. Record a shorter note.'); return; }
        setSaving(true);
        try {
          await apiRequest(`/retailers/${retailerId}/voice-memos`, {
            method: 'POST', headers: { 'Content-Type': blob.type.split(';')[0] }, body: blob
          });
          setNotice('Audio recording saved to this shop profile.');
          await loadMemos();
        } catch (err) { setError(err.message); }
        finally { setSaving(false); }
      };
      recorderRef.current = recorder;
      recorder.start(1000);
      setRecording(true);
      setNotice('Recording… press Stop & Save when finished. Maximum file size: 5 MB.');
    } catch (err) {
      setError(err.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow microphone access in browser settings.'
        : 'Could not access the microphone. Check your device and browser permissions.');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') {
      setRecording(false);
      recorderRef.current.stop();
    }
  }

  async function playMemo(id) {
    setError('');
    try {
      const result = await apiRequest(`/retailers/${retailerId}/voice-memos/${id}`);
      const bytes = Uint8Array.from(atob(result.data.audioBase64), char => char.charCodeAt(0));
      const blob = new Blob([bytes], { type: result.data.mimeType });
      const url = URL.createObjectURL(blob);
      urlsRef.current.push(url);
      setPlaying(url);
    } catch (err) { setError(err.message); }
  }

  return <section className="voice-recorder">
    <div className="voice-recorder-head"><div><h3>Shop voice recordings</h3><p>Record the conversation or your field observations. Audio is saved with this shop.</p></div>
      {!recording
        ? <button type="button" className="voice-record-button" disabled={saving || !consentGranted} onClick={startRecording}>● Record audio</button>
        : <button type="button" className="voice-record-button stop" onClick={stopRecording}>■ Stop & Save</button>}
    </div>
    {saving && <p className="cloud-muted">Uploading recording…</p>}
    {error && <p className="cloud-error">{error}</p>}
    {notice && <p className="cloud-success">{notice}</p>}
    {playing && <audio controls autoPlay src={playing} onEnded={() => setPlaying('')} />}
    <div className="voice-memo-list">
      {memos.length === 0 ? <p className="cloud-muted">No saved recordings for this shop yet.</p> : memos.map(memo =>
        <div className="voice-memo-row" key={memo._id}>
          <div><b>Field recording</b><small>{formatDate(memo.createdAt)} · {(memo.sizeBytes / 1024).toFixed(0)} KB</small></div>
          <button type="button" className="cloud-secondary" onClick={() => playMemo(memo._id)}>Play</button>
        </div>)}
    </div>
  </section>;
}
