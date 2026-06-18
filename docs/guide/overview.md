# Overview

a3t is a universal, context-aware asset loader for JavaScript and TypeScript applications.
It resolves overrideable resources such as prompts, configuration, i18n strings, templates,
JSON, XML, and binary assets with a consistent API.

## Why a3t

Modern applications commonly need live override behavior:

- Rapid prototyping with inline defaults
- Tenant/workspace customization without redeploys
- Internationalization with hierarchical fallback
- Runtime-editable prompts/templates/configuration
- Fast reads with nonce-driven cache invalidation

## Feature Highlights

- Unified API for text, JSON, templates, and binary assets
- Filename-friendly keys like `prompts/summary.txt`
- Context-aware lookups by workspace/language/system/build hash/nonce
- Hierarchical resolution: DB override -> filesystem/HTTP -> inline default
- Forever cache with explicit global invalidation via nonce
- Works across Node and browser runtimes

## Supported Runtime Patterns

- Node.js server apps (Express, Fastify, custom frameworks)
- Meteor server-side assets
- Browser builds through `a3t/browser`
- Deno usage via `deno.ts`

## Resolution Hierarchy

When calling `get(key, [defaultValue])`, a3t resolves in this order:

1. Database override queries from most specific to least specific
2. Filesystem (Node/Meteor) or HTTP-backed filesystem (browser)
3. Inline default value
4. `undefined`

## Example Asset Layout

```text
assets/
  i18n/
    en.json
    es.json
  prompts/
    summary.txt
  templates/
    note.xml
  images/
    logo.png
```

## Comparison Snapshot

| Feature | i18n libraries | Meteor assets | Custom config | a3t |
| --- | --- | --- | --- | --- |
| Strings | Yes | No | Maybe | Yes |
| Binary assets | No | Yes | No | Yes |
| DB override | Sometimes | No | Sometimes | Yes |
| Fallback chain | i18n-only | No | No | Yes |
| Context-aware | Language-only | No | Maybe | Yes |

## Why The Name

`a3t` is short for "asset" with `3` replacing "s".
It is compact, memorable, and works well as a call-site API identifier.