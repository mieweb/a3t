# Getting Started

## Installation

```bash
npm install a3t
```

For Deno:

```ts
import a3t from 'https://deno.land/x/a3t/deno.ts';
```

## Node entry (default)

```js
const a3t = require('a3t');

a3t.init({
  fs: { rootPath: './assets' },
  context: { language: 'en', workspace: 'default' },
});

const prompt = await a3t.get('prompts/summary.txt', 'Fallback prompt');
```

## Browser entry

```js
const a3t = require('a3t/browser');

a3t.init({
  fs: { httpBaseUrl: '/assets/' },
  context: { language: 'en', workspace: 'default' },
});

const prompt = await a3t.get('prompts/summary.txt', 'Fallback prompt');
```

## Multiple assets

```js
const assets = await a3t.getMultiple([
  'config/app.json',
  'prompts/summary.txt',
]);
```

## Context override for one call

```js
const spanishWelcome = await a3t.get(
  'i18n/welcome.txt',
  'Bienvenido!',
  { language: 'es' },
);
```

## Resolution hierarchy

1. Database overrides (most specific to least specific)
2. Filesystem (or HTTP-backed fs tier in browser)
3. Inline default value
4. `undefined`
