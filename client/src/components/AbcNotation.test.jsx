import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AbcNotation, { midiToFreq, extractAudioNotes } from './AbcNotation';

vi.mock('abcjs', () => ({
  default: {
    renderAbc: vi.fn((el) => {
      if (el) {
        el.innerHTML = '<svg data-testid="mock-abc-svg"></svg>';
      }
      return [
        {
          setUpAudio: () => ({
            tracks: [
              [
                { cmd: 'program', channel: 0, instrument: 0 },
                { cmd: 'note', pitch: 60, start: 0, duration: 0.25 },
                { cmd: 'note', pitch: 64, start: 0.25, duration: 0.25 }
              ]
            ]
          })
        }
      ];
    }),
    synth: {}
  }
}));

vi.mock('../contexts/I18nContext', () => ({
  useI18n: () => ({
    t: (key) => key
  })
}));

describe('AbcNotation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('midiToFreq converts A4 (69) to 440 Hz and C4 (60) accurately', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 2);
    expect(midiToFreq(60)).toBeCloseTo(261.63, 1);
  });

  test('extractAudioNotes extracts note events from visualObj', () => {
    const notes = extractAudioNotes({
      setUpAudio: () => ({
        tracks: [[{ cmd: 'program' }, { cmd: 'note', pitch: 67, start: 0, duration: 0.5 }]]
      })
    });
    expect(notes).toEqual([{ pitch: 67, start: 0, duration: 0.5 }]);
  });

  test('renders staff SVG and playback controls', () => {
    render(<AbcNotation notation={'X:1\nK:C\nC E G c'} />);

    expect(screen.getByTestId('abc-staff').querySelector('svg')).toBeTruthy();
    expect(screen.getByText('recording.playStartingNote')).toBeEnabled();
    expect(screen.getByText('recording.playMelody')).toBeEnabled();
  });

  test('toggles raw ABC source display', () => {
    const abc = 'X:1\nK:C\nC E G c';
    render(<AbcNotation notation={abc} />);

    expect(screen.queryByText(/X:1/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('recording.showAbcSource'));
    expect(screen.getByText(/X:1/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('recording.hideAbcSource'));
    expect(screen.queryByText(/X:1/)).not.toBeInTheDocument();
  });
});
