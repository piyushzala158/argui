# Architecture

Argui is an open-source, headless React AI UI SDK for rendering AI interactions across providers and runtimes. It should support chat, agents, tools, artifacts, generative UI, custom components, file attachments, citations, and streaming output without assuming a specific backend.

The core idea is simple:

```text
Provider stream
  -> Adapter
  -> Argui event protocol
  -> Runtime
  -> Normalized store
  -> React hooks
  -> Headless primitives
  -> User-owned UI
```

## Architectural Commitments

1. **Headless first**: core packages must not ship visual styling or force markup.
2. **Provider agnostic**: every backend becomes the same event protocol before it reaches the runtime.
3. **Framework layered**: core, runtime, store, adapters, and plugins stay framework agnostic; React lives only in React-specific packages.
4. **TypeScript first**: exported APIs must use precise types, discriminated unions, and typed extension points.
5. **Streaming by default**: the runtime is optimized for incremental events, not final response blobs.
6. **Normalized state**: rendering state is not a nested `messages[]`; it is an indexed graph of threads, messages, parts, agents, tools, artifacts, attachments, and citations.
7. **Composition over inheritance**: prefer small functions, adapters, plugins, registries, and hooks over base classes.
8. **Plugin based**: optional capabilities such as markdown, syntax highlighting, tools, math, charts, and devtools should compose into the runtime.
9. **Tree-shakeable packages**: developers should pay only for the capabilities they import.
10. **Accessible by design**: headless primitives should expose enough state for accessible UIs, even when Argui does not own the final markup.

## Repository Structure

```text
argui/
├── apps/
│   ├── docs/
│   ├── playground/
│   ├── examples/
│   └── benchmark/
│
├── packages/
│   ├── core/
│   ├── runtime/
│   ├── store/
│   ├── react/
│   ├── primitives/
│   ├── registry/
│   ├── composer/
│   ├── markdown/
│   ├── syntax-highlighting/
│   ├── tools/
│   ├── agents/
│   ├── artifacts/
│   ├── attachments/
│   ├── citations/
│   ├── plugins/
│   ├── themes/
│   ├── devtools/
│   ├── adapters/
│   │   ├── openai/
│   │   ├── langgraph/
│   │   ├── mastra/
│   │   ├── vercel/
│   │   └── custom/
│   └── utils/
│
└── package-config/
    ├── eslint/
    ├── tsconfig/
    ├── build/
    └── test/
```

Use `pnpm` workspaces and Turborepo for the monorepo. Published package names should use one namespace, for example `@argui/core`, `@argui/react`, and `@argui/adapter-openai`.

## Dependency Rules

These rules are part of the architecture and should be enforced by linting once the repo is scaffolded.

```text
core
store        -> core
runtime      -> core, store
registry     -> core
react        -> core, runtime, store
primitives   -> core, react, registry
plugins      -> core, runtime, registry
adapters     -> core
domain pkgs  -> core, registry, react or primitives only when needed
apps         -> any package
```

- `core` must not import React, DOM APIs, provider SDKs, or styling.
- `store` must not import React or provider SDKs.
- `runtime` must not import React or UI renderers.
- `adapters` must only translate provider output into Argui events.
- `react` must expose hooks and providers, but no styled UI.
- `primitives` must expose render-prop components and controllers, but no visual theme.
- `themes` must be optional CSS variables and never required by primitives.
- `devtools` must observe the runtime and store without becoming a production dependency.

## Package Responsibilities

### `@argui/core`

The stable foundation.

- Event protocol types
- Entity ID types
- Streaming parser contracts
- Runtime contracts
- Adapter contracts
- Plugin contracts
- Registry contracts
- Shared utility types
- Error and metadata types

Core should define contracts, not heavy implementations.

### `@argui/store`

The normalized state layer.

- Immutable state shape
- Reducers for Argui events
- Selectors
- Entity indexes
- Store subscriptions
- Structural sharing helpers

The store should make common reads O(1), especially message, part, tool, artifact, and agent lookup.

### `@argui/runtime`

The event orchestration layer.

- Accepts `AsyncIterable<ArguiEvent>`
- Buffers events
- Batches store updates
- Supports cancellation with `AbortSignal`
- Supports retry policies
- Exposes subscriptions
- Exposes runtime commands
- Emits optional devtools traces

