/**
 * Integration tests for the a3t write surface (a3t.set / a3t.remove)
 *
 * Exercises the full round-trip:
 *   set() → writeAsset → incrementNonce (clears cache) → get() re-resolves from DB
 *   remove() → deleteAsset → incrementNonce (clears cache) → get() falls back to default
 */

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const a3t = require('../src/index');
const { createMinimongoBackend } = require('../src/minimongo-backend');

function createMemoryCollection() {
  const docs = new Map();
  return {
    findOne(selector, options, success) {
      const match = [...docs.values()].find((doc) =>
        Object.entries(selector).every(([k, v]) => doc[k] === v)
      );
      success(match || null);
    },
    upsert(doc, base, success, error) {
      try { docs.set(doc._id, { ...doc }); success(doc); } catch (e) { error(e); }
    },
    remove(id, success, error) {
      try { docs.delete(id); success(); } catch (e) { error(e); }
    },
    seed(seedDocs, success) {
      for (const doc of seedDocs) { if (!docs.has(doc._id)) docs.set(doc._id, { ...doc }); }
      success();
    },
  };
}

test('Write Surface (set / remove)', async (t) => {
  await t.test('set() persists a value that get() can then read back', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    a3t.clearCache();
    a3t.init({ db: { backend }, fs: { backend: { readAsset: async () => null, readBinaryAsset: async () => null } } });
    a3t.setContext({});

    await a3t.set('perspectives/orders.json', [{ id: 'user-view', name: 'My View' }]);

    const result = await a3t.get('perspectives/orders.json', []);
    assert.equal(result.length, 1);
    assert.equal(result[0].name, 'My View');
  });

  await t.test('set() then get() reflects the latest value after nonce bump', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    a3t.clearCache();
    a3t.init({ db: { backend }, fs: { backend: { readAsset: async () => null, readBinaryAsset: async () => null } } });

    await a3t.set('config/theme.json', { color: 'blue' });
    let result = await a3t.get('config/theme.json', null);
    assert.deepEqual(result, { color: 'blue' });

    // Update the same key
    await a3t.set('config/theme.json', { color: 'red' });
    result = await a3t.get('config/theme.json', null);
    assert.deepEqual(result, { color: 'red' });
  });

  await t.test('remove() deletes a value so get() falls back to inline default', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    a3t.clearCache();
    a3t.init({ db: { backend }, fs: { backend: { readAsset: async () => null, readBinaryAsset: async () => null } } });

    await a3t.set('tmp/scratch.txt', 'scratch content');
    assert.equal(await a3t.get('tmp/scratch.txt'), 'scratch content');

    await a3t.remove('tmp/scratch.txt');

    const after = await a3t.get('tmp/scratch.txt', 'missing');
    assert.equal(after, 'missing');
  });

  await t.test('set() on read-only backend throws a meaningful error', async () => {
    const readOnlyBackend = {
      async findAsset() { return null; },
      // no writeAsset
    };

    a3t.clearCache();
    a3t.init({ db: { backend: readOnlyBackend }, fs: { backend: { readAsset: async () => null, readBinaryAsset: async () => null } } });

    await assert.rejects(
      () => a3t.set('any/key.txt', 'value'),
      /does not support writeAsset/
    );
  });

  await t.test('remove() on read-only backend throws a meaningful error', async () => {
    const readOnlyBackend = {
      async findAsset() { return null; },
    };

    a3t.clearCache();
    a3t.init({ db: { backend: readOnlyBackend }, fs: { backend: { readAsset: async () => null, readBinaryAsset: async () => null } } });

    await assert.rejects(
      () => a3t.remove('any/key.txt'),
      /does not support deleteAsset/
    );
  });

  await t.test('set() with context override scopes the write', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    a3t.clearCache();
    a3t.setContext({ workspace: null, language: null, system: null });
    a3t.init({ db: { backend }, fs: { backend: { readAsset: async () => null, readBinaryAsset: async () => null } } });

    // Write with workspace context
    await a3t.set('perspectives/orders.json', { name: 'Acme Orders' }, { workspace: 'acme' });

    // Global key should not exist
    const global = await a3t.get('perspectives/orders.json', null);
    assert.equal(global, null);

    // Workspace-scoped key should exist
    const scoped = await a3t.get('perspectives/orders.json', null, { workspace: 'acme' });
    assert.deepEqual(scoped, { name: 'Acme Orders' });
  });
});
