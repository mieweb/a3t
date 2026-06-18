---
layout: home

hero:
  name: "a3t"
  text: "Universal Overrideable Asset Loader"
  tagline: "Context-aware asset resolution with DB overrides, filesystem fallback, and inline defaults"
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: API Reference
      link: /api

features:
  - title: Unified API
    details: Retrieve strings, JSON, templates, and binary assets through one API.
  - title: Context-Aware
    details: Override by workspace, language, and system with hierarchical lookup.
  - title: Browser + Node
    details: Use the Node entry for server-side and the browser entry for fetch-backed clients.
  - title: Runtime Writes
    details: Persist user overrides with `set` and `remove` via writable DB backends.
  - title: Pluggable Backends
    details: Swap MongoDB, Minimongo, HTTP, filesystem, or custom backends per runtime.
---

## Documentation Map

- [Guide Overview](/guide/overview)
- [Getting Started](/guide/getting-started)
- [Advanced Usage](/guide/advanced)
- [Browser Entry](/guide/browser)
- [Minimongo Backend](/guide/minimongo)
- [Write Surface](/guide/write-surface)
- [API Reference](/api)