The runtime owns event flow, not rendering.

### `@argui/react`

The React bridge.

- `ArguiProvider`
- `useRuntime()`
- `useThread()`
- `useMessage()`
- `usePart()`
- `useTool()`
- `useAgent()`
- `useArtifact()`
- `useComposer()`

Hooks should use selector-based subscriptions so streaming text does not rerender the whole tree.

### `@argui/primitives`

Headless render controllers.

- `<Thread>`
- `<Messages>`
- `<Message>`
- `<Part>`
- `<Text>`
- `<Markdown>`
- `<Tool>`
- `<Artifact>`
- `<Agent>`
- `<Composer>`
- `<ScrollAnchor>`
- `<Thinking>`
- `<Citation>`
- `<Attachment>`

These components should expose render props and state. They should not own styling.

### `@argui/registry`

The component and capability registry.

- Dynamic registration
- Lazy renderer loading
- Type-safe renderer props
- Override support
- Nested providers
- Runtime lookup by event, artifact, tool, or custom type

The runtime should never import custom renderers directly. It should store typed state, and the registry should decide how that state maps to UI.

### Domain Packages

Domain packages should stay optional and replaceable.

- `markdown`: markdown rendering pipeline, remark, rehype, math, mermaid hooks
- `syntax-highlighting`: code highlighting, line numbers, copy behavior
- `tools`: tool registry and common tool render contracts
- `agents`: agent timelines, steps, state, and orchestration display contracts
- `artifacts`: artifact model and renderer contracts for React, HTML, spreadsheets, canvas, markdown, Mermaid, JSON, SQL, charts, and images
- `attachments`: upload and attachment models
- `citations`: citation model, references, and source render contracts
- `composer`: input state, files, commands, submission lifecycle
- `themes`: optional CSS variable presets
- `devtools`: event, state, performance, stream, and diff inspection

## Event Protocol

Everything that enters Argui becomes an event. Events are append-only facts. State is derived from events.

Every event should include common metadata:

```ts
type ArguiEventBase = {
  readonly id: string;
  readonly type: string;
  readonly runId: string;
  readonly threadId?: string;
  readonly messageId?: string;
  readonly partId?: string;
  readonly agentId?: string;
  readonly parentId?: string;
  readonly sequence?: number;
  readonly timestamp?: number;
  readonly source?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
};
```

The public event union should be a discriminated union by `type`.

Core event families:

- `run.start`, `run.end`, `run.error`
- `message.start`, `message.end`
- `text.start`, `text.delta`, `text.end`
- `markdown.delta`, `markdown.end`
- `tool.start`, `tool.progress`, `tool.result`, `tool.end`
- `agent.start`, `agent.step`, `agent.end`
- `artifact.create`, `artifact.update`, `artifact.end`
- `image.create`
- `citation.add`
- `attachment.add`, `attachment.remove`
- `thinking.start`, `thinking.delta`, `thinking.end`
- `reasoning.start`, `reasoning.delta`, `reasoning.end`
- `error`
- `custom`

Custom events should be supported without weakening the core union. Provider adapters may emit custom events, but untrusted provider data should be narrowed or validated before becoming typed Argui state.

## Parser Design

Parsing is the boundary between provider-specific bytes and provider-agnostic Argui events.

Parser responsibilities:

- Convert SSE, WebSocket, fetch streams, SDK streams, and custom async sources into `AsyncIterable<ArguiEvent>`.
- Preserve stream order.
- Support partial chunks.
- Surface recoverable parse errors as typed events.
- Respect `AbortSignal`.
- Avoid storing full responses when incremental parsing is possible.

Parser rules:

- Parser contracts belong in `@argui/core`.
- Generic stream helpers may live in `@argui/runtime` or `@argui/utils`.
- Provider-specific parsers belong in adapter packages.
- Parsers should emit typed Argui events, not provider-shaped objects.
- Runtime should consume events, not raw provider chunks.

## Runtime Design

The runtime accepts streams, applies plugins, writes to the store, and notifies subscribers.

