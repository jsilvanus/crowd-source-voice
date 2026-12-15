// The fleet media pipeline for crowd-source-voice:
//   verifyUpload  — synchronous, on upload: ffprobe-style decode check, real duration
//   analyseUpload — background, after the recording row exists: loudness/silence/clipping
//                   metrics and a 16 kHz mono normalised copy
// Only used when WORK_BACKEND=fleet (see routes/recording.js).

import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { resolveUploadPath } from '../utils/storage.js';
import logger from '../utils/logger.js';
import {
  buildProbeSpec,
  buildDecodeSpec,
  buildAnalysisSpec,
  buildNormaliseSpec,
  parseProbeData,
  parseAnalysis,
  CORRUPT_ERROR_CODES,
  MediaRejectError
} from './specs.js';
import { mediaLocation, jobRequires, runSpec } from './runtime.js';

function jobIdFor(prefix, storageKey) {
  const base = path.posix.basename(storageKey, path.posix.extname(storageKey));
  return `cs-${prefix}-${base}`.replace(/[^A-Za-z0-9._:-]/g, '-').slice(0, 128);
}

function fleetFailure(message) {
  const err = new Error(message);
  err.status = 503;
  return err;
}

/**
 * Runs one verification job. A job that failed because the input is bad rejects
 * the upload; anything else (lost worker, timeout, unreachable fleet) is a 503.
 */
async function runVerification(runtime, spec, label) {
  let result;
  try {
    result = await runSpec(runtime, spec);
  } catch (err) {
    throw fleetFailure(`Audio verification is unavailable (${label}): ${err.message}`);
  }
  if (result.ok) return result;
  if (result.error && CORRUPT_ERROR_CODES.includes(result.error.code)) {
    throw new MediaRejectError('Uploaded audio could not be decoded (corrupt or unsupported file)');
  }
  throw fleetFailure(`Audio verification did not complete (${label})`);
}

/**
 * Verifies an uploaded file and returns its real properties: duration, codec,
 * sample rate and channels from ffprobe, plus a full decode pass to catch damage.
 * Throws MediaRejectError (400) for bad input, or a 503 error when the fleet
 * cannot run the job. There is no silent fallback to local processing.
 */
export async function verifyUpload(runtime, storageKey) {
  const { uri, requires } = mediaLocation(runtime, storageKey);
  const placement = jobRequires(runtime, requires);
  const probeResult = await runVerification(runtime, buildProbeSpec({
    id: jobIdFor('probe', storageKey), inputUri: uri, requires: placement
  }), 'probe');
  const data = probeResult.outputs?.[0]?.data;
  const props = parseProbeData(data);
  await runVerification(runtime, buildDecodeSpec({
    id: jobIdFor('decode', storageKey), inputUri: uri, requires: placement
  }), 'decode');
  return props;
}

/**
 * Computes metrics and writes the normalised copy. Returns what to store on the
 * recording row. Throws on fleet or job failure; the caller logs and moves on.
 */
export async function analyseUpload(runtime, storageKey, durationSec, { sampleRate = 16000 } = {}) {
  const input = mediaLocation(runtime, storageKey);
  const durationMs = durationSec ? Math.round(durationSec * 1000) : undefined;

  const metricsResult = await runSpec(runtime, buildAnalysisSpec({
    id: jobIdFor('metrics', storageKey),
    inputUri: input.uri,
    requires: jobRequires(runtime, input.requires),
    durationMs
  }));
  if (!metricsResult.ok) throw new Error('Audio metrics job failed');
  const metrics = parseAnalysis(metricsResult.stderr, durationSec);

  const normKey = `audio/normalised/${randomUUID()}.wav`;
  const output = mediaLocation(runtime, normKey);
  if (runtime.storageDriver !== 's3') {
    await fs.mkdir(path.dirname(resolveUploadPath(normKey)), { recursive: true });
  }
  const normResult = await runSpec(runtime, buildNormaliseSpec({
    id: jobIdFor('norm', storageKey),
    inputUri: input.uri,
    outputUri: output.uri,
    requires: jobRequires(runtime, input.requires),
    durationMs,
    sampleRate
  }));
  if (!normResult.ok) throw new Error('Normalisation job failed');

  return { metrics, normalisedKey: normKey };
}

/** Fire-and-forget wrapper: logs IDs and errors only, never audio content or emails. */
export function scheduleAnalysis(runtime, recordingId, storageKey, durationSec, db, { sampleRate = 16000 } = {}) {
  setImmediate(async () => {
    try {
      const { metrics, normalisedKey } = await analyseUpload(runtime, storageKey, durationSec, { sampleRate });
      await db(
        'UPDATE recordings SET audio_metrics = $2, normalised_path = $3 WHERE id = $1',
        [recordingId, JSON.stringify(metrics), normalisedKey]
      );
      logger.info({ recordingId }, 'Recording analysed');
    } catch (err) {
      logger.error({ recordingId, err: err.message }, 'Recording analysis failed');
    }
  });
}

export { MediaRejectError };
