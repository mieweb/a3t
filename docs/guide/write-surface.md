# Write Surface

The write surface adds two API calls:

- `a3t.set(key, value, contextOverride?)`
- `a3t.remove(key, contextOverride?)`

Both calls require a DB backend implementing write methods (`writeAsset`, `deleteAsset`).

## Behavior

- Writes through the current DB backend
- Calls `incrementNonce()` internally to invalidate cache
- Subsequent `get()` calls re-resolve from the backend

## Example

```js
await a3t.set('perspectives/orders.json', [{ id: 'user', name: 'My View' }]);
const next = await a3t.get('perspectives/orders.json', []);

await a3t.remove('perspectives/orders.json');
const fallback = await a3t.get('perspectives/orders.json', []);
```
