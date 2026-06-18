/**
 * Database backend for a3t
 * Default implementation uses MongoDB, but can be replaced with custom backend
 */

const { logBackend } = require('./logging');

let dbBackend = null;
let mongoClient = null;

/**
 * Default MongoDB backend implementation
 */
class MongoDbBackend {
  constructor(client, databaseName = 'a3t', collectionName = 'assets') {
    this.client = client;
    this.databaseName = databaseName;
    this.collectionName = collectionName;
  }
  
  async findAsset(query) {
    try {
      const db = this.client.db(this.databaseName);
      const collection = db.collection(this.collectionName);
      const result = await collection.findOne(query);
      const value = result ? result.value : null;
      logBackend('mongodb', 'findAsset', JSON.stringify(query), value !== null);
      return value;
    } catch (error) {
      logBackend('mongodb', 'findAsset', JSON.stringify(query), false, error);
      return null;
    }
  }
  
  async close() {
    if (this.client) {
      await this.client.close();
    }
  }
}

/**
 * Set the database backend
 * @param {Object} backend - Database backend implementation with findAsset(query) method
 */
function setDbBackend(backend) {
  dbBackend = backend;
}

/**
 * Set up MongoDB backend with connection
 * @param {Object} client - MongoDB client instance
 * @param {string} databaseName - Database name (default: 'a3t')
 * @param {string} collectionName - Collection name (default: 'assets')
 */
function setMongoDbBackend(client, databaseName, collectionName) {
  mongoClient = client;
  dbBackend = new MongoDbBackend(client, databaseName, collectionName);
}

/**
 * Write an asset to the database backend.
 * The backend must implement writeAsset(query, value).
 * @param {Object} query - Context + key descriptor (same shape as findAsset query)
 * @param {any} value - Value to persist
 * @returns {Promise<void>}
 */
async function writeToDatabase(query, value) {
  if (!dbBackend || typeof dbBackend.writeAsset !== 'function') {
    throw new Error('a3t: current DB backend does not support writeAsset');
  }
  await dbBackend.writeAsset(query, value);
}

/**
 * Delete an asset from the database backend.
 * The backend must implement deleteAsset(query).
 * @param {Object} query - Context + key descriptor
 * @returns {Promise<void>}
 */
async function deleteFromDatabase(query) {
  if (!dbBackend || typeof dbBackend.deleteAsset !== 'function') {
    throw new Error('a3t: current DB backend does not support deleteAsset');
  }
  await dbBackend.deleteAsset(query);
}

/**
 * Query database for asset using hierarchy
 * @param {Array} queries - Array of query objects in order of priority
 * @returns {Promise<any|null>} Asset value or null if not found
 */
async function queryDatabase(queries) {
  if (!dbBackend) {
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
      continue;
    }
  }
  
  return null;
}

/**
 * Get current database backend
 * @returns {Object|null} Current database backend
 */
function getDbBackend() {
  return dbBackend;
}

module.exports = {
  MongoDbBackend,
  setDbBackend,
  setMongoDbBackend,
  queryDatabase,
  writeToDatabase,
  deleteFromDatabase,
  getDbBackend,
};