import { createEventMapper } from "@argui/adapter-custom";
import type { ArguiEvent } from "@argui/core";

export type PlaygroundScenario =
  | "text"
  | "tool"
  | "agent"
  | "artifact"
  | "references"
  | "custom-backend"
  | "performance"
  | "lifecycle";

export type ScenarioDefinition = {
  readonly id: PlaygroundScenario;
  readonly label: string;
  readonly description: string;
  createStream(): AsyncIterable<ArguiEvent>;
};

const RUN_ID = "playground-run";
const THREAD_ID = "playground-thread";

const TEXT_SCENARIO: ScenarioDefinition = {
  id: "text",
  label: "Text",
  description: "Streams an assistant response through text deltas.",
  createStream: () => createTextStream()
};

export const SCENARIOS: readonly ScenarioDefinition[] = [
  TEXT_SCENARIO,
  {
    id: "tool",
    label: "Tool",
    description: "Adds a tool call, progress update, result, and final answer.",
    createStream: () => createToolStream()
  },
  {
    id: "agent",
    label: "Agent",
    description: "Shows an agent with planning, execution, and review steps.",
    createStream: () => createAgentStream()
  },
  {
    id: "artifact",
    label: "Artifact",
    description: "Creates and updates a JSON artifact while streaming text.",
    createStream: () => createArtifactStream()
  },
  {
    id: "references",
    label: "Attachment/Citation",
    description: "Adds a file attachment and citation linked to a message.",
    createStream: () => createReferenceStream()
  },
  {
    id: "custom-backend",
    label: "Custom backend",
    description: "Maps non-Argui backend events into Argui events through @argui/adapter-custom.",
    createStream: () => createCustomBackendStream()
  },
  {
    id: "performance",
    label: "Performance stream",
    description: "Streams 2,000 text deltas to exercise batching, selector stability, and render counters.",
    createStream: () => createPerformanceStream()
  },
  {
    id: "lifecycle",
    label: "Error-ish lifecycle",
    description: "Emits lifecycle/error events so we can inspect current no-op store behavior.",
    createStream: () => createLifecycleStream()
  }
];

export function getScenario(id: PlaygroundScenario): ScenarioDefinition {
  return SCENARIOS.find((scenario) => scenario.id === id) ?? TEXT_SCENARIO;
}

async function* createTextStream(): AsyncIterable<ArguiEvent> {
  yield event("message.start", { id: "message-text", threadId: THREAD_ID, role: "assistant" });
  yield event("text.start", { id: "part-text", messageId: "message-text" });

  for (const delta of ["Hello", " from", " Argui.", " This", " is", " streamed", " state."]) {
    await delay(180);
    yield event("text.delta", { id: "part-text", delta });
  }

  yield event("text.end", { id: "part-text" });
  yield event("message.end", { id: "message-text" });
}

async function* createToolStream(): AsyncIterable<ArguiEvent> {
  yield event("message.start", { id: "message-tool", threadId: THREAD_ID, role: "assistant" });
  yield event("text.start", { id: "part-tool-text", messageId: "message-tool" });
  yield event("text.delta", { id: "part-tool-text", delta: "Checking the weather tool..." });
  yield event("tool.start", {
    id: "tool-weather",
    name: "weather",
    messageId: "message-tool",
    input: { city: "Ahmedabad" }
  });
  await delay(240);
  yield event("tool.progress", { id: "tool-weather", progress: 0.5, message: "Fetching forecast" });
  await delay(240);
  yield event("tool.result", { id: "tool-weather", output: { city: "Ahmedabad", summary: "Hot and clear", tempC: 34 } });
  yield event("tool.end", { id: "tool-weather" });
  yield event("text.delta", { id: "part-tool-text", delta: " Done." });
  yield event("text.end", { id: "part-tool-text" });
  yield event("message.end", { id: "message-tool" });
}

async function* createAgentStream(): AsyncIterable<ArguiEvent> {
  yield event("message.start", { id: "message-agent", threadId: THREAD_ID, role: "assistant" });
  yield event("agent.start", { id: "agent-coder", name: "Coding Agent", messageId: "message-agent" });

  for (const step of ["Research current state", "Plan implementation", "Apply changes", "Review output"]) {
    await delay(180);
    yield event("agent.step", { id: `step-${slug(step)}`, agentId: "agent-coder", title: step, status: "complete" });
  }

  yield event("agent.end", { id: "agent-coder" });
  yield event("message.end", { id: "message-agent" });
}

