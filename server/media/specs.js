// Pure job-spec builders and result parsers for the fleet media jobs.
// No I/O here: everything is testable with fixtures.
//
// Why these shapes:
// - Probing uses fffleet's ffprobe job type, whose JSON comes back inline in the
//   result (outputs[0].data). Works the same on a local runner and a remote worker.
// - fffleet runs ffmpeg with `-loglevel warning`, so info-level lines (Duration,
//   silencedetect, the ebur128 summary) are hidden unless a spec overrides it.
//   Metric jobs pass `-loglevel info` after that default; the tail the job returns
//   is capped (8 KB), so metrics carry a `truncated` flag when it may have cut lines.
// - Decode check uses `-xerror`, so damaged audio fails the job instead of passing.

const DECODE_ARGS = ['-xerror', '-i', '{{input:in}}', '-map', '0:a:0', '-f', 'null', '-'];

const ANALYSIS_FILTER = 'silencedetect=noise=-50dB:d=0.5,ebur128=peak=true:framelog=quiet';
const ANALYSIS_ARGS = ['-loglevel', 'info', '-i', '{{input:in}}', '-map', '0:a:0', '-af', ANALYSIS_FILTER, '-f', 'null', '-'];

const DEFAULT_NORMALISE_SAMPLE_RATE = 16000;

function normaliseArgsFor(sampleRate = DEFAULT_NORMALISE_SAMPLE_RATE) {
  return [
    '-y', '-i', '{{input:in}}', '-map', '0:a:0',
    '-ac', '1', '-ar', String(sampleRate), '-c:a', 'pcm_s16le', '{{output:out}}'
  ];
}

// Error codes that mean the input itself is bad (reject the upload), as opposed to
// a fleet problem (503). These come from fffleet when ffprobe/ffmpeg exit non-zero.
export const CORRUPT_ERROR_CODES = Object.freeze(['FFPROBE_EXIT', 'FFMPEG_EXIT', 'FFPROBE_OUTPUT', 'OUTPUT_MISSING']);

const STDERR_TAIL_CAP = 8 * 1024;

function base(id, purpose, requires, extra) {
  return { id, kind: 'batch', class: 'default', requires, labels: { purpose }, ...extra };
}

export function buildProbeSpec({ id, inputUri, requires }) {
  return base(id, 'audio-probe', requires, {
    type: 'ffprobe',
    inputs: [{ name: 'in', uri: inputUri }],
    ffprobe: { show: ['format', 'streams'] },
    timeoutMs: 120_000
  });
}

export function buildDecodeSpec({ id, inputUri, requires }) {
  return base(id, 'audio-decode', requires, {
    inputs: [{ name: 'in', uri: inputUri }],
    ffmpeg: { args: DECODE_ARGS },
    timeoutMs: 300_000
  });
}

export function buildAnalysisSpec({ id, inputUri, requires, durationMs }) {
  return base(id, 'audio-metrics', requires, {
    inputs: [{ name: 'in', uri: inputUri }],
    ffmpeg: { args: ANALYSIS_ARGS, ...(durationMs ? { durationMs } : {}) },
    timeoutMs: 300_000
  });
}

export function buildNormaliseSpec({ id, inputUri, outputUri, requires, durationMs, sampleRate = DEFAULT_NORMALISE_SAMPLE_RATE }) {
  return base(id, 'audio-normalise', requires, {
    inputs: [{ name: 'in', uri: inputUri }],
    outputs: [{ name: 'out', uri: outputUri, contentType: 'audio/wav' }],
    ffmpeg: { args: normaliseArgsFor(sampleRate), ...(durationMs ? { durationMs } : {}) },
    timeoutMs: 300_000
  });
}

export class MediaRejectError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MediaRejectError';
    this.status = 400;
  }
}

const CHANNEL_NAMES = { mono: 1, stereo: 2, '2.1': 3, '5.1': 6, '7.1': 8 };

/**
 * Reads the ffprobe JSON (the inline output's data) into the properties we store.
 * Throws MediaRejectError when there is no usable audio stream or duration.
 */
export function parseProbeData(data) {
  const durationSec = Number(data?.format?.duration);
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    throw new MediaRejectError('Could not determine the audio duration of the upload');
  }
  const stream = (data.streams || []).find((s) => s.codec_type === 'audio');
  if (!stream) {
    throw new MediaRejectError('Uploaded file has no readable audio stream');
  }
  const channels = Number.isInteger(stream.channels)
    ? stream.channels
    : (CHANNEL_NAMES[stream.channel_layout] ?? null);
  return {
    durationSec,
    codec: stream.codec_name ?? null,
    sampleRate: stream.sample_rate ? Number(stream.sample_rate) : null,
    channels
  };
}

/**
 * Parses silencedetect + ebur128 summary output into quality metrics.
 * `truncated` is true when the stderr tail was at its cap and may have lost lines.
 * `clipping.suspected` is a heuristic: true peak at or above -0.1 dBFS.
 */
export function parseAnalysis(stderr, durationSec) {
  const text = String(stderr || '');
  const starts = [...text.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...text.matchAll(/silence_end: (-?[\d.]+) \| silence_duration: ([\d.]+)/g)];

  let silenceSec = 0;
  for (const m of ends) silenceSec += Number(m[2]);
  // A silence still open at end of file has a start but no end: count it to the end.
  if (starts.length > ends.length && durationSec) {
    silenceSec += Math.max(0, durationSec - starts[starts.length - 1]);
  }

  const lastMatch = (re) => {
    const all = [...text.matchAll(re)];
    return all.length ? Number(all[all.length - 1][1]) : null;
  };
  const integratedLufs = lastMatch(/\bI:\s+(-?[\d.]+) LUFS/g);
  const truePeakDb = lastMatch(/Peak:\s+(-?[\d.]+) dBFS/g);
  const loudnessRangeLu = lastMatch(/LRA:\s+(-?[\d.]+) LU/g);

  return {
    silenceRatio: durationSec ? Math.min(1, silenceSec / durationSec) : null,
    silenceSegments: ends.length,
    integratedLufs,
    loudnessRangeLu,
    truePeakDb,
    truncated: text.length >= STDERR_TAIL_CAP - 64,
    clipping: {
      suspected: truePeakDb !== null && truePeakDb >= -0.1,
      method: 'true-peak-heuristic'
    }
  };
}
