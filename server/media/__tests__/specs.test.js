import {
  buildProbeSpec,
  buildDecodeSpec,
  buildAnalysisSpec,
  buildNormaliseSpec,
  parseProbeData,
  parseAnalysis,
  MediaRejectError
} from '../specs.js';

// Shape of ffprobe -print_format json (format + streams) for a 2 s stereo 48 kHz WAV.
const PROBE_WAV = {
  format: { filename: 'x.wav', duration: '2.000000', format_name: 'wav' },
  streams: [{ index: 0, codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 2, channel_layout: 'stereo' }]
};

// fffleet runs ffmpeg at -loglevel warning, so the metrics job overrides it to info.
// This fixture is the info-level silencedetect + ebur128 summary from a real run.
const ANALYSIS = `[silencedetect @ 0x1] silence_start: 1
[silencedetect @ 0x1] silence_end: 1.5 | silence_duration: 0.5
Summary:

  Integrated loudness:
    I:         -22.5 LUFS
    Threshold: -32.9 LUFS

  Loudness range:
    LRA:         0.0 LU
    Threshold:   0.0 LUFS

  True peak:
    Peak:      -18.1 dBFS
`;

describe('job specs', () => {
  const requires = ['region:eu', 'mount:/uploads'];

  test('probe is an ffprobe job with no outputs', () => {
    const spec = buildProbeSpec({ id: 'cs-probe-abc', inputUri: 'file:///x.wav', requires });
    expect(spec.type).toBe('ffprobe');
    expect(spec.kind).toBe('batch');
    expect(spec.requires).toEqual(requires);
    expect(spec.inputs).toEqual([{ name: 'in', uri: 'file:///x.wav' }]);
    expect(spec.outputs).toBeUndefined();
  });

  test('decode check fails on damage with -xerror', () => {
    const spec = buildDecodeSpec({ id: 'cs-decode-abc', inputUri: 'file:///x.wav', requires });
    expect(spec.ffmpeg.args).toContain('-xerror');
  });

  test('normalise targets 16 kHz mono pcm to a wav output', () => {
    const spec = buildNormaliseSpec({
      id: 'cs-norm-abc', inputUri: 'file:///x.wav', outputUri: 'file:///n.wav', requires, durationMs: 2000
    });
    expect(spec.outputs).toEqual([{ name: 'out', uri: 'file:///n.wav', contentType: 'audio/wav' }]);
    expect(spec.ffmpeg.args).toEqual(expect.arrayContaining(['-ac', '1', '-ar', '16000', '{{output:out}}']));
    expect(spec.ffmpeg.durationMs).toBe(2000);
  });

  test('normalise supports 48 kHz for music corpora', () => {
    const spec = buildNormaliseSpec({
      id: 'cs-norm-music', inputUri: 'file:///x.wav', outputUri: 'file:///n.wav', requires, durationMs: 2000, sampleRate: 48000
    });
    expect(spec.ffmpeg.args).toEqual(expect.arrayContaining(['-ac', '1', '-ar', '48000', '{{output:out}}']));
  });

  test('analysis overrides the fleet loglevel and uses a quiet ebur128 frame log', () => {
    const spec = buildAnalysisSpec({ id: 'cs-metrics-abc', inputUri: 'file:///x.wav', requires });
    const args = spec.ffmpeg.args;
    expect(args.slice(0, 2)).toEqual(['-loglevel', 'info']);
    expect(args[args.indexOf('-af') + 1]).toContain('ebur128=peak=true:framelog=quiet');
  });
});

describe('parseProbeData', () => {
  test('reads duration, codec, rate and channels', () => {
    expect(parseProbeData(PROBE_WAV)).toEqual({
      durationSec: 2, codec: 'pcm_s16le', sampleRate: 48000, channels: 2
    });
  });

  test('falls back to the channel layout name', () => {
    const data = { format: { duration: '62.5' }, streams: [{ codec_type: 'audio', codec_name: 'opus', sample_rate: '16000', channel_layout: 'mono' }] };
    expect(parseProbeData(data)).toEqual({ durationSec: 62.5, codec: 'opus', sampleRate: 16000, channels: 1 });
  });

  test('rejects missing or zero duration', () => {
    expect(() => parseProbeData({ format: { duration: 'N/A' }, streams: [{ codec_type: 'audio' }] })).toThrow(/duration/);
    expect(() => parseProbeData({ format: { duration: '0.0' }, streams: [{ codec_type: 'audio' }] })).toThrow(MediaRejectError);
  });

  test('rejects input with no audio stream', () => {
    const data = { format: { duration: '3.0' }, streams: [{ codec_type: 'video', codec_name: 'h264' }] };
    expect(() => parseProbeData(data)).toThrow(/audio stream/);
  });

  test('rejects missing data', () => {
    expect(() => parseProbeData(undefined)).toThrow(MediaRejectError);
  });
});

describe('parseAnalysis', () => {
  test('computes silence ratio and loudness figures', () => {
    const m = parseAnalysis(ANALYSIS, 2);
    expect(m.silenceSegments).toBe(1);
    expect(m.silenceRatio).toBeCloseTo(0.25);
    expect(m.integratedLufs).toBe(-22.5);
    expect(m.loudnessRangeLu).toBe(0);
    expect(m.truePeakDb).toBe(-18.1);
    expect(m.truncated).toBe(false);
    expect(m.clipping).toEqual({ suspected: false, method: 'true-peak-heuristic' });
  });

  test('counts an open silence to the end of the file', () => {
    const m = parseAnalysis('[silencedetect] silence_start: 1\n', 4);
    expect(m.silenceRatio).toBeCloseTo(0.75);
  });

  test('flags clipping when the true peak reaches -0.1 dBFS', () => {
    expect(parseAnalysis('    Peak:       0.0 dBFS\n', 1).clipping.suspected).toBe(true);
  });

  test('marks metrics truncated when the stderr tail was at its cap', () => {
    expect(parseAnalysis('x'.repeat(8 * 1024), 1).truncated).toBe(true);
  });
});
