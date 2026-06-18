/**
 * Browser-safe asset resolver for a3t.
 *
 * Mirrors src/resolver.js but uses the browser-safe backend dispatch modules.
 */

const { getCacheKey, getDbQueryHierarchy } = require('./context.browser');
const { getCached, setCached } = require('./cache');
const { queryDatabase } = require('./db-backend.browser');
const { readFromFilesystem } = require('./fs-backend.browser');

/**
 * Resolve asset using the a3t hierarchy.
 */
async function resolveAsset(key, defaultValue = undefined, contextOverride = {}, binary = false) {
  const cacheKey = getCacheKey(key, contextOverride);

  const cached = getCached(cacheKey);
  if (cached !== undefined) {
    return cached.found ? cached.value : defaultValue;
  }

  try {
    const dbResult = await queryDatabase(getDbQueryHierarchy(key, contextOverride));
    if (dbResult !== null && dbResult !== undefined) {
      setCached(cacheKey, true, dbResult);
      return dbResult;
    }

    const fsResult = binary
      ? await readFromFilesystem(key, true)
      : await readFromFilesystem(key, false);

    if (fsResult !== null && fsResult !== undefined) {
      setCached(cacheKey, true, fsResult);
      return fsResult;
    }

    if (defaultValue !== undefined) {
      setCached(cacheKey, true, defaultValue);
      return defaultValue;
    }

    setCached(cacheKey, false, undefined);
    return undefined;
  } catch (error) {
    if (defaultValue !== undefined) {
      setCached(cacheKey, true, defaultValue);
      return defaultValue;
    }

    setCached(cacheKey, false, undefined);
    return undefined;
  }
}

async function resolveAssets(keys, defaults = {}, contextOverride = {}) {
  const entries = await Promise.all(
    keys.map(async (key) => [key, await resolveAsset(key, defaults[key], contextOverride)])
  );

  return Object.fromEntries(entries);
}

module.exports = {
  resolveAsset,
  resolveAssets,
};