/**
 * a3t - Universal Asset Loader (Browser entry)
 *
 * This entry is safe to bundle with any browser bundler (Vite, webpack, Rollup, etc.).
 * It exposes the same API as the Node entry with two differences:
 *   - No Node.js fs / path / MongoDB / pino dependencies.
 *   - init() defaults to an HttpBackend (fetch) fs tier; no filesystem auto-detection.
 *
 * Typical setup:
 *   import a3t from 'a3t/browser';
 *   a3t.init({ fs: { httpBaseUrl: '/assets/' } });
 *   const config = await a3t.get('my/config.json', {});
 */

const { setA3tContext, getA3tContext } = require('./context.browser');
const { clearCache, getCacheStats } = require('./cache');
const { setDbBackend, getDbBackend, writeToDatabase, deleteFromDatabase } = require('./db-backend.browser');
const { setFsBackend, setHttpFsBackend, getFsBackend, HttpBackend } = require('./fs-backend.browser');
const { resolveAsset, resolveAssets } = require('./resolver.browser');
const { initLogging, getLogger } = require('./logging');

/**
 * Get an asset using the a3t hierarchical resolution
 */
async function get(key, defaultValue = undefined, contextOverride = {}) {
  return await resolveAsset(key, defaultValue, contextOverride);
}

/**
 * Get an asset (alias for i18n-style usage)
 */
async function __(key, defaultValue = undefined, contextOverride = {}) {
  return await get(key, defaultValue, contextOverride);
}

/**
 * Get a binary asset
 */
async function getBinary(key, defaultValue = undefined, contextOverride = {}) {
  return await resolveAsset(key, defaultValue, contextOverride, true);
}

/**
 * Get multiple assets concurrently
 */
async function getMultiple(keys, defaults = {}, contextOverride = {}) {
  return await resolveAssets(keys, defaults, contextOverride);
}

/**
 * Initialize a3t with configuration (browser variant).
 *
 * Unlike the Node entry, there is no fs auto-detection fallback: if config.fs
 * is omitted the fs tier is left empty so get() resolves DB → inline default.
 * Pass fs.httpBaseUrl to enable fetch-based asset loading.
 *
 * @param {Object} config
 * @param {Object} [config.db] - DB backend config: { backend }
 * @param {Object} [config.fs] - FS backend config: { httpBaseUrl?, backend? }
 * @param {Object} [config.context] - Initial a3t context
 * @param {Object} [config.logging] - { enabled?, pino? }
 */
function init(config = {}) {
  if (config.logging) {
    initLogging(config.logging);
  } else {
    initLogging({ enabled: true });
  }

  if (config.db && config.db.backend) {
    setDbBackend(config.db.backend);
  }

  if (config.fs) {
    if (config.fs.httpBaseUrl) {
      setHttpFsBackend(config.fs.httpBaseUrl);
    } else if (config.fs.backend) {
      setFsBackend(config.fs.backend);
    }
  }
  // No autoDetectFsBackend() — browser has no Node fs to fall back to.

  if (config.context) {
    setA3tContext(config.context);
  }
}

/**
 * Increment the nonce to invalidate all caches
 */
function incrementNonce() {
  const context = getA3tContext();
  const newNonce = context.nonce + 1;
  setA3tContext({ ...context, nonce: newNonce });
  clearCache();
  return newNonce;
}

/**
 * Write an asset to the DB backend, then invalidate the cache.
 * Requires the active DB backend to implement writeAsset(query, value).
 * @param {string} key - Asset key
 * @param {any} value - Value to persist
 * @param {Object} [contextOverride] - Optional context override
 * @returns {Promise<void>}
 */
async function set(key, value, contextOverride = {}) {
  const query = { ...contextOverride, key };
  await writeToDatabase(query, value);
  incrementNonce();
}

/**
 * Remove an asset from the DB backend, then invalidate the cache.
 * Requires the active DB backend to implement deleteAsset(query).
 * @param {string} key - Asset key
 * @param {Object} [contextOverride] - Optional context override
 * @returns {Promise<void>}
 */
async function remove(key, contextOverride = {}) {
  const query = { ...contextOverride, key };
  await deleteFromDatabase(query);
  incrementNonce();
}

const a3t = {
  // Core API
  get,
  __,
  getBinary,
  getMultiple,
  set,
  remove,

  // Configuration
  init,
  setContext: setA3tContext,
  getContext: getA3tContext,
  incrementNonce,

  // Backend configuration (browser-safe subset)
  setDbBackend,
  getDbBackend,
  setFsBackend,
  setHttpFsBackend,
  getFsBackend,

  // Backend classes for advanced use
  HttpBackend,

  // Cache management
  clearCache,
  getCacheStats,

  // Logging
  initLogging,
  getLogger,
};

module.exports = a3t;
