# API Reference

## Core API

### `a3t.get(key, [defaultValue], [contextOverride])`

Retrieve an asset using hierarchical resolution.

- **key** (string): asset key (filename-friendly path)
- **defaultValue** (any, optional): fallback value when key is not found
- **contextOverride** (object, optional): one-off request context override
- **Returns**: `Promise<any>`

### `a3t.__(key, [defaultValue], [contextOverride])`

Alias for `a3t.get()` for i18n-style usage.

### `a3t.getBinary(key, [defaultValue], [contextOverride])`

Retrieve binary assets.

- **Returns**: `Promise<Buffer|undefined>` in Node runtimes

### `a3t.getMultiple(keys, [defaults], [contextOverride])`

Resolve multiple assets concurrently.

- **keys** (`string[]`): asset keys
- **defaults** (`Record<string, any>`, optional): per-key default values
- **Returns**: `Promise<Record<string, any>>`

### `a3t.set(key, value, [contextOverride])`

Write or overwrite an asset in the configured DB backend.

- Requires a writable DB backend implementing `writeAsset(query, value)`
- Calls `incrementNonce()` internally to invalidate cache

### `a3t.remove(key, [contextOverride])`

Delete an asset in the configured DB backend.

- Requires a writable DB backend implementing `deleteAsset(query)`
- Calls `incrementNonce()` internally to invalidate cache

## Configuration

### `a3t.init(config)`

Initialize a3t with database, filesystem, and context configuration.

```js
a3t.init({
	db: {
		mongodb: {
			client: mongoClient,
			database: 'myapp',
			collection: 'assets',
		},
	},
	fs: {
		rootPath: './assets',
		// browser/runtime HTTP assets
		httpBaseUrl: 'https://example.com/assets/',
	},
	context: {
		language: 'en',
		workspace: 'default',
		system: 'production',
	},
});
```

### `a3t.setContext(context)`

Set global context used in subsequent requests.

### `a3t.getContext()`

Get the current global context.

### `a3t.incrementNonce()`

Increment nonce to invalidate cache across lookups.

## Backend Configuration

### Database Backends

```js
// MongoDB backend (Node entry)
a3t.setMongoDbBackend(client, 'database', 'collection');

// Custom backend
a3t.setDbBackend({
	async findAsset(query) {
		// read implementation
		return null;
	},
	async writeAsset(query, value) {
		// write implementation
	},
	async deleteAsset(query) {
		// delete implementation
	},
});
```

### Filesystem Backends

```js
// Node.js filesystem (Node entry)
a3t.setNodeFsBackend('./assets');

// HTTP-backed filesystem (browser or Node)
a3t.setHttpFsBackend('https://example.com/assets/');

// Meteor assets backend (Node/Meteor)
a3t.setMeteorAssetsBackend();

// Custom filesystem backend
a3t.setFsBackend({
	async readAsset(key) {
		return null;
	},
	async readBinaryAsset(key) {
		return null;
	},
});
```

## Context Fields

- `language`: language code, for example `en`, `es`
- `workspace`: organization or workspace identifier
- `system`: deployment/runtime identifier
- `buildHash`: build version identifier
- `nonce`: cache invalidation counter
- custom keys: allowed and included in cache signatures

## Asset Resolution Hierarchy

1. Database overrides (most to least specific):
	 - workspace + language + key
	 - workspace + key
	 - language + key
	 - system + key
	 - key (global)
2. Filesystem/HTTP-backed asset
3. Inline default value
4. `undefined`

## Cache APIs

### `a3t.clearCache()`

Clear all cached entries.

### `a3t.getCacheStats()`

Return cache metadata for debugging.

## Error Handling Behavior

- DB failure falls back to filesystem/default
- Filesystem read failure falls back to default
- Invalid path traversal attempts are blocked
- Missing assets resolve to default or `undefined`

## TypeScript

Type definitions are bundled in the package:

```ts
import a3t from 'a3t';

const asset: string = await a3t.get('config/app.json', '{}');
```
