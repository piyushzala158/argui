# Argui

Headless infrastructure for building AI interfaces in React.

Argui is an open-source SDK for rendering AI interactions across any backend. It gives developers a provider-agnostic event protocol, runtime, and normalized store for AI UI patterns such as chat, agents, tools, artifacts, citations, attachments, reasoning, and custom generative components.

The goal is to let product teams build their own interface while Argui handles the hard state and streaming architecture underneath.

```text
Provider stream -> Adapter -> Argui events -> Runtime -> Store -> Your UI
```

## Why Argui

Most AI UI code starts simple:

```ts
const messages = [];
```

Then the product grows:

- streaming text
- tool calls
- agent steps
- file uploads
- citations
- generated artifacts
- retry and cancellation
- custom UI returned by models
- provider changes

At that point, `messages[]` becomes too small a model.

Argui treats every AI interaction as events, reduces those events into normalized state, and lets your UI render from that state.

## When To Use It

Use Argui when you are building:

- a custom AI chat interface
- an agent workspace
- a coding assistant UI
- a research assistant UI
- a tool-calling interface
- an artifact-based AI product
- a multi-provider AI frontend
- a UI that needs streaming, cancellation, retry, and structured state

Argui is especially useful when you do not want your frontend tied to one backend provider.

## When Not To Use It

Argui is probably too low-level if you only need:

- a static chatbot demo
- one final text response with no streaming
- a fully styled drop-in chat widget
- provider-specific UI with no plans to switch or extend

Argui is headless. It does not decide your markup, styling, layout, backend, or provider.

## Current Status

Argui is in the foundation stage.

Implemented:

- `@argui/core`: event protocol, entity models, and public contracts
- `@argui/store`: normalized immutable state, reducers, selectors, and subscriptions
- `@argui/runtime`: async event orchestration, batching, cancellation, retry, and runtime subscriptions
- `apps/playground`: a Vite React app for testing fake provider streams in a browser

Planned next:

- `@argui/react`
- headless primitives
- registry for custom renderers
- provider adapters
- plugins
- markdown/tools/artifacts packages
- docs and devtools

## Core Ideas

### 1. Everything Is An Event

Providers do not write directly to UI state. They emit or are converted into Argui events:

- `message.start`
- `text.delta`
- `tool.start`
- `tool.result`
- `agent.step`
- `artifact.update`
- `citation.add`
- `attachment.add`
- `custom`

This keeps OpenAI, LangGraph, Mastra, Vercel AI SDK, MCP, and custom streams behind one protocol.

### 2. State Is Normalized

Argui does not model UI as one nested `messages[]` array.

It stores:

- threads
- messages
- parts
- tools
- agents
- artifacts
- attachments
- citations
- relationship indexes

This makes lookup fast, streaming updates smaller, and future React selectors easier to optimize.

### 3. UI Is Yours

Argui does not ship a visual design. You can build a ChatGPT-like interface, a Linear-style workflow, a Cursor-like coding UI, a Slack-like assistant, or something totally custom.

## Installation

This package is not published yet. Use the local monorepo for now:

```sh
pnpm install
```

Once packages are published, usage will look like:

```sh
pnpm add @argui/core @argui/store @argui/runtime
```

## Basic Usage

The current foundation can be used without React hooks.

```ts
import type { ArguiEvent } from "@argui/core";
import { createArguiRuntime } from "@argui/runtime";
import { selectMessageParts, selectThreadMessages } from "@argui/store";

async function* fakeAssistantStream(): AsyncIterable<ArguiEvent> {
  yield {
    id: "event-1",
    type: "message.start",
    runId: "run-1",
    timestamp: Date.now(),
    payload: {
      id: "message-1",
      threadId: "thread-1",
      role: "assistant"
    }
  };

  yield {
    id: "event-2",
    type: "text.start",
    runId: "run-1",
    timestamp: Date.now(),
    payload: {
      id: "part-1",
      messageId: "message-1"
    }
  };

  yield {
    id: "event-3",
    type: "text.delta",
    runId: "run-1",
    timestamp: Date.now(),
    payload: {
      id: "part-1",
      delta: "Hello from Argui."
    }
  };

  yield {
    id: "event-4",
    type: "text.end",
    runId: "run-1",
    timestamp: Date.now(),
    payload: {
      id: "part-1"
    }
  };
}

const runtime = createArguiRuntime();

runtime.subscribe((state, events) => {
  console.log("Event batch:", events.map((event) => event.type));

  const messages = selectThreadMessages(state, "thread-1");
  for (const message of messages) {
    const parts = selectMessageParts(state, message.id);
    console.log(parts.map((part) => part.content).join(""));
  }
});

await runtime.start(() => fakeAssistantStream(), {
  runId: "run-1"
}).done;
```

## Testing The Product Locally

The best way to understand the current implementation is the playground.

```sh
pnpm playground
```

Open:

```text
http://localhost:5173/
```

The playground lets you test:

- streaming text
- cancellation
- retry
- tool events
- agent steps
- artifact updates
- attachments
- citations
- raw normalized store output
- runtime event batches

Build the playground:

```sh
pnpm playground:build
```

## Package Map

### `@argui/core`

Defines the public contracts:

- event types
- entity records
- runtime contracts
- parser contracts
- adapter contracts
- plugin contracts
- registry contracts
- store contracts

This package has no React dependency and no provider dependency.

### `@argui/store`

Turns events into normalized state:

- `createInitialState`
- `reduceArguiEvent`
- `createArguiStore`
- selectors such as `selectThreadMessages` and `selectMessageParts`

Use this when you want deterministic state updates from Argui events.

### `@argui/runtime`

Consumes event streams and updates the store:

- `createArguiRuntime`
- event batching
- subscriptions
- cancellation
- retry for replayable source factories

Use this when you have an `AsyncIterable<ArguiEvent>` and want it to drive UI state.

## Development

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm lint
```

## Architecture

Read [ARCHITECTURE.md](./ARCHITECTURE.md) for the package boundaries, event protocol, store model, runtime design, plugin design, adapter design, and roadmap.

Read [vision.md](./vision.md) for the product vision and design principles.

## Roadmap

Near-term:

- validate the foundation through the playground
- build `@argui/react` hooks
- add a renderer registry
- add the first provider adapter

Later:

- headless primitives
- markdown and syntax packages
- tools package
- agents package
- artifacts package
- themes
- devtools
- docs site
- benchmarks

## License

MIT
