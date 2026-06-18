# Plan: Make a3t Work Completely in the Browser

> **Target repo:** [`mieweb/a3t`](https://github.com/mieweb/a3t)
> **Status:** Proposal / hand-off plan
> **Motivation:** Use a3t as the asset/preference layer for DataVis NITRO perspectives — both to **ship pre-configured (out-of-the-box) perspectives** and to **persist user-created perspectives at runtime** — entirely in the browser, with [minimongo](https://www.npmjs.com/package/minimongo) as the writable client-side store.

---

## TL;DR

a3t is *almost* browser-ready. Its core (context, cache, resolver, query-hierarchy) is pure JavaScript, and the existing `deno.ts` already proves a no-Node-deps build is viable. Only **two load-time blockers** prevent it from bundling for the browser today:

1. A top-level `const fs = require('fs').promises` in `src/fs-backend.js`.
2. Top-level `process.env` access in `src/context.js`.

This plan:

1. Refactors those blockers away into a platform-agnostic core.
2. Ships browser default backends (a `fetch`-based reader + a **minimongo** adapter).
3. Adds an **optional write surface** to a3t (it is read-only today, which cannot satisfy "persist user-created perspectives" in the browser).
4. Fixes packaging so bundlers resolve a clean ESM browser entry.

**End state:** a3t becomes a complete browser-side read **and** write asset store — shipped defaults via minimongo's idempotent `seed()`, user assets via `upsert`/`remove`, cache invalidation via the existing `incrementNonce()`.

---

## Current test baseline

Before starting the browser work, the repo already has a meaningful Node regression suite and it should be treated as a hard migration gate.

- Current command baseline:
  - `npm test`
  - `npm run test:coverage`
- Current status at planning time:
  - **72 / 72 tests passing**
  - Coverage summary: **83.05% line**, **79.49% branch**, **74.74% function**
- Existing suite coverage by area:
  - `tests/a3t.test.js`: main API initialization, filesystem reads, defaults, `undefined` misses, alias `__`, `getMultiple`, cache behavior, context overrides, nonce invalidation, binary asset reads, and fetch-backed asset loading via `init({ fs: { httpBaseUrl } })`.
  - `tests/cache.test.js`: cache hit/miss storage, clear behavior, cache stats, complex values.
  - `tests/context.test.js`: global context, cache-key generation, DB query hierarchy, partial context, context override merging.
  - `tests/db-backend.test.js`: mock backend resolution, hierarchical fallback, null backend handling, graceful backend errors.
  - `tests/fs-backend.test.js`: text/JSON/binary reads, missing file behavior, path traversal protection, backend autodetection, direct `HttpBackend` reads, and fetch-backed `readFromFilesystem()` wiring.
  - `tests/framework-compatibility.test.js`: Express-like, Fastify-like, Meteor-like integration, concurrent context-safe requests.
  - `tests/browser-entry.test.js`: browser entry exports, no eager Node-only imports, `init({ fs: { httpBaseUrl } })`, no-fs fallback, and DB-backed browser reads.
  - `tests/minimongo-backend.test.js`: read/write round-trips, idempotent upsert, delete, seeding, scoped context separation, and backend capability shape.
  - `tests/write-surface.test.js`: `set()`/`remove()` round-trips, nonce invalidation, read-only backend errors, and context-scoped writes.
  - Additional browser-safety regression coverage: `context.js` loads without `process` globals, and `fs-backend.js` loads without eagerly requiring `fs` or `path`.
  - Browser-safe split modules now exist for the browser entry path: `context.browser.js`, `db-backend.browser.js`, `fs-backend.browser.js`, and `resolver.browser.js`.

### Migration rule

**Existing tests must pass at every step.**

That means each phase below should be implemented incrementally, and after every meaningful change set:

1. Run `npm test`.
2. Do not proceed while the existing suite is red.
3. Add new browser-facing tests only after the existing suite is green again.
4. Keep `npm run test:coverage` as a periodic checkpoint to ensure the refactor is not hollowing out the tested surface.

---

## Architecture

```mermaid
graph TB
  subgraph Browser["Browser (everything client-side)"]
    Consumer["Consumer app<br/>(e.g. DataVis NITRO)"]
    A3t["a3t core<br/>context hierarchy · cache · nonce"]
    Http["HttpBackend (fetch)<br/>shipped/bundled JSON assets"]
    Mini["minimongo collection<br/>(writable: Memory / LocalStorage / IndexedDB)"]

    Consumer -->|"get(key, default, ctx)"| A3t
    Consumer -->|"set / remove (NEW)"| A3t
    A3t -->|"DB tier: findAsset → findOne"| Mini
    A3t -->|"FS tier fallback: readAsset → fetch"| Http
    A3t -->|"writeAsset → upsert / deleteAsset → remove (NEW)"| Mini
    Consumer -->|"seed() shipped defaults"| Mini
  end

  Mini -. "optional future: HybridDb / RemoteDb sync" .-> Server[("Server Mongo")]

  classDef new fill:#e8f5e9,stroke:#43a047;
  class Mini,Http new;
```

**Key principles**

- The pure core is shared by all platform entries (node / deno / browser), mirroring what `deno.ts` already does inline.
- a3t keeps its **pluggable-backend** philosophy: minimongo is a recommended *optional* adapter, not a hard dependency.
- The write surface is **optional and additive**; existing read-only backends keep working unchanged.

---

## Why this work is needed

### a3t current structure (verified by reading source)

| File | Browser-safe? | Notes |
|------|---------------|-------|
| `src/index.js` (CJS entry) | ⚠️ | Requires all modules; runs `autoDetectFsBackend()` at load, which reaches the `fs` backend. |
| `src/fs-backend.js` | ❌ **Blocker #1** | Top-level `const fs = require('fs').promises`. Contains `NodeFsBackend`, `MeteorAssetsBackend`, `setFsBackend(custom)`, `readFromFilesystem`, `autoDetectFsBackend`. |
| `src/context.js` | ❌ **Blocker #2** | Module-load reads `process.env.A3T_BUILD_HASH` / `A3T_NONCE` (`process` is undefined in browsers). Contains `getDbQueryHierarchy` (workspace+language → … → system → key). |
| `src/db-backend.js` | ✅ | No top-level `mongodb` require — the client is passed in. `setDbBackend(custom findAsset)`, `queryDatabase`. |
| `src/logging.js` | ✅ | `pino` is required **inside** `initLogging` in a try/catch (lazy); falls back to console. |
| `src/cache.js`, `src/resolver.js` | ✅ | Pure logic. |
| `deno.ts` | ✅ | Self-contained ESM, **no Node deps**. Already includes an `HttpBackend` (fetch) and `DenoFsBackend`. Proves the core can be platform-agnostic. |
| `package.json` | ⚠️ | `main: src/index.js`; **no `exports` map**, **no `browser` field**; `build` is a no-op echo. `mongodb`/`pino` already optional via `peerDependenciesMeta`. |

### The read-only gap

a3t's entire public surface is **read**: `get` / `getMultiple` / `getBinary`, and both backend interfaces expose only `readAsset` / `findAsset`. **There is no write/put/save API anywhere.** Shipping pre-configured perspectives is a pure read use case and fits a3t perfectly. But **persisting user-created perspectives at runtime requires a write path** — which is the new capability introduced in Phase 3.

---

## Phased Plan

### Phase 1 — Browser-safe core (remove load-time Node deps)

1. **Lazy-load Node `fs`** in `src/fs-backend.js`: move `require('fs')` / `require('path')` inside `NodeFsBackend` methods (or behind a dynamic `import()`), so importing a3t never touches `fs`.
2. **Guard `process`** in `src/context.js`: wrap the `process.env.A3T_BUILD_HASH` / `A3T_NONCE` reads with `typeof process !== 'undefined'`, defaulting when absent.
3. **Extract the pure core** (`context`, `cache`, `resolver`, `getDbQueryHierarchy`) into a shared module reused by all platform entries (node / deno / browser), mirroring the structure already inlined in `deno.ts`.

**Phase 1 gate:** after each sub-step, run `npm test`; before moving to Phase 2, require the full existing 72-test suite to pass unchanged.

### Phase 2 — Browser default backends

4. **Promote `HttpBackend`** (fetch-based `readAsset` / `readBinaryAsset`) from `deno.ts` into the shared backends, so the browser entry can read shipped assets over HTTP / bundled URLs with no `fs`.
5. **Add a minimongo `DbBackend` adapter**: `findAsset(query)` maps a3t's `{ workspace?, language?, system?, key }` hierarchy queries to a minimongo selector via `collection.findOne(selector)` (Promise form) and returns `doc?.value ?? null`. Plugs straight into the existing `setDbBackend(...)` seam — a3t already calls `findAsset` once per hierarchy entry, most-specific first.

**Phase 2 gate:** keep all existing Node tests green while adding the browser-read path; new browser tests should supplement the suite, not replace any existing Node assertions.

### Phase 3 — Write surface for runtime persistence (NEW capability)

6. **Extend the backend contract** with **optional** `writeAsset(query, value)` and `deleteAsset(query)`. Add public `a3t.set(key, value, ctxOverride)` / `a3t.remove(key, ctxOverride)` that call the backend, then `incrementNonce()` / `clearCache()` to invalidate the forever-cache. When the active backend is read-only, these are clear no-ops/throws — existing behavior preserved.
7. **Implement write in the minimongo adapter**:
   - Deterministic `_id` derived from context + key, so `upsert({ _id, ...query, value })` overwrites cleanly.
   - `deleteAsset` → `collection.remove(_id)`.
   - Expose a `seedDefaults(docs)` helper using minimongo's **idempotent `seed()`** (does not overwrite existing/user-edited rows) for shipped, out-of-the-box assets.

  **Phase 3 gate:** first confirm `npm test` is still green, then add new tests for `set` / `remove` / write-backend behavior without regressing any current read-path tests.

### Phase 4 — Packaging & build

8. **Add an `exports` map** to `package.json` with `browser` / `import` / `require` / `deno` conditions, a `browser` field for bundlers that ignore conditions, and subpaths (e.g. `a3t/browser`, `a3t/minimongo`). Keep `mongodb` / `pino` **dynamic-import only** so browser bundlers never pull them. Add `minimongo` as an **optional peer dependency**.
9. **Add an ESM+CJS build step** (currently `build` is a no-op) — e.g. [`tsup`](https://tsup.egoist.dev/) or esbuild — emitting the browser ESM bundle and updated type declarations.

  **Phase 4 gate:** keep `npm test` green while changing packaging, and add a build/bundle smoke check only after the old suite still passes under the new packaging layout.

### Phase 5 — Tests & docs

10. **Tests:**
    - Keep the existing 72 Node tests green after the refactor.
    - Add jsdom/browser tests: import-does-not-throw; `HttpBackend` via mocked `fetch`; minimongo `MemoryDb` round-trip proving **read → write → `incrementNonce` invalidation**.
    - Add a **bundle-smoke test** that greps the built browser bundle to assert no `require("fs")`, `process.env`, or `mongodb` leaked.
11. **Docs:** README "Browser usage" + minimongo recipe + write API; update `API.md` and `src/index.d.ts`. Include the **perspective-storage** use case (seed shipped perspectives, persist user perspectives) as the worked example.

  **Phase 5 gate:** the finish line is broader than “new browser tests pass” — the original Node suite, the new browser suite, and the bundle smoke checks should all pass together.

---

## Files to touch (in `mieweb/a3t`)

| File | Change |
|------|--------|
| `src/fs-backend.js` | Lazy-load `fs`; keep `setFsBackend` / custom-backend seam; add/relocate `HttpBackend`. |
| `src/context.js` | Guard `process`; this defines the query hierarchy the minimongo adapter must satisfy. |
| `src/db-backend.js` | `setDbBackend(custom)` is the insertion point for the minimongo adapter; extend contract with optional write methods. |
| `src/index.js` | Add `set` / `remove`; ensure no eager Node backend wiring at load; split node vs browser entry. |
| `deno.ts` | Source of the `HttpBackend` and the proven no-Node-deps shape to mirror. |
| `package.json` | `exports` / `browser` / subpaths; real build step; optional `minimongo` peer. |
| `src/index.d.ts`, `API.md`, `README.md` | Types + docs for the new browser/write surface. |
| **New:** browser entry + minimongo adapter module | Built from the shared core; default `HttpBackend`; minimongo `DbBackend` with read+write+`seedDefaults`. |

---

## Minimongo adapter notes

- Construct with `new IndexedDb({ namespace }, ok, err)` or `utils.autoselectLocalDb(...)`; then `db.addCollection('assets')`.
- `findAsset(query)` where `query` is `{ workspace?, language?, system?, key }` → `collection.findOne(selector)` (Promise form) → `doc?.value ?? null`. a3t already iterates the hierarchy most-specific → least-specific.
- Deterministic `_id` from context + key so `upsert` overwrites; `writeAsset` → `upsert({ _id, ...query, value })`; `deleteAsset` → `remove(_id)`.
- `seed(defaults)` is idempotent (won't overwrite user edits) — ideal for shipped perspectives.
- `HybridDb` / `RemoteDb` provide optional future server sync (out of scope here).

---

## Verification

1. **Baseline gate:** `npm test` remains green throughout the work; at planning time that means **72 passing tests**.
2. **Coverage checkpoint:** `npm run test:coverage` still reports the existing suite and continues to exercise the current core modules meaningfully; use the current **83.05% line coverage** as a reference point while the refactor is underway.
3. **New jsdom tests:** importing the browser entry throws nothing; `HttpBackend` resolves a mocked asset; minimongo `MemoryDb` adapter — `get` returns the seeded default, `set` then `get` returns the new value, `remove` then `get` falls back to default (each correct *only* because `incrementNonce` cleared the cache).
4. **Bundle-smoke:** build the browser entry and assert the output contains no `require("fs")`, `process.env`, or `mongodb`.
5. **Manual:** a tiny Vite page importing `a3t/browser` + `a3t/minimongo`, seeding two perspectives and saving a third, surviving reload (IndexedDB / LocalStorage engine).

---

## Decisions

- **Scope is the a3t repo only.** The DataVis NITRO wiring (DataGrid seeding shipped perspectives + saving user perspectives through a3t/minimongo) is a deliberate **follow-up** once a3t ships browser support.
- a3t gains a **minimal, optional write API**; read-only backends keep working unchanged. This is the only way to meet the "persist user-created perspectives" goal entirely in the browser.
- minimongo is the recommended writable browser backend but stays an **optional peer + example adapter**, not a hard dependency.
- **Server sync** (minimongo `HybridDb` / `RemoteDb` → real Mongo) is explicitly **out of scope** (future, additive).

---

## Open considerations (with recommendations)

1. **Write API in a3t vs. external.**
   **Recommended (A):** add `a3t.set` / `a3t.remove` so a3t is a complete browser asset store and consumers don't each reinvent write + `incrementNonce`.
   - B: keep a3t strictly read-only and document the "write to minimongo directly, then `incrementNonce()`" pattern (smaller a3t change, more consumer boilerplate).
   - C: ship the write API but mark it experimental.

2. **Build tool.**
   **Recommended:** `tsup` (zero-config dual ESM/CJS + `.d.ts`).
   - B: raw esbuild script. C: rollup. (Repo currently has no build step.)

3. **Default browser storage engine in the example.**
   **Recommended:** IndexedDB (async, larger quota) with `autoselectLocalDb` fallback.
   - B: LocalStorage (simpler, size-limited). C: MemoryDb only in docs, engine left to the consumer.

4. **Merge semantics for defaults + user assets.**
   a3t's DB tier *replaces* the FS tier (first non-null wins).
   **Recommended:** seed defaults into the same minimongo collection so one `find` returns both.
   - B: keep defaults in the FS/HTTP tier and have the adapter union them in `findAsset`.

---

## Appendix: target browser usage (illustrative)

```js
import a3t from 'a3t/browser';
import { createMinimongoBackend } from 'a3t/minimongo';
import { IndexedDb } from 'minimongo';

// 1. Writable client-side store
const db = await new Promise((res, err) =>
  new IndexedDb({ namespace: 'datavis' }, function () { res(this); }, err));
await new Promise((res, err) => db.addCollection('assets', res, err));

const backend = createMinimongoBackend(db.assets);

// 2. Browser init: minimongo for DB tier, fetch for shipped-asset FS tier
a3t.init({
  db: { backend },
  fs: { httpBaseUrl: '/assets/' },
  context: { workspace: 'acme', language: 'en' },
});

// 3. Ship out-of-the-box perspectives (idempotent; never clobbers user edits)
await backend.seedDefaults([
  { key: 'perspectives/orders.json', value: /* default perspective */ {} },
]);

// 4. Read (DB override → fetch fallback → inline default)
const persp = await a3t.get('perspectives/orders.json', []);

// 5. Persist a user-created perspective at runtime (NEW write API)
await a3t.set('perspectives/orders.json', userPerspective);
// a3t.set internally bumps the nonce so the next get() re-resolves.
```
