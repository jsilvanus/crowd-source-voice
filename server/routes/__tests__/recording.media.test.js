// Route test for WORK_BACKEND=fleet: the server-side probe replaces the client
// duration, and a corrupt file is rejected with 400 and removed.
import { jest } from '@jest/globals';
import fs from 'fs/promises';
import path from 'path';
import express from 'express';
import multer from 'multer';
import request from 'supertest';
import { fileURLToPath } from 'url';

process.env.STORAGE_DRIVER = 'local';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

jest.unstable_mockModule('../../db/index.js', () => ({
  query: jest.fn()
}));

const { query } = await import('../../db/index.js');
const { generateToken } = await import('../../middleware/auth.js');
const { setMediaRuntime, resetMediaRuntimeForTests } = await import('../../media/runtime.js');
const { default: recordingRoutes } = await import('../recording.js');

const UPLOADS_ROOT = fileURLToPath(new URL('../../../uploads', import.meta.url));
const AUDIO_DIR = path.join(UPLOADS_ROOT, 'audio');

const PROBE_JSON = {
  format: { duration: '2.000000' },
  streams: [{ codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 2 }]
};

// Fake fleet. Probe jobs return ffprobe JSON inline; `corrupt` makes the probe fail
// the way fffleet reports a bad input (FFPROBE_EXIT).
function fakeFleet({ corrupt = false } = {}) {
  return {
    submit: jest.fn(async (spec) => {
      if (spec.type === 'ffprobe') {
        const final = corrupt
          ? { state: 'failed', exitCode: 1, stderrTail: null, outputs: [], error: { code: 'FFPROBE_EXIT', message: 'ffprobe exited with code 1' } }
          : { state: 'succeeded', exitCode: 0, stderrTail: null, outputs: [{ name: 'probe', uri: 'inline:', data: PROBE_JSON }], error: null };
        return { done: Promise.resolve(final) };
      }
      return { done: Promise.resolve({ state: 'succeeded', exitCode: 0, stderrTail: '', outputs: [], error: null }) };
    })
  };
}

const buildApp = () => {
  const app = express();
  app.use('/api/recording', recordingRoutes);
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
  });
  return app;
};

const user = { id: 1, email: 'singer@example.com', role: 'user', terms_accepted_at: null, recording_consent_at: null };
const token = generateToken(user.id);
const WAV_BYTES = Buffer.concat([Buffer.from('RIFF', 'ascii'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WAVE', 'ascii'), Buffer.from('fmt sample data......', 'ascii')]);

beforeEach(() => {
  jest.clearAllMocks();
  resetMediaRuntimeForTests();
  query.mockImplementation(async (sql) => {
    if (sql.includes('FROM users WHERE id')) return { rows: [user] };
    if (sql.includes('FROM prompts')) return { rows: [{ id: 42, type: 'text' }] };
    if (sql.startsWith('SELECT id FROM recordings')) return { rows: [] };
    if (sql.startsWith('INSERT INTO recordings')) return { rows: [{ id: 7, prompt_id: 42, file_path: 'x', duration: 2 }] };
    return { rows: [] };
  });
});

afterEach(() => resetMediaRuntimeForTests());

describe('POST /api/recording with WORK_BACKEND=fleet', () => {
  test('uses the probed duration, not the client value', async () => {
    const fleet = fakeFleet();
    setMediaRuntime({ backend: 'fleet', fleet, requires: ['region:eu'], uploadsCapability: '', storageDriver: 'local' });

    const res = await request(buildApp())
      .post('/api/recording')
      .set('Authorization', `Bearer ${token}`)
      .field('prompt_id', '42')
      .field('duration', '999')
      .attach('audio', WAV_BYTES, { filename: 'a.wav', contentType: 'audio/wav' });

    expect(res.status).toBe(201);
    const insert = query.mock.calls.find(([sql]) => sql.startsWith('INSERT INTO recordings'));
    expect(insert[1][3]).toBe(2);
    const probeSpec = fleet.submit.mock.calls[0][0];
    expect(probeSpec.type).toBe('ffprobe');
    expect(probeSpec.requires).toEqual(['region:eu']);
  });

  test('rejects corrupt audio with 400 and removes the file', async () => {
    setMediaRuntime({ backend: 'fleet', fleet: fakeFleet({ corrupt: true }), requires: ['region:eu'], uploadsCapability: '', storageDriver: 'local' });
    const before = await fs.readdir(AUDIO_DIR).catch(() => []);

    const res = await request(buildApp())
      .post('/api/recording')
      .set('Authorization', `Bearer ${token}`)
      .field('prompt_id', '42')
      .attach('audio', WAV_BYTES, { filename: 'bad.wav', contentType: 'audio/wav' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/could not be decoded/);
    expect(query.mock.calls.some(([sql]) => sql.startsWith('INSERT INTO recordings'))).toBe(false);
    const after = await fs.readdir(AUDIO_DIR).catch(() => []);
    expect(after.length).toBe(before.length);
  });
});