async function* createArtifactStream(): AsyncIterable<ArguiEvent> {
  yield event("message.start", { id: "message-artifact", threadId: THREAD_ID, role: "assistant" });
  yield event("artifact.create", {
    id: "artifact-json",
    type: "json",
    messageId: "message-artifact",
    title: "Run summary",
    content: { status: "starting" }
  });
  await delay(220);
  yield event("artifact.update", { id: "artifact-json", content: { status: "streaming", chunks: 3 } });
  await delay(220);
  yield event("artifact.end", { id: "artifact-json" });
  yield event("message.end", { id: "message-artifact" });
}

async function* createReferenceStream(): AsyncIterable<ArguiEvent> {
  yield event("message.start", { id: "message-reference", threadId: THREAD_ID, role: "assistant" });
  yield event("attachment.add", {
    id: "attachment-brief",
    messageId: "message-reference",
    name: "architecture-brief.md",
    mediaType: "text/markdown",
    size: 2048
  });
  await delay(160);
  yield event("citation.add", {
    id: "citation-architecture",
    messageId: "message-reference",
    title: "Argui Architecture",
    source: "ARCHITECTURE.md",
    quote: "Everything that enters Argui becomes an event."
  });
  yield event("message.end", { id: "message-reference" });
}

type CustomBackendEvent =
  | { readonly kind: "start"; readonly messageId: string }
  | { readonly kind: "chunk"; readonly partId: string; readonly text: string }
  | { readonly kind: "weather"; readonly artifactId: string; readonly tempC: number }
  | { readonly kind: "done"; readonly messageId: string; readonly partId: string };

async function* customBackendEvents(): AsyncIterable<CustomBackendEvent> {
  yield { kind: "start", messageId: "message-custom" };
  yield { kind: "chunk", partId: "part-custom", text: "This stream started as a custom backend protocol. " };
  await delay(220);
  yield { kind: "weather", artifactId: "artifact-weather", tempC: 34 };
  await delay(220);
  yield { kind: "chunk", partId: "part-custom", text: "Argui mapped it into standard events." };
  yield { kind: "done", messageId: "message-custom", partId: "part-custom" };
}

function createCustomBackendStream(): AsyncIterable<ArguiEvent> {
  const adapter = createEventMapper<CustomBackendEvent>({
    runId: RUN_ID,
    map(backendEvent) {
      if (backendEvent.kind === "start") {
        return [
          event("message.start", { id: backendEvent.messageId, threadId: THREAD_ID, role: "assistant" }),
          event("text.start", { id: "part-custom", messageId: backendEvent.messageId })
        ];
      }

      if (backendEvent.kind === "chunk") {
        return event("text.delta", { id: backendEvent.partId, delta: backendEvent.text });
      }

      if (backendEvent.kind === "weather") {
        return event("artifact.create", {
          id: backendEvent.artifactId,
          type: "weather",
          messageId: "message-custom",
          title: "Weather",
          content: { city: "Ahmedabad", tempC: backendEvent.tempC }
        });
      }

      return [
        event("text.end", { id: backendEvent.partId }),
        event("artifact.end", { id: "artifact-weather" }),
        event("message.end", { id: backendEvent.messageId })
      ];
    }
  });

  return adapter.stream(customBackendEvents());
}

async function* createPerformanceStream(): AsyncIterable<ArguiEvent> {
  yield event("message.start", { id: "message-performance", threadId: THREAD_ID, role: "assistant" });
  yield event("text.start", { id: "part-performance", messageId: "message-performance" });

  for (let index = 0; index < 2_000; index += 1) {
    if (index > 0 && index % 100 === 0) {
      await delay(0);
    }
    yield event("text.delta", { id: "part-performance", delta: index % 20 === 0 ? " " : "." });
  }

  yield event("text.end", { id: "part-performance" });
  yield event("message.end", { id: "message-performance" });
}

async function* createLifecycleStream(): AsyncIterable<ArguiEvent> {
  yield event("run.start", { threadId: THREAD_ID });
  await delay(160);
  yield event("custom", { name: "provider.debug", data: { note: "Custom events are accepted but not reduced yet." } });
  await delay(160);
  yield event("error", {
    error: {
      code: "CUSTOM",
      message: "Demo error event. The current store intentionally ignores this event family.",
      recoverable: true
    }
  });
  yield event("run.end", { reason: "demo-complete" });
}

function event<TType extends ArguiEvent["type"]>(
  type: TType,
  payload: Extract<ArguiEvent, { type: TType }>["payload"]
): Extract<ArguiEvent, { type: TType }> {
  return {
    id: `${type}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    runId: RUN_ID,
    threadId: THREAD_ID,
    timestamp: Date.now(),
    payload
  } as Extract<ArguiEvent, { type: TType }>;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slug(value: string): string {
  return value.toLowerCase().replaceAll(" ", "-");
}
