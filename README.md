# Argui

Argui is an open-source, headless React AI UI SDK for rendering AI interactions across any backend.

The foundation is provider agnostic:

```text
Provider stream -> Adapter -> Argui events -> Runtime -> Store -> UI
```

## Packages

- `@argui/core`: event protocol, entity models, and public contracts.
- `@argui/store`: normalized immutable state, reducers, selectors, and subscriptions.
- `@argui/runtime`: async event orchestration, batching, cancellation, retry, and runtime subscriptions.

React hooks, headless primitives, adapters, plugins, docs, themes, and devtools are planned after the core protocol, store, and runtime stabilize.

## Development

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm lint
```

## License

MIT

