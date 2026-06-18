/**
 * Browser-safe database backend support for a3t.
 *
 * This module intentionally avoids MongoDB-specific classes and strings so the
 * browser bundle stays clean. It only provides the generic backend dispatching
 * that the browser entry needs.
 */

let dbBackend = null;

/**
 * Set the database backend.
 * The backend can be any object that implements findAsset(query).
 */
function setDbBackend(backend) {
  dbBackend = backend;
}

/**
 * Get the current database backend.
 */
function getDbBackend() {
  return dbBackend;
}

/**
 * Query the configured backend through the a3t hierarchy.
 */
async function queryDatabase(queries) {
  if (!dbBackend || typeof dbBackend.findAsset !== 'function') {
    return null;
  }

  for (const query of queries) {
    try {
      const result = await dbBackend.findAsset(query);
      if (result !== null && result !== undefined) {
        return result;
      }
    } catch (error) {
      console.warn('a3t: Database query error:', error.message);
    }
  }

  return null;
}

/**
 * Write an asset to the current database backend.
 */
async function writeToDatabase(query, value) {
  if (!dbBackend || typeof dbBackend.writeAsset !== 'function') {
    throw new Error('a3t: current DB backend does not support writeAsset');
  }
  await dbBackend.writeAsset(query, value);
}

/**
 * Delete an asset from the current database backend.
 */
async function deleteFromDatabase(query) {
  if (!dbBackend || typeof dbBackend.deleteAsset !== 'function') {
    throw new Error('a3t: current DB backend does not support deleteAsset');
  }
  await dbBackend.deleteAsset(query);
}

module.exports = {
  setDbBackend,
  getDbBackend,
  queryDatabase,
  writeToDatabase,
  deleteFromDatabase,
};