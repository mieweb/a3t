/**
 * a3t minimongo backend adapter
 *
 * Provides a read+write DbBackend implementation backed by a minimongo collection.
 * Works with any minimongo collection: MemoryDb, LocalStorageDb, IndexedDb.
 *
 * Usage:
 *   import a3t from 'a3t/browser';
 *   import { createMinimongoBackend } from 'a3t/minimongo';
 *   import { MemoryDb } from 'minimongo';
 *
 *   const db = new MemoryDb();
 *   db.addCollection('assets');
 *   const backend = createMinimongoBackend(db.assets);
 *
 *   // Seed shipped/default assets (idempotent — never overwrites user edits)
 *   await backend.seedDefaults([
 *     { key: 'perspectives/orders.json', value: { id: 'default', name: 'Default' } },
 *   ]);
 *
 *   a3t.init({ db: { backend } });
 *   const persp = await a3t.get('perspectives/orders.json', []);
 *
 *   // Persist a user-created asset (write surface)
 *   await backend.writeAsset({ key: 'perspectives/orders.json' }, userPerspective);
 *   a3t.incrementNonce(); // bust the cache so next get() re-resolves
 */

'use strict';

/**
 * Derive a deterministic _id from the query fields so upsert is idempotent.
 * Uses JSON.stringify with sorted keys for stability.
 */
function queryToId(query) {
  const sorted = Object.keys(query)
    .sort()
    .reduce((acc, k) => { acc[k] = query[k]; return acc; }, {});
  return JSON.stringify(sorted);
}

/**
 * Build a stable signature for the exact context shape of a query.
 * This prevents a global { key } lookup from matching a workspace-scoped row.
 */
function queryToScopeSignature(query) {
  const scope = {
    workspace: query.workspace ?? null,
    language: query.language ?? null,
    system: query.system ?? null,
    key: query.key,
  };
  return JSON.stringify(scope);
}

/**
 * Promisify a minimongo collection operation that uses (success, error) callbacks.
 */
function promisify(fn) {
  return new Promise((resolve, reject) => {
    try {
      fn(resolve, reject);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Create a minimongo-backed a3t DbBackend.
 *
 * @param {Object} collection - A minimongo collection instance (has find, findOne, upsert, remove, seed).
 * @returns {Object} An a3t-compatible DbBackend with read, write, and seedDefaults methods.
 */
function createMinimongoBackend(collection) {
  /**
   * findAsset — read side (used by a3t resolver).
   * Maps a3t query {workspace?,language?,system?,key} onto a minimongo selector.
   * Returns doc.value or null.
   */
  async function findAsset(query) {
    try {
      const selector = { _contextSignature: queryToScopeSignature(query) };
      const doc = await promisify((res, rej) =>
        collection.findOne(selector, {}, res, rej)
      );
      return doc != null ? doc.value : null;
    } catch (err) {
      console.warn('a3t minimongo: findAsset error', err);
      return null;
    }
  }

  /**
   * writeAsset — write side (used by a3t.set).
   * Upserts a document derived from the query + value.
   */
  async function writeAsset(query, value) {
    const _id = queryToId(query);
    const doc = { _id, _contextSignature: queryToScopeSignature(query), ...query, value };
    await promisify((res, rej) => collection.upsert(doc, null, res, rej));
  }

  /**
   * deleteAsset — write side (used by a3t.remove).
   */
  async function deleteAsset(query) {
    const _id = queryToId(query);
    await promisify((res, rej) => collection.remove(_id, res, rej));
  }

  /**
   * seedDefaults — idempotent insert of shipped/out-of-the-box assets.
   * Uses minimongo's seed() so existing user edits are never overwritten.
   *
   * @param {Array<{key: string, value: any, workspace?: string, language?: string, system?: string}>} defaults
   */
  async function seedDefaults(defaults) {
    const docs = defaults.map((entry) => {
      const query = {};
      if (entry.workspace != null) query.workspace = entry.workspace;
      if (entry.language  != null) query.language  = entry.language;
      if (entry.system    != null) query.system     = entry.system;
      query.key = entry.key;

      return {
        _id: queryToId(query),
        _contextSignature: queryToScopeSignature(query),
        ...query,
        value: entry.value,
      };
    });

    await promisify((res, rej) => collection.seed(docs, res, rej));
  }

  return { findAsset, writeAsset, deleteAsset, seedDefaults };
}

module.exports = { createMinimongoBackend };
