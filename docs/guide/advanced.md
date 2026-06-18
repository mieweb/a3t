# Advanced Usage

## Logging

a3t uses pino for low-overhead structured logs. Configure or disable logging as needed:

```js
// Enable logging
a3t.init({
  fs: { rootPath: './assets' },
  logging: { enabled: true },
});

// Configure pino options
a3t.init({
  fs: { rootPath: './assets' },
  logging: {
    enabled: true,
    pino: {
      level: 'info',
      transport: {
        target: 'pino-pretty',
        options: { colorize: true },
      },
    },
  },
});

// Disable logging
a3t.init({
  fs: { rootPath: './assets' },
  logging: { enabled: false },
});
```

## Deno

```ts
import a3t from 'https://deno.land/x/a3t/deno.ts';

a3t.init({
  fs: { rootPath: './assets' },
  context: { language: 'en' },
});

const asset = await a3t.get('prompts/summary.txt', 'Default');
```

For remote assets:

```ts
a3t.init({
  fs: { httpBaseUrl: 'https://example.com/assets/' },
});
```

## Set Context Per Request

```js
app.use((req, res, next) => {
  a3t.setContext({
    language: req.headers['accept-language']?.split(',')[0] || 'en',
    workspace: req.user?.workspace || 'default',
  });
  next();
});
```

## MongoDB Setup

```js
const { MongoClient } = require('mongodb');

const client = new MongoClient('mongodb://localhost:27017');
await client.connect();

a3t.init({
  db: {
    mongodb: {
      client,
      database: 'myapp',
      collection: 'assets',
    },
  },
});
```

## Cache Invalidation

After writing database overrides, increment nonce so lookups re-resolve globally:

```js
a3t.incrementNonce();
```

`set()` and `remove()` already increment nonce internally.

## Custom Backends

```js
// Custom DB backend
a3t.setDbBackend({
  async findAsset(query) {
    return null;
  },
  async writeAsset(query, value) {
    // persist value
  },
  async deleteAsset(query) {
    // delete value
  },
});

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

## Testing

```bash
npm test
```