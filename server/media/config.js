// Work-backend toggle for the optional fffleet media jobs.
//
// WORK_BACKEND=local (default) keeps today's behaviour exactly: no ffmpeg jobs,
// the client-supplied duration is trusted, nothing is analysed or normalised.
// WORK_BACKEND=fleet sends verification, metrics and normalisation to fffleet.
//
// Voice recordings are personal data, so fleet mode fails closed: it refuses to
// start unless FLEET_REQUIRES names the placement constraint that keeps jobs on
// the parish's own EU workers. That list is added to every job's `requires`.

export const WORK_BACKENDS = Object.freeze(['local', 'fleet']);

function splitList(value) {
  return (value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Reads and validates the media configuration from the environment.
 * Throws a descriptive Error on any problem; never logs secret values.
 */
export function readMediaConfig(env = process.env) {
  const backend = (env.WORK_BACKEND || 'local').trim();
  if (!WORK_BACKENDS.includes(backend)) {
    throw new Error(`WORK_BACKEND must be one of: ${WORK_BACKENDS.join(', ')} (got "${backend}")`);
  }

  const config = {
    backend,
    fleetUrl: (env.FLEET_URL || '').trim(),
    clientId: (env.FLEET_CLIENT_ID || '').trim(),
    clientSecret: env.FLEET_CLIENT_SECRET || '',
    requires: splitList(env.FLEET_REQUIRES),
    uploadsCapability: (env.FLEET_UPLOADS_CAPABILITY || 'mount:/uploads').trim(),
    storageDriver: env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
    s3Bucket: env.S3_BUCKET || ''
  };

  if (backend === 'fleet') {
    const missing = [];
    if (!config.fleetUrl) missing.push('FLEET_URL');
    if (!config.clientId) missing.push('FLEET_CLIENT_ID');
    if (!config.clientSecret) missing.push('FLEET_CLIENT_SECRET');
    if (config.requires.length === 0) missing.push('FLEET_REQUIRES (placement on EU workers; fail-closed)');
    if (missing.length) {
      throw new Error(`WORK_BACKEND=fleet needs: ${missing.join(', ')}`);
    }
  }

  return config;
}

/** Called once at server start so misconfiguration fails loudly, not on the first upload. */
export function assertMediaConfig(env = process.env) {
  return readMediaConfig(env);
}
