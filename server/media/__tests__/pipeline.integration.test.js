// Runs the real pipeline against real ffmpeg/ffprobe via fffleet's local runner
// (no orchestrator URL). Skipped when ffmpeg is not installed.
import { spawnSync } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { createFleet } from 'fffleet';
import { verifyUpload, analyseUpload } from '../pipeline.js';
import { resolveUploadPath } from '../../utils/storage.js';
import { MediaRejectError } from '../specs.js';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const d = hasFfmpeg ? describe : describe.skip;

d('fleet media pipeline (real ffmpeg, local runner)', () => {
  const fleet = createFleet({ fallback: 'none' });
  const runtime = { backend: 'fleet', fleet, requires: [], uploadsCapability: '', storageDriver: 'local' };
  const created = [];

  afterAll(async () => {
    for (const key of created) await fs.rm(resolveUploadPath(key), { force: true });
  });

  async function stageFixture(args, ext) {
    const key = `audio/test-${randomUUID()}${ext}`;
    const abs = resolveUploadPath(key);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    created.push(key);
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args(), '-y', abs]);
    if (r.status !== 0) throw new Error(`fixture generation failed: ${r.stderr}`);
    return key;
  }

  test('verifyUpload reports the real duration and format of a valid WAV', async () => {
    const key = await stageFixture(
      () => ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-ar', '48000', '-ac', '2'],
      '.wav'
    );
    const props = await verifyUpload(runtime, key);
    expect(props.durationSec).toBeCloseTo(2, 1);
    expect(props.sampleRate).toBe(48000);
    expect(props.channels).toBe(2);
  }, 60_000);

  test('verifyUpload rejects a file that is not audio', async () => {
    const key = `audio/test-${randomUUID()}.wav`;
    const abs = resolveUploadPath(key);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, Buffer.from('this is not audio at all, just text'));
    created.push(key);
    await expect(verifyUpload(runtime, key)).rejects.toBeInstanceOf(MediaRejectError);
  }, 60_000);

  test('analyseUpload gives silence and loudness metrics and a 16 kHz mono copy', async () => {
    const key = await stageFixture(
      () => ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono',
        '-filter_complex', '[0:a][1:a]concat=n=2:v=0:a=1', '-ar', '48000', '-t', '2'],
      '.wav'
    );
    const { metrics, normalisedKey } = await analyseUpload(runtime, key, 2);
    created.push(normalisedKey);
    expect(metrics.silenceSegments).toBeGreaterThanOrEqual(1);
    expect(metrics.silenceRatio).toBeGreaterThan(0.3);
    expect(metrics.integratedLufs).toEqual(expect.any(Number));

    const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate,channels',
      '-of', 'csv=p=0', resolveUploadPath(normalisedKey)], { encoding: 'utf8' });
    expect(probe.stdout.trim()).toBe('16000,1');
  }, 120_000);
});
