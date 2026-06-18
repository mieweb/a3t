/**
 * Filesystem backend for a3t
 * Supports Node.js fs/promises and Meteor Assets API
 */

const { logBackend } = require('./logging');

let fsBackend = null;
let assetsRootPath = 'assets';

function getNodeFsModules() {
  return {
    fs: require('fs').promises,
    path: require('path'),
  };
}

function getFetchImplementation() {
  if (typeof fetch !== 'function') {
    throw new Error('Fetch API is not available');
  }

  return fetch;
}

/**
 * Default Node.js filesystem backend
 */
class NodeFsBackend {
  constructor(rootPath = 'assets') {
    this.rootPath = rootPath;
  }
  
  async readAsset(key) {
    try {
      const { fs, path } = getNodeFsModules();
      const fullPath = path.join(this.rootPath, key);
      
      // Security check: ensure the resolved path is within the root directory
      const resolvedPath = path.resolve(fullPath);
      const resolvedRoot = path.resolve(this.rootPath);
      
      if (!resolvedPath.startsWith(resolvedRoot + path.sep) && resolvedPath !== resolvedRoot) {
        throw new Error('Path traversal not allowed');
      }
      
      const content = await fs.readFile(fullPath, 'utf8');
      logBackend('node-fs', 'readAsset', key, true);
      return content;
    } catch (error) {
      const success = false;
      if (error.code === 'ENOENT') {
        logBackend('node-fs', 'readAsset', key, success);
        return null; // File not found
      }
      logBackend('node-fs', 'readAsset', key, success, error);
      return null;
    }
  }
  
  async readBinaryAsset(key) {
    try {
      const { fs, path } = getNodeFsModules();
      const fullPath = path.join(this.rootPath, key);
      
      // Security check: ensure the resolved path is within the root directory
      const resolvedPath = path.resolve(fullPath);
      const resolvedRoot = path.resolve(this.rootPath);
      
      if (!resolvedPath.startsWith(resolvedRoot + path.sep) && resolvedPath !== resolvedRoot) {
        throw new Error('Path traversal not allowed');
      }
      
      const buffer = await fs.readFile(fullPath);
      logBackend('node-fs', 'readBinaryAsset', key, true);
      return buffer;
    } catch (error) {
      const success = false;
      if (error.code === 'ENOENT') {
        logBackend('node-fs', 'readBinaryAsset', key, success);
        return null; // File not found
      }
      logBackend('node-fs', 'readBinaryAsset', key, success, error);
      return null;
    }
  }
}

/**
 * Meteor Assets backend
 */
class MeteorAssetsBackend {
  async readAsset(key) {
    try {
      // Check if we're in Meteor environment
      if (typeof Assets === 'undefined') {
        return null;
      }
      
      const content = Assets.getText(key);
      logBackend('meteor-assets', 'readAsset', key, true);
      return content;
    } catch (error) {
      logBackend('meteor-assets', 'readAsset', key, false, error);
      return null; // Asset not found or error
    }
  }
  
  async readBinaryAsset(key) {
    try {
      // Check if we're in Meteor environment
      if (typeof Assets === 'undefined') {
        return null;
      }
      
      const buffer = Assets.getBinary(key);
      logBackend('meteor-assets', 'readBinaryAsset', key, true);
      return buffer;
    } catch (error) {
      logBackend('meteor-assets', 'readBinaryAsset', key, false, error);
      return null; // Asset not found or error
    }
  }
}

/**
 * HTTP backend for remote or bundled assets
 */
class HttpBackend {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  async readAsset(key) {
    try {
      const fetchImpl = getFetchImplementation();
      const url = new URL(key, this.baseUrl);
      const response = await fetchImpl(url.toString());

      if (!response.ok) {
        logBackend('http', 'readAsset', key, false, new Error(`HTTP ${response.status}`));
        return null;
      }

      const content = await response.text();
      logBackend('http', 'readAsset', key, true);
      return content;
    } catch (error) {
      logBackend('http', 'readAsset', key, false, error);
      return null;
    }
  }

  async readBinaryAsset(key) {
    try {
      const fetchImpl = getFetchImplementation();
      const url = new URL(key, this.baseUrl);
      const response = await fetchImpl(url.toString());

      if (!response.ok) {
        logBackend('http', 'readBinaryAsset', key, false, new Error(`HTTP ${response.status}`));
        return null;
      }

      const buffer = await response.arrayBuffer();
      logBackend('http', 'readBinaryAsset', key, true);
      return Buffer.from(buffer);
    } catch (error) {
      logBackend('http', 'readBinaryAsset', key, false, error);
      return null;
    }
  }
}

/**
 * Set custom filesystem backend
 * @param {Object} backend - Filesystem backend with readAsset(key) and readBinaryAsset(key) methods
 */
function setFsBackend(backend) {
  fsBackend = backend;
}

/**
 * Set Node.js filesystem backend with custom root path
 * @param {string} rootPath - Root path for assets (default: 'assets')
 */
function setNodeFsBackend(rootPath = 'assets') {
  assetsRootPath = rootPath;
  fsBackend = new NodeFsBackend(rootPath);
}

/**
 * Set Meteor Assets backend
 */
function setMeteorAssetsBackend() {
  fsBackend = new MeteorAssetsBackend();
}

/**
 * Set HTTP backend
 * @param {string} baseUrl - Base URL for assets
 */
function setHttpFsBackend(baseUrl) {
  fsBackend = new HttpBackend(baseUrl);
}

/**
 * Auto-detect and set appropriate filesystem backend
 */
function autoDetectFsBackend() {
  if (typeof Assets !== 'undefined') {
    // Meteor environment detected
    setMeteorAssetsBackend();
  } else {
    // Node.js environment
    setNodeFsBackend();
  }
}

/**
 * Read asset from filesystem
 * @param {string} key - Asset key (file path)
 * @param {boolean} binary - Whether to read as binary (default: false for text)
 * @returns {Promise<string|Buffer|null>} Asset content or null if not found
 */
async function readFromFilesystem(key, binary = false) {
  if (!fsBackend) {
    autoDetectFsBackend();
  }
  
  try {
    if (binary) {
      return await fsBackend.readBinaryAsset(key);
    } else {
      return await fsBackend.readAsset(key);
    }
  } catch (error) {
    console.warn('a3t: Filesystem backend error:', error.message);
    return null;
  }
}

/**
 * Get current filesystem backend
 * @returns {Object|null} Current filesystem backend
 */
function getFsBackend() {
  return fsBackend;
}

module.exports = {
  NodeFsBackend,
  MeteorAssetsBackend,
  HttpBackend,
  setFsBackend,
  setNodeFsBackend,
  setMeteorAssetsBackend,
  setHttpFsBackend,
  autoDetectFsBackend,
  readFromFilesystem,
  getFsBackend,
};