```ts
type ArguiRuntime = {
  readonly id: string;
  start(input: AsyncIterable<ArguiEvent>, options?: RuntimeStartOptions): RuntimeRun;
  dispatch(event: ArguiEvent): void;
  cancel(runId?: string): void;
  retry(runId: string, options?: RuntimeRetryOptions): RuntimeRun;
  getSnapshot(): ArguiState;
  subscribe(listener: RuntimeListener): () => void;
};
```

Runtime rules:

- Preserve event order within a run.
- Batch frequent streaming events.
- Allow cancellation at stream and runtime level.
- Keep retries explicit and observable.
- Avoid global singletons.
- Do not allocate new objects for unaffected state branches.
- Keep event logs optional so production apps can choose memory efficiency.

## Store Design

The store is normalized, immutable, and selector-friendly.

```ts
type ArguiState = {
  readonly threads: Record<string, ThreadRecord>;
  readonly messages: Record<string, MessageRecord>;
  readonly parts: Record<string, PartRecord>;
  readonly agents: Record<string, AgentRecord>;
  readonly tools: Record<string, ToolRecord>;
  readonly artifacts: Record<string, ArtifactRecord>;
  readonly attachments: Record<string, AttachmentRecord>;
  readonly citations: Record<string, CitationRecord>;
  readonly indexes: ArguiIndexes;
};
```

Indexes should hold relationships:

- `threadMessages[threadId] -> messageId[]`
- `messageParts[messageId] -> partId[]`
- `agentSteps[agentId] -> stepId[]`
- `messageTools[messageId] -> toolId[]`
- `messageArtifacts[messageId] -> artifactId[]`
- `messageAttachments[messageId] -> attachmentId[]`
- `messageCitations[messageId] -> citationId[]`

Store rules:

- Message lookup must be O(1).
- Part lookup must be O(1).
- Streaming updates should touch the smallest possible state branch.
- Derived lists should come from indexes.
- Avoid duplicate source-of-truth state.
- Preserve structural sharing for selectors.

## React Design

React should subscribe to selected state, not the whole runtime snapshot.

Recommended hook shape:

```ts
const thread = useThread(threadId);
const message = useMessage(messageId);
const part = usePart(partId);
const artifact = useArtifact(artifactId);
```

React rules:

- Use context to provide runtime and registry instances.
- Use selector-based subscriptions for performance.
- Keep hooks headless.
- Keep components focused and composable.
- Expose loading, streaming, error, and empty states.
- Do not duplicate derived state inside components.

## Registry Design

The registry is the generative UI layer.

Example:

```ts
registry.register("weather", {
  load: () => import("./weather-card"),
});
```

When an event or artifact says `type: "weather"`, Argui can resolve the registered renderer without the runtime knowing about that component.

Registry rules:

- Support dynamic registration.
- Support lazy loading.
- Support typed props.
- Support overrides.
- Support nested registries.
- Support fallbacks for unknown renderers.
- Keep renderer lookup separate from store updates.

## Plugin Design

Plugins add behavior without changing the core runtime.

```ts
type ArguiPlugin = {
  readonly name: string;
  setup(context: PluginContext): void | PluginCleanup;
};
```

Initial plugin targets:

- `markdown()`
- `syntax()`
- `citations()`
- `tools()`
- `reasoning()`
- `artifacts()`
- `charts()`
- `tables()`
- `voice()`
- `math()`
- `mermaid()`

Plugin rules:

- Plugins should be functions.
- Plugins should not mutate hidden global state.
- Plugins should register capabilities through explicit context APIs.
- Plugins should be removable and testable.
- Plugins should not force unrelated dependencies into the app bundle.

## Adapter Design

Adapters convert provider-specific streams into Argui events.

```ts
type ArguiAdapter<TInput, TOptions = unknown> = {
  readonly provider: string;
  stream(input: TInput, options?: TOptions): AsyncIterable<ArguiEvent>;
};
```

Adapters should exist for:

- OpenAI
- LangGraph
- Mastra
- Vercel AI SDK
- Custom SSE APIs
- Custom WebSocket APIs
- MCP-based tools

Adapter rules:

- No React imports.
- No renderer imports.
- Normalize provider semantics into Argui events.
- Preserve provider metadata under typed metadata fields when useful.
- Validate or narrow unknown payloads before emitting events.

## Stability Principles

