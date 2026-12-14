import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockQuery = jest.fn();
const mockDeleteStoredFile = jest.fn();
const mockResolveFileUrl = jest.fn(async (key) => `/uploads/${key}`);

jest.unstable_mockModule('../../db/index.js', () => ({
  query: mockQuery,
  withTransaction: jest.fn(),
  default: { query: mockQuery }
}));

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authenticate: (req, res, next) => {
    const role = req.headers['x-test-role'];
    if (!role) return res.status(401).json({ error: 'No token provided' });
    req.user = { id: 1, email: 'test@example.com', role };
    next();
  },
  requireAdmin: (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    next();
  }
}));

jest.unstable_mockModule('../../utils/storage.js', () => ({
  SAFE_IMAGE_EXTENSIONS: { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' },
  createUploadMiddleware: () => ({ single: () => (req, res, next) => next() }),
  deleteStoredFile: mockDeleteStoredFile,
  resolveFileUrl: mockResolveFileUrl
}));

const { publicBrandingRouter, adminBrandingRouter } = await import('../branding.js');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/branding', publicBrandingRouter);
  app.use('/api/admin/branding', adminBrandingRouter);
  return app;
}

describe('Branding routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/branding returns stored appName and resolved logoUrl', async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        { key: 'app_name', value: 'Raamatunluku' },
        { key: 'logo_url', value: 'branding/logo.png' }
      ]
    });

    const res = await request(buildApp()).get('/api/branding');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      appName: 'Raamatunluku',
      logoUrl: '/uploads/branding/logo.png'
    });
  });

  test('PUT /api/admin/branding requires admin', async () => {
    const res = await request(buildApp())
      .put('/api/admin/branding')
      .set('x-test-role', 'user')
      .send({ appName: 'Test' });

    expect(res.status).toBe(403);
  });

  test('PUT /api/admin/branding updates appName and validates logoUrl', async () => {
    const bad = await request(buildApp())
      .put('/api/admin/branding')
      .set('x-test-role', 'admin')
      .send({ logoUrl: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);

    mockQuery
      .mockResolvedValueOnce({ rows: [] }) // upsert app_name
      .mockResolvedValueOnce({
        rows: [{ key: 'app_name', value: 'Seurakunta Voice' }]
      });

    const ok = await request(buildApp())
      .put('/api/admin/branding')
      .set('x-test-role', 'admin')
      .send({ appName: 'Seurakunta Voice' });

    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ appName: 'Seurakunta Voice', logoUrl: null });
  });
});
