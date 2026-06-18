# Minimongo Backend

The `a3t/minimongo` adapter provides a browser-friendly DB backend with optional write support.

```js
const { createMinimongoBackend } = require('a3t/minimongo');
```

## Capabilities

- `findAsset(query)`
- `writeAsset(query, value)`
- `deleteAsset(query)`
- `seedDefaults(defaults)`

## Example

```js
const backend = createMinimongoBackend(collection);

await backend.seedDefaults([
  { key: 'perspectives/orders.json', value: [{ id: 'default', name: 'Default' }] },
]);

a3t.init({ db: { backend }, fs: { httpBaseUrl: '/assets/' } });
```
