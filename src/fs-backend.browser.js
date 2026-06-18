/**
 * Browser-safe filesystem backend support for a3t.
 *
 * The browser entry only needs fetch-backed asset loading and custom backend
 * dispatch. It does not expose Node.js fs/path or Meteor integration.
 */

let fsBackend = null;

function getFetchImplementation() {
  if (typeof fetch !== 'function') {
    throw new Error('Fetch API is not available');
  }
  return fetch;
}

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
        return null;
      }

      return await response.text();
    } catch (error) {
      return null;
    }
  }

  async readBinaryAsset(key) {
    try {
      const fetchImpl = getFetchImplementation();
      const url = new URL(key, this.baseUrl);
      const response = await fetchImpl(url.toString());

      if (!response.ok) {
        return null;
      }

      const buffer = await response.arrayBuffer();
      return Buffer.from(buffer);
    } catch (error) {
      return null;
    }
  }
}

function setFsBackend(backend) {
  fsBackend = backend;
}

function setHttpFsBackend(baseUrl) {
  fsBackend = new HttpBackend(baseUrl);
}

function getFsBackend() {
  return fsBackend;
}

async function readFromFilesystem(key, binary = false) {
  if (!fsBackend) {
    return null;
  }

  try {
    if (binary) {
      return await fsBackend.readBinaryAsset(key);
    }

    return await fsBackend.readAsset(key);
  } catch (error) {
    console.warn('a3t: Filesystem backend error:', error.message);
    return null;
  }
}

module.exports = {
  HttpBackend,
  setFsBackend,
  setHttpFsBackend,
  getFsBackend,
  readFromFilesystem,
};