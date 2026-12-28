import React, { useEffect, useRef, useState } from 'react';

/**
 * Browser speech-to-text helper. Audio is processed by the browser speech service;
 * this component does not upload or persist microphone recordings.
 */
export default function VoiceField({ value = '', onChange, multiline = false, rows = 3, type = 'text', ...props }) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [message, setMessage] = useState('');
  const recognitionRef = useRef(null);
  const baseValueRef = useRef('');

  useEffect(() => () => {
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onend = null;
      recognitionRef.current.stop();
    }
  }, []);

  function toggleVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      setMessage('Voice input is not supported in this browser. Try the latest Chrome or Edge.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = false;
    baseValueRef.current = String(value || '').trim();
    recognition.onresult = (event) => {
      const spoken = Array.from(event.results).slice(event.resultIndex)
        .map((result) => result[0]?.transcript || '').join(' ').trim();
      if (!spoken) return;
      const previous = baseValueRef.current;
      const next = previous ? previous + (multiline ? '\\n' : ' ') + spoken : spoken;
      baseValueRef.current = next;
      onChange({ target: { value: next } });
      setMessage('Voice text added. Review it before saving.');
    };
    recognition.onerror = (event) => {
      setMessage(event.error === 'not-allowed'
        ? 'Microphone permission was denied. Allow microphone access in browser settings.'
        : 'Voice input stopped: ' + event.error);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setSupported(true);
      setMessage('Listening… speak clearly, then press Stop.');
    } catch {
      setListening(false);
      setMessage('Could not start the microphone. Check browser permission and try again.');
    }
  }

  const controlProps = { ...props, value: value ?? '', onChange };
  return <div className="voice-field">
    {multiline
      ? <textarea {...controlProps} rows={rows} />
      : <input {...controlProps} type={type} />}
    <div className="voice-field-tools">
      <button type="button" className={listening ? 'voice-button recording' : 'voice-button'}
        onClick={toggleVoice} aria-pressed={listening} title={listening ? 'Stop voice input' : 'Start voice input'}>
        <span aria-hidden="true">{listening ? '■' : '🎙'}</span> {listening ? 'Stop' : 'Speak'}
      </button>
      {message && <small role="status">{message}</small>}
      {!supported && <small>Manual typing remains available.</small>}
    </div>
  </div>;
}
