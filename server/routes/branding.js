import express from 'express';
import { query } from '../db/index.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import {
  createUploadMiddleware,
  deleteStoredFile,
  resolveFileUrl,
  SAFE_IMAGE_EXTENSIONS
} from '../utils/storage.js';

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

const uploadLogo = createUploadMiddleware({
  subdir: 'branding',
  maxFileSize: MAX_LOGO_BYTES,
  extensionMap: SAFE_IMAGE_EXTENSIONS,
  fileFilter: (req, file, cb) => {
    if (Object.prototype.hasOwnProperty.call(SAFE_IMAGE_EXTENSIONS, file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid logo file type. Allowed: PNG, JPEG, WebP.'), false);
    }
  }
});

function isExternalOrRootUrl(value) {
  return /^(https?:\/\/|\/)/i.test(value);
}

async function readBrandingSettings() {
  const result = await query(
    "SELECT key, value FROM app_settings WHERE key IN ('app_name', 'logo_url')"
  );
  const map = Object.fromEntries(result.rows.map((r) => [r.key, r.value]));
  const appName = map.app_name || process.env.APP_TITLE || null;
  const rawLogo = map.logo_url || process.env.APP_LOGO_URL || null;

  let logoUrl = null;
  if (rawLogo) {
    logoUrl = isExternalOrRootUrl(rawLogo) ? rawLogo : await resolveFileUrl(rawLogo);
  }

  return { appName, logoUrl, rawLogo };
}

export const publicBrandingRouter = express.Router();

// GET /api/branding - Public branding settings (app name + logo URL)
publicBrandingRouter.get('/', async (req, res, next) => {
  try {
    const { appName, logoUrl } = await readBrandingSettings();
    res.json({ appName, logoUrl });
  } catch (error) {
    next(error);
  }
});

export const adminBrandingRouter = express.Router();
adminBrandingRouter.use(authenticate, requireAdmin);

// PUT /api/admin/branding - Update appName and/or logoUrl
adminBrandingRouter.put('/', async (req, res, next) => {
  try {
    const { appName, logoUrl } = req.body;

    if (appName !== undefined) {
      const trimmed = typeof appName === 'string' ? appName.trim() : '';
      if (trimmed.length > 100) {
        return res.status(400).json({ error: 'Application name must be 100 characters or fewer' });
      }
      if (trimmed) {
        await query(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES ('app_name', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [trimmed]
        );
      } else {
        await query("DELETE FROM app_settings WHERE key = 'app_name'");
      }
    }

    if (logoUrl !== undefined) {
      const trimmedLogo = typeof logoUrl === 'string' ? logoUrl.trim() : '';
      if (!trimmedLogo) {
        const existing = await query("SELECT value FROM app_settings WHERE key = 'logo_url'");
        const prev = existing.rows[0]?.value;
        await query("DELETE FROM app_settings WHERE key = 'logo_url'");
        if (prev && !isExternalOrRootUrl(prev)) {
          await deleteStoredFile(prev);
        }
      } else if (!isExternalOrRootUrl(trimmedLogo)) {
        return res.status(400).json({ error: 'Logo URL must start with https://, http://, or /' });
      } else {
        const existing = await query("SELECT value FROM app_settings WHERE key = 'logo_url'");
        const prev = existing.rows[0]?.value;
        await query(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES ('logo_url', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [trimmedLogo]
        );
        if (prev && prev !== trimmedLogo && !isExternalOrRootUrl(prev)) {
          await deleteStoredFile(prev);
        }
      }
    }

    const updated = await readBrandingSettings();
    res.json({ appName: updated.appName, logoUrl: updated.logoUrl });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/branding/logo - Upload a custom logo image (PNG/JPEG/WebP, <= 2 MB)
adminBrandingRouter.post('/logo', uploadLogo.single('logo'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No logo file uploaded' });
    }

    const existing = await query("SELECT value FROM app_settings WHERE key = 'logo_url'");
    const prev = existing.rows[0]?.value;

    await query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ('logo_url', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [req.file.storageKey]
    );

    if (prev && prev !== req.file.storageKey && !isExternalOrRootUrl(prev)) {
      await deleteStoredFile(prev);
    }

    const updated = await readBrandingSettings();
    res.json({ appName: updated.appName, logoUrl: updated.logoUrl });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/branding/logo - Remove custom logo
adminBrandingRouter.delete('/logo', async (req, res, next) => {
  try {
    const existing = await query("SELECT value FROM app_settings WHERE key = 'logo_url'");
    const prev = existing.rows[0]?.value;

    await query("DELETE FROM app_settings WHERE key = 'logo_url'");
    if (prev && !isExternalOrRootUrl(prev)) {
      await deleteStoredFile(prev);
    }

    const updated = await readBrandingSettings();
    res.json({ appName: updated.appName, logoUrl: updated.logoUrl });
  } catch (error) {
    next(error);
  }
});
