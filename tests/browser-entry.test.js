/**
 * Tests for src/browser.js entry point
 *
 * Verifies:
 *   1. The browser entry can be loaded in a sandbox with no Node fs/path/mongodb globals.
 *   2. The browser entry init() wires HttpBackend correctly and resolves assets via fetch.
 *   3. The browser entry does NOT expose Node-only helpers (setNodeFsBackend, setMeteorAssetsBackend, setMongoDbBackend).
 *   4. init() with no fs config leaves the fs tier empty rather than calling autoDetectFsBackend().
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const browserEntry = require('../src/browser.js');

test('Browser Entry', async (t) => {
  await t.test('exports the core a3t API surface', () => {
    const required = ['get', '__', 'getBinary', 'getMultiple', 'set', 'remove', 'init', 'setContext', 'getContext',
      'incrementNonce', 'setDbBackend', 'getDbBackend', 'setFsBackend', 'setHttpFsBackend',
      'getFsBackend', 'clearCache', 'getCacheStats', 'initLogging', 'getLogger', 'HttpBackend'];

    for (const name of required) {
      assert.equal(typeof browserEntry[name], name === 'HttpBackend' ? 'function' : typeof browserEntry[name],
        `expected ${name} to be exported`);
      assert.notEqual(browserEntry[name], undefined, `${name} should not be undefined`);
    }
  });

  await t.test('does NOT expose Node-only helpers', () => {
    assert.equal(browserEntry.setNodeFsBackend,     undefined, 'setNodeFsBackend should not be exported');
    assert.equal(browserEntry.setMeteorAssetsBackend, undefined, 'setMeteorAssetsBackend should not be exported');
    assert.equal(browserEntry.setMongoDbBackend,    undefined, 'setMongoDbBackend should not be exported');
    assert.equal(browserEntry.autoDetectFsBackend,  undefined, 'autoDetectFsBackend should not be exported');
  });

  await t.test('loads without requiring fs or path at module evaluation', () => {
    const sourcePath = path.join(__dirname, '..', 'src', 'browser.js');
    const source = fs.readFileSync(sourcePath, 'utf8');
    const requested = [];

    const mockRequire = (id) => {
      requested.push(id);
      // Allow internal a3t modules — they're already browser-safe after Phase 1
      if (id.startsWith('./')) {
        return require(path.join(__dirname, '..', 'src', id));
      }
      throw new Error(`Unexpected external require in browser entry: ${id}`);
    };

    const sandbox = { module: { exports: {} }, exports: {}, require: mockRequire };
    vm.runInNewContext(source, sandbox, { filename: sourcePath });

    const externalRequires = requested.filter((id) => !id.startsWith('./'));
    assert.deepEqual(externalRequires, [], 'browser entry must not eagerly require external packages');
  });

  await t.test('init() with httpBaseUrl resolves assets via fetch', async () => {
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
      if (url === 'https://cdn.test/assets/config/app.json') {
        return { ok: true, status: 200, async text() { return '{"env":"prod"}'; } };
      }
      return { ok: false, status: 404, async text() { return ''; } };
    };

    try {
      browserEntry.clearCache();
      browserEntry.init({ fs: { httpBaseUrl: 'https://cdn.test/assets/' } });
      const result = await browserEntry.get('config/app.json', '{}');
      assert.equal(result, '{"env":"prod"}');
    } finally {
      global.fetch = originalFetch;
    }
  });

  await t.test('init() with no fs config falls back to inline default, not Node fs', async () => {
    browserEntry.clearCache();
    browserEntry.init({});  // No fs config — should NOT call autoDetectFsBackend

    // The fs tier should yield nothing; inline default should be used
    const result = await browserEntry.get('config/missing.json', 'fallback-default');
    assert.equal(result, 'fallback-default');
  });

  await t.test('init() with custom db backend uses it for resolution', async () => {
    const { createMinimongoBackend } = require('../src/minimongo-backend');

    // Re-use the memory collection helper from minimongo-backend tests
    function createMemoryCollection() {
      const docs = new Map();
      return {
        findOne(selector, options, success) {
          const match = [...docs.values()].find((doc) =>
            Object.entries(selector).every(([k, v]) => doc[k] === v)
          );
          success(match || null);
        },
        upsert(doc, base, success) { docs.set(doc._id, { ...doc }); success(doc); },
        remove(id, success) { docs.delete(id); success(); },
        seed(seedDocs, success) {
          for (const doc of seedDocs) { if (!docs.has(doc._id)) docs.set(doc._id, { ...doc }); }
          success();
        },
      };
    }

    const col = createMemoryCollection();
    const backend = createMinimongoBackend(col);

    await backend.seedDefaults([
      { key: 'perspectives/orders.json', value: [{ id: 'default', name: 'Default View' }] },
    ]);

    browserEntry.clearCache();
    browserEntry.init({ db: { backend }, fs: {} });

    const perspectives = await browserEntry.get('perspectives/orders.json', []);
    assert.equal(perspectives.length, 1);
    assert.equal(perspectives[0].name, 'Default View');
  });
});
