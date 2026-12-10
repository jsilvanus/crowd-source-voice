// Runtime for the fleet media jobs: owns the fffleet client, maps stored keys to
// URIs the workers can read and write, and runs one spec to completion.
//
// Local mode returns null from getMediaRuntime(): the route then behaves exactly
// as before this module existed.

import { pathToFileURL } from 'url';
import { readMediaConfig } from './config.js';
import { resolveUploadPath } from '../utils/storage.js';

let runtimeOverride;   // tests inject a runtime with setMediaRuntime()
let runtimePromise;

/**
 * Builds the URI for a stored key and the placement it needs on a worker.
 * local: file:// path (workers must mount the uploads folder at the capability)
 * s3:    s3:// URI (workers need the scheme:s3 capability and credentials)
 */
export function mediaLocation(runtime, storageKey) {
  if (runtime.storageDriver === 's3') {
    if (!runtime.s3Bucket) throw new Error('S3_BUCKET must be set for fleet media jobs');
    return { uri: `s3://${runtime.s3Bucket}/${storageKey}`, requires: ['scheme:s3'] };
  }
  const abs = resolveUploadPath(storageKey);
  if (!abs) throw new Error('Invalid storage key for fleet media job');
  const requires = runtime.uploadsCapability ? [runtime.uploadsCapability] : [];
  return { uri: pathToFileURL(abs).href, requires };
}

/** Requirements every job carries: the EU placement plus the storage access. */
export function jobRequires(runtime, extra = []) {
  return [...new Set([...runtime.requires, ...extra])];
}

/**
 * Submits a spec and waits for its final snapshot.
 * @returns {Promise<{ ok: boolean, state: string, exitCode: number|null, stderr: string, error: object|null }>}
 */
export async function runSpec(runtime, spec) {
  const handle = await runtime.fleet.submit(spec);
  const final = await handle.done;
  return {
    ok: final.state === 'succeeded' && final.exitCode === 0,
    state: final.state,
    exitCode: final.exitCode ?? null,
    stderr: final.stderrTail || '',
    outputs: final.outputs || [],
    error: final.error || null
  };
}

/** Builds a runtime from a validated config. Imports fffleet lazily. */
export async function createMediaRuntime(config, { fleet } = {}) {
  let client = fleet;
  if (!client) {
    const { createFleet } = await import('fffleet');
    // fallback 'none': EU voice data never silently runs somewhere else.
    client = createFleet({
      url: config.fleetUrl,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      fallback: 'none'
    });
  }
  return {
    backend: 'fleet',
    fleet: client,
    requires: config.requires,
    uploadsCapability: config.uploadsCapability,
    storageDriver: config.storageDriver,
    s3Bucket: config.s3Bucket
  };
}

/**
 * Returns the media runtime for this process, or null in local mode.
 * Test code may install one with setMediaRuntime().
 */
export async function getMediaRuntime(env = process.env) {
  if (runtimeOverride !== undefined) return runtimeOverride;
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const config = readMediaConfig(env);
      if (config.backend === 'local') return null;
      return createMediaRuntime(config);
    })();
    // Do not cache a failed start-up: the next call retries and reports the error.
    runtimePromise.catch(() => { runtimePromise = undefined; });
  }
  return runtimePromise;
}

export function setMediaRuntime(runtime) {
  runtimeOverride = runtime;
}

export function resetMediaRuntimeForTests() {
  runtimeOverride = undefined;
  runtimePromise = undefined;
}
