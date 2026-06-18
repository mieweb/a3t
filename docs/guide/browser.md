# Browser Entry

Use `a3t/browser` in browser runtimes and bundlers:

```js
const a3t = require('a3t/browser');
```

## Why the browser entry exists

- Avoids Node-only backends
- Uses browser-safe modules for context, DB, FS, and resolver paths
- Supports fetch-backed assets via `httpBaseUrl`

## Browser init

```js
a3t.init({
  fs: { httpBaseUrl: 'https://example.com/assets/' },
  context: { language: 'en' },
});
```

If no fs config is provided, browser `get()` will resolve DB -> inline default.
