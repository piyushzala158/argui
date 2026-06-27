import type { ArguiEvent } from "@argui/core";

export type PlaygroundScenario = "text" | "tool" | "agent" | "artifact" | "references" | "lifecycle";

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
