// Load .env before any other module reads process.env at import time
// (e.g. JWT_SECRET in middleware/auth.js)
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import pinoHttp from 'pino-http';

import authRoutes from './routes/auth.js';
import corpusRoutes from './routes/corpus.js';
import promptRoutes from './routes/prompt.js';
import recordingRoutes from './routes/recording.js';
import validationRoutes from './routes/validation.js';
import userRoutes from './routes/user.js';
import exportRoutes from './routes/export.js';
import adminRoutes from './routes/admin.js';
import { getDiskSpaceStatus } from './middleware/diskSpace.js';
import { authenticate, requireAdmin } from './middleware/auth.js';
import logger from './utils/logger.js';
import metricsRegister from './utils/metrics.js';
import { metricsMiddleware } from './middleware/metrics.js';
import { assertMediaConfig } from './media/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Fail loudly at start-up on a bad WORK_BACKEND / fleet configuration
assertMediaConfig();

if (!process.env.SPEAKER_ID_SALT) {
  logger.warn('SPEAKER_ID_SALT is not set — exported speaker_id values will be derived from email hashes without a secret salt, which weakens the anonymization guarantee. Set SPEAKER_ID_SALT in production.');
}

// Request logging. Only method/url/status/duration and the authenticated
// user's id (never email/headers/body) are logged — see utils/logger.js.
app.use(pinoHttp({
  logger,
  serializers: {
    req: (req) => ({ method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode })
  },
  customProps: (req) => (req.user ? { userId: req.user.id } : {})
}));

app.use(metricsMiddleware);

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded audio files. nosniff stops a browser from executing a
// stored upload as HTML/JS based on content sniffing if its extension or
// declared Content-Type is ever wrong (defense in depth alongside the
// upload-time extension/content checks in utils/storage.js and routes/recording.js).
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/corpus', corpusRoutes);
app.use('/api/prompt', promptRoutes);
app.use('/api/recording', recordingRoutes);
app.use('/api/validation', validationRoutes);
app.use('/api/me', userRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Disk space status (admin only)
app.get('/api/disk-space', authenticate, requireAdmin, getDiskSpaceStatus);

// Prometheus metrics. Unauthenticated (scrapers don't carry a JWT) — keep
// this endpoint off any public router; expose it only on an internal
// network/Traefik entrypoint reachable by Prometheus.
app.get('/metrics', async (req, res, next) => {
  try {
    res.set('Content-Type', metricsRegister.contentType);
    res.send(await metricsRegister.metrics());
  } catch (error) {
    next(error);
  }
});

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/dist')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/dist/index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  (req.log || logger).error({ err });

  // Upload errors are client errors, not server errors
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.message, code: err.code });
  }
  if (err.message && err.message.startsWith('Invalid file type')) {
    return res.status(400).json({ error: err.message });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

export default app;