Some decisions are much harder to change than package names or folder layout. Treat these as stable before building higher layers:

- Event names and payload semantics
- Entity model and ID relationships
- Store normalization strategy
- Runtime subscription contract
- Plugin lifecycle
- Adapter contract
- Registry renderer contract

Use fixtures and type-level tests early. If a package boundary still feels uncertain, expose it through internal modules first and publish it later.

## Implementation Phases

### Phase 0: Monorepo Foundation

- Create `pnpm` workspace.
- Add Turborepo.
- Add strict shared TypeScript config.
- Add lint, test, and build configs.
- Add package publishing conventions.

### Phase 1: Core Protocol

- Build `packages/core`.
- Define event types.
- Define parser contracts.
- Define message, part, agent, tool, artifact, attachment, and citation models.
- Define adapter, runtime, plugin, registry, and store contracts.
- Add type-level tests for public APIs.

### Phase 2: Store

- Build `packages/store`.
- Implement normalized immutable state.
- Implement event reducers.
- Implement selectors.
- Add streaming-focused tests.

### Phase 3: Runtime

- Build `packages/runtime`.
- Accept `AsyncIterable<ArguiEvent>`.
- Implement buffering and batching.
- Implement cancellation.
- Implement retry hooks.
- Implement subscriptions.
- Add performance tests for high-frequency text deltas.

### Phase 4: React Hooks

- Build `packages/react`.
- Add runtime provider.
- Add selector-based hooks.
- Add composer hook.
- Verify minimal rerenders during streaming.

### Phase 5: Headless Primitives

- Build `packages/primitives`.
- Add render-prop components.
- Add fallback states for unknown parts and renderers.
- Keep markup and styling user-owned.

### Phase 6: Registry

- Build `packages/registry`.
- Add dynamic registration.
- Add lazy renderer loading.
- Add override and nested provider support.
- Add typed renderer props.

### Phase 7: Plugins

- Build `packages/plugins`.
- Add plugin lifecycle.
- Add core plugin registration APIs.
- Move optional behavior behind plugin functions.

### Phase 8: Adapters

- Build adapter packages for OpenAI, LangGraph, Mastra, Vercel AI SDK, and custom streams.
- Add provider fixtures.
- Ensure every adapter emits only Argui events.

### Phase 9: Markdown And Syntax

- Build markdown and syntax packages.
- Support remark and rehype.
- Support copy buttons, line numbers, math, and Mermaid through optional plugins.

### Phase 10: Tools

- Build tool model and registry.
- Support replaceable renderers for search, weather, SQL, browser, GitHub, filesystem, and MCP tools.

### Phase 11: Agents

- Build agent state and timeline contracts.
- Support research, planning, coding, review, and final response flows.

### Phase 12: Artifacts

- Build artifact model and renderer contracts.
- Support React, HTML, spreadsheet, canvas, markdown, Mermaid, JSON, SQL, chart, and image artifacts.

### Phase 13: Attachments And Citations

- Build attachment and citation packages.
- Support file upload metadata, references, source links, and replaceable citation renderers.

### Phase 14: Themes

- Build optional CSS variable themes.
- Include minimal, ChatGPT-like, Claude-like, Cursor-like, Vercel-like, Linear-like, and Slack-like presets.
- Keep themes separate from primitives.

### Phase 15: DevTools

- Build runtime devtools.
- Inspect conversations, events, state, performance, timelines, stream chunks, and diffs.
- Keep devtools optional in production.

### Phase 16: Documentation And Examples

- Use Fumadocs for docs.
- Use Storybook or a focused examples app for primitive and renderer demos.
- Add examples for OpenAI, LangGraph, Mastra, Vercel AI SDK, MCP, multi-agent flows, custom components, and streaming UI.

### Phase 17: Benchmarks

Measure:

- 10,000 streamed tokens
- 1,000 messages
- 100 tool calls
- 20 agents
- 60fps scrolling
- Memory usage
- Render count

## First Build Target

The first implementation should stay narrow:

1. `@argui/core`
2. `@argui/store`
3. `@argui/runtime`
4. Minimal tests and fixtures

Do not build React components until the event protocol, runtime, and store have enough tests to feel stable. Those three layers are the hardest to change later, so they should be designed and validated first.
