/**
 * Tests for the minimongo DbBackend adapter (a3t/minimongo)
 *
 * Uses an in-memory mock collection that mirrors the minimongo callback API
 * so the adapter can be validated without installing the minimongo package.
 */

const test = require('node:test');
const assert = require('node:assert');

const { createMinimongoBackend } = require('../src/minimongo-backend');

// ---------------------------------------------------------------------------
// Minimal in-memory collection that matches the minimongo callback API shape
// ---------------------------------------------------------------------------
function createMemoryCollection() {
  const docs = new Map();

  return {
    findOne(selector, options, success, error) {
      try {
        const match = [...docs.values()].find((doc) =>
          Object.entries(selector).every(([k, v]) => doc[k] === v)
        );
        success(match || null);
      } catch (err) {
        error(err);
      }
    },

    upsert(doc, base, success, error) {
      try {
        docs.set(doc._id, { ...doc });
        success(doc);
      } catch (err) {
        error(err);
      }
    },

    remove(id, success, error) {
      try {
        docs.delete(id);
        success();
      } catch (err) {
        error(err);
      }
    },

    seed(seedDocs, success, error) {
      try {
        for (const doc of seedDocs) {
          // seed is idempotent: do not overwrite if _id already exists
          if (!docs.has(doc._id)) {
            docs.set(doc._id, { ...doc });
          }
        }
        success();
      } catch (err) {
        error(err);
      }
    },

    // Test helper — direct read without going through the adapter
    _raw() {
      return [...docs.values()];
    },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test('Minimongo Backend Adapter', async (t) => {
  await t.test('findAsset returns null for empty collection', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    const result = await backend.findAsset({ key: 'perspectives/orders.json' });
    assert.equal(result, null);
  });

  await t.test('writeAsset upserts and findAsset reads back value', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    const value = { id: 'user-view', name: 'My View', config: { filters: {} } };
    await backend.writeAsset({ key: 'perspectives/orders.json' }, value);

    const result = await backend.findAsset({ key: 'perspectives/orders.json' });
    assert.deepEqual(result, value);
  });

  await t.test('writeAsset overwrites on repeated calls (idempotent upsert)', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    await backend.writeAsset({ key: 'config/app.json' }, { v: 1 });
    await backend.writeAsset({ key: 'config/app.json' }, { v: 2 });

    const result = await backend.findAsset({ key: 'config/app.json' });
    assert.deepEqual(result, { v: 2 });
  });

  await t.test('deleteAsset removes a previously written asset', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    await backend.writeAsset({ key: 'tmp/foo.txt' }, 'temporary');
    assert.equal(await backend.findAsset({ key: 'tmp/foo.txt' }), 'temporary');

    await backend.deleteAsset({ key: 'tmp/foo.txt' });
    assert.equal(await backend.findAsset({ key: 'tmp/foo.txt' }), null);
  });

  await t.test('seedDefaults inserts documents that are then findable', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    await backend.seedDefaults([
      { key: 'perspectives/sales.json', value: { id: 'sales', name: 'Sales' } },
      { key: 'perspectives/hr.json',    value: { id: 'hr',    name: 'HR'    } },
    ]);

    const sales = await backend.findAsset({ key: 'perspectives/sales.json' });
    assert.deepEqual(sales, { id: 'sales', name: 'Sales' });

    const hr = await backend.findAsset({ key: 'perspectives/hr.json' });
    assert.deepEqual(hr, { id: 'hr', name: 'HR' });
  });

  await t.test('seedDefaults never overwrites existing user edits', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    // User writes first
    await backend.writeAsset(
      { key: 'perspectives/orders.json' },
      { id: 'orders', name: 'My Orders (user-edited)' }
    );

    // Seed tries to install default for the same key
    await backend.seedDefaults([
      { key: 'perspectives/orders.json', value: { id: 'orders', name: 'Default Orders' } },
    ]);

    // User edit must survive
    const result = await backend.findAsset({ key: 'perspectives/orders.json' });
    assert.equal(result.name, 'My Orders (user-edited)');
  });

  await t.test('findAsset respects context-scoped queries (workspace + key)', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    // Global default
    await backend.writeAsset(
      { key: 'perspectives/orders.json' },
      { name: 'Global Default' }
    );
    // Workspace-specific override
    await backend.writeAsset(
      { workspace: 'acme', key: 'perspectives/orders.json' },
      { name: 'Acme Override' }
    );

    const global = await backend.findAsset({ key: 'perspectives/orders.json' });
    assert.equal(global.name, 'Global Default');

    const scoped = await backend.findAsset({
      workspace: 'acme',
      key: 'perspectives/orders.json',
    });
    assert.equal(scoped.name, 'Acme Override');
  });

  await t.test('seedDefaults respects scoped entries (workspace + key)', async () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    await backend.seedDefaults([
      {
        workspace: 'acme',
        language: 'en',
        key: 'perspectives/orders.json',
        value: { name: 'Acme EN default' },
      },
    ]);

    const result = await backend.findAsset({
      workspace: 'acme',
      language: 'en',
      key: 'perspectives/orders.json',
    });
    assert.equal(result.name, 'Acme EN default');
  });

  await t.test('backend exposes findAsset, writeAsset, deleteAsset, seedDefaults', () => {
    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    assert.equal(typeof backend.findAsset,    'function');
    assert.equal(typeof backend.writeAsset,   'function');
    assert.equal(typeof backend.deleteAsset,  'function');
    assert.equal(typeof backend.seedDefaults, 'function');
  });
});
