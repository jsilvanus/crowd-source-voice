import { useEffect, useRef, useState, useCallback } from 'react';
import abcjs from 'abcjs';
import { useI18n } from '../contexts/I18nContext';

/**
 * Convert a MIDI note number to frequency in Hz.
 */
export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Extract playable note events ({ pitch, start, duration }) from an abcjs visualObj.
 */
export function extractAudioNotes(visualObj) {
  if (!visualObj || typeof visualObj.setUpAudio !== 'function') {
    return [];
  }
  const audioData = visualObj.setUpAudio();
  const tracks = audioData?.tracks || [];
  const notes = [];
  for (const track of tracks) {
    for (const ev of track) {
      if (ev.cmd === 'note' && typeof ev.pitch === 'number') {
        notes.push({
          pitch: ev.pitch,
          start: ev.start || 0,
          duration: ev.duration || 0.25
        });
      }
    }
    if (notes.length > 0) break;
  }
  return notes;
}

function playTone(ctx, freq, startTime, durationSec) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startTime);

  const attack = Math.min(0.02, durationSec * 0.2);
  const release = Math.min(0.08, durationSec * 0.3);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(0.25, startTime + attack);
  gain.gain.setValueAtTime(0.25, Math.max(startTime + attack, startTime + durationSec - release));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.02);
  return osc;
}

export default function AbcNotation({ notation }) {
  const { t } = useI18n();
  const staffRef = useRef(null);
  const visualObjRef = useRef(null);
  const audioCtxRef = useRef(null);
  const synthRef = useRef(null);
  const fallbackTimerRef = useRef(null);
  const activeOscsRef = useRef([]);

  const [notes, setNotes] = useState([]);
  const [isPlayingMelody, setIsPlayingMelody] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const stopPlayback = useCallback(() => {
    if (synthRef.current) {
      try {
        synthRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      synthRef.current = null;
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    for (const osc of activeOscsRef.current) {
      try {
        osc.stop();
      } catch {
        // Ignore already-stopped oscillators
      }
    }
    activeOscsRef.current = [];
    setIsPlayingMelody(false);
  }, []);

  useEffect(() => {
    stopPlayback();
    if (!staffRef.current || !notation) {
      visualObjRef.current = null;
      setNotes([]);
      return;
    }

    try {
      const rendered = abcjs.renderAbc(staffRef.current, notation, {
        responsive: 'resize',
        add_classes: true
      });
      const visualObj = rendered?.[0] || null;
      visualObjRef.current = visualObj;
      setNotes(extractAudioNotes(visualObj));
    } catch {
      visualObjRef.current = null;
      setNotes([]);
    }

    return () => {
      stopPlayback();
    };
  }, [notation, stopPlayback]);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopPlayback]);

  const getAudioContext = () => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const handlePlayStartingNote = () => {
    if (notes.length === 0) return;
    stopPlayback();
    const ctx = getAudioContext();
    const osc = playTone(ctx, midiToFreq(notes[0].pitch), ctx.currentTime, 1.2);
    activeOscsRef.current = [osc];
  };

  const handlePlayMelody = async () => {
    if (isPlayingMelody) {
      stopPlayback();
      return;
    }
    if (!visualObjRef.current || notes.length === 0) return;

    const ctx = getAudioContext();
    setIsPlayingMelody(true);

    // Try abcjs CreateSynth first; fall back to Web Audio tone scheduling if unavailable/offline
    try {
      if (abcjs.synth?.CreateSynth) {
        const synth = new abcjs.synth.CreateSynth();
        synthRef.current = synth;
        await synth.init({
          audioContext: ctx,
          visualObj: visualObjRef.current
        });
        await synth.prime();
        synth.start();
        const totalDurationSec = notes.reduce(
          (max, n) => Math.max(max, (n.start + n.duration) * 2),
          1
        );
        fallbackTimerRef.current = setTimeout(() => {
          setIsPlayingMelody(false);
          synthRef.current = null;
        }, totalDurationSec * 1000 + 300);
        return;
      }
    } catch {
      synthRef.current = null;
    }

    // Fallback: Web Audio API note scheduling
    const now = ctx.currentTime;
    const tempoScale = 2; // 120 BPM quarter-note baseline from abcjs measure units
    const oscs = [];
    let maxEnd = 0;
    for (const note of notes) {
      const startSec = note.start * tempoScale;
      const durSec = Math.max(0.1, note.duration * tempoScale * 0.9);
      oscs.push(playTone(ctx, midiToFreq(note.pitch), now + startSec, durSec));
      maxEnd = Math.max(maxEnd, startSec + durSec);
    }
    activeOscsRef.current = oscs;
    fallbackTimerRef.current = setTimeout(() => {
      activeOscsRef.current = [];
      setIsPlayingMelody(false);
    }, maxEnd * 1000 + 100);
  };

  return (
    <div className="abc-notation-container" style={{ width: '100%', textAlign: 'left' }}>
      <div
        ref={staffRef}
        className="abc-staff"
        data-testid="abc-staff"
        style={{
          background: '#ffffff',
          color: '#111827',
          borderRadius: '8px',
          padding: '0.75rem',
          overflowX: 'auto'
        }}
      />

      <div className="flex gap-2 mt-2 flex-wrap" style={{ alignItems: 'center' }}>
        <button
          type="button"
          onClick={handlePlayStartingNote}
          className="btn btn-outline btn-sm"
          disabled={notes.length === 0}
        >
          {t('recording.playStartingNote')}
        </button>
        <button
          type="button"
          onClick={handlePlayMelody}
          className="btn btn-outline btn-sm"
          disabled={notes.length === 0}
        >
          {isPlayingMelody ? t('recording.stopMelody') : t('recording.playMelody')}
        </button>
        <button
          type="button"
          onClick={() => setShowRaw(prev => !prev)}
          className="btn btn-outline btn-sm"
          style={{ marginLeft: 'auto' }}
        >
          {showRaw ? t('recording.hideAbcSource') : t('recording.showAbcSource')}
        </button>
      </div>

      {showRaw && (
        <pre
          style={{
            marginTop: '0.75rem',
            padding: '0.75rem',
            background: 'var(--background)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            fontSize: '0.85rem',
            whiteSpace: 'pre-wrap',
            overflowX: 'auto'
          }}
        >
          {notation}
        </pre>
      )}
    </div>
  );
}
