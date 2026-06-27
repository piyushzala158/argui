import type { ArguiEvent, ArguiState } from "@argui/core";
import { createArguiRuntime } from "@argui/runtime";
import { selectMessageParts, selectPart, selectThreadMessages } from "@argui/store";

const THREAD_ID = "benchmark-thread";
const RUN_ID = "benchmark-run";

type BenchmarkScenario = {
  readonly name: string;
  readonly eventCount: number;
  createStream(): AsyncIterable<ArguiEvent>;
  select(state: ArguiState): unknown;
};

type BenchmarkResult = {
  readonly scenario: string;
  readonly events: number;
  readonly milliseconds: number;
  readonly notifications: number;
  readonly selectorRuns: number;
  readonly renderProxyChanges: number;
  readonly finalMessages: number;
  readonly finalParts: number;
  readonly heapUsedMb: number | "n/a";
};

const scenarios: readonly BenchmarkScenario[] = [
  {
    name: "10,000 streamed text deltas",
    eventCount: 10_004,
    createStream: () => textDeltaStream(10_000),
    select: (state) => selectPart(state, "part-stream")?.content.length ?? 0
  },
  {
    name: "1,000 messages",
    eventCount: 2_000,
    createStream: () => manyMessagesStream(1_000),
    select: (state) => selectThreadMessages(state, THREAD_ID)
  },
  {
    name: "100 tool calls",
    eventCount: 401,
    createStream: () => toolCallsStream(100),
    select: (state) => Object.keys(state.tools).length
  },
  {
    name: "20 agents with steps",
    eventCount: 122,
    createStream: () => agentsStream(20, 4),
    select: (state) => Object.keys(state.agentSteps).length
  },
  {
    name: "mixed chat/tool/artifact stream",
    eventCount: 500,
    createStream: () => mixedStream(50),
    select: (state) => selectMessageParts(state, "mixed-message-0")
  }
];

const results: BenchmarkResult[] = [];

for (const scenario of scenarios) {
  results.push(await runScenario(scenario));
}

console.table(results);

async function runScenario(scenario: BenchmarkScenario): Promise<BenchmarkResult> {
  const runtime = createArguiRuntime({ batchMode: "timer", batchIntervalMs: 0 });
  let notifications = 0;
  let selectorRuns = 0;
  let renderProxyChanges = 0;
  let previousSelected: unknown;

  runtime.subscribe((state) => {
    notifications += 1;
    selectorRuns += 1;
    const selected = scenario.select(state);
    if (!Object.is(previousSelected, selected)) {
      renderProxyChanges += 1;
      previousSelected = selected;
    }
  });

  const startedAt = performance.now();
  const run = runtime.start(() => scenario.createStream(), { runId: RUN_ID });
  await run.done;
  const state = runtime.getSnapshot();
  const finishedAt = performance.now();

  return {
    scenario: scenario.name,
    events: scenario.eventCount,
    milliseconds: Math.round((finishedAt - startedAt) * 100) / 100,
    notifications,
    selectorRuns,
    renderProxyChanges,
    finalMessages: Object.keys(state.messages).length,
    finalParts: Object.keys(state.parts).length,
    heapUsedMb: readHeapUsedMb()
  };
}

async function* textDeltaStream(count: number): AsyncIterable<ArguiEvent> {
  await Promise.resolve();
  yield event("message.start", { id: "message-stream", threadId: THREAD_ID, role: "assistant" });
  yield event("text.start", { id: "part-stream", messageId: "message-stream" });
  for (let index = 0; index < count; index += 1) {
    yield event("text.delta", { id: "part-stream", delta: "x" });
  }
  yield event("text.end", { id: "part-stream" });
  yield event("message.end", { id: "message-stream" });
}

async function* manyMessagesStream(count: number): AsyncIterable<ArguiEvent> {
  await Promise.resolve();
  for (let index = 0; index < count; index += 1) {
    const messageId = `message-${index}`;
    yield event("message.start", { id: messageId, threadId: THREAD_ID, role: "assistant" });
    yield event("message.end", { id: messageId });
  }
}

async function* toolCallsStream(count: number): AsyncIterable<ArguiEvent> {
  await Promise.resolve();
  yield event("message.start", { id: "message-tools", threadId: THREAD_ID, role: "assistant" });
  for (let index = 0; index < count; index += 1) {
    const toolId = `tool-${index}`;
    yield event("tool.start", { id: toolId, name: "benchmark-tool", messageId: "message-tools" });
    yield event("tool.progress", { id: toolId, progress: 0.5 });
    yield event("tool.result", { id: toolId, output: { ok: true, index } });
    yield event("tool.end", { id: toolId });
  }
  yield event("message.end", { id: "message-tools" });
}

async function* agentsStream(agentCount: number, stepsPerAgent: number): AsyncIterable<ArguiEvent> {
  await Promise.resolve();
  yield event("message.start", { id: "message-agents", threadId: THREAD_ID, role: "assistant" });
  for (let agentIndex = 0; agentIndex < agentCount; agentIndex += 1) {
    const agentId = `agent-${agentIndex}`;
    yield event("agent.start", { id: agentId, name: `Agent ${agentIndex}`, messageId: "message-agents" });
    for (let stepIndex = 0; stepIndex < stepsPerAgent; stepIndex += 1) {
      yield event("agent.step", {
        id: `${agentId}-step-${stepIndex}`,
        agentId,
        title: `Step ${stepIndex}`,
        status: "complete"
      });
    }
    yield event("agent.end", { id: agentId });
  }
  yield event("message.end", { id: "message-agents" });
}

async function* mixedStream(count: number): AsyncIterable<ArguiEvent> {
  await Promise.resolve();
  for (let index = 0; index < count; index += 1) {
    const messageId = `mixed-message-${index}`;
    const partId = `mixed-part-${index}`;
    const toolId = `mixed-tool-${index}`;
    const artifactId = `mixed-artifact-${index}`;

    yield event("message.start", { id: messageId, threadId: THREAD_ID, role: "assistant" });
    yield event("text.start", { id: partId, messageId });
    yield event("text.delta", { id: partId, delta: `Message ${index}` });
    yield event("tool.start", { id: toolId, name: "lookup", messageId });
    yield event("tool.result", { id: toolId, output: { index } });
    yield event("tool.end", { id: toolId });
    yield event("artifact.create", { id: artifactId, type: "json", messageId, content: { index } });
    yield event("artifact.end", { id: artifactId });
    yield event("text.end", { id: partId });
    yield event("message.end", { id: messageId });
  }
}

function event<TType extends ArguiEvent["type"]>(
  type: TType,
  payload: Extract<ArguiEvent, { type: TType }>["payload"]
): Extract<ArguiEvent, { type: TType }> {
  return {
    id: `${type}-${Math.random().toString(16).slice(2)}`,
    type,
    runId: RUN_ID,
    threadId: THREAD_ID,
    timestamp: Date.now(),
    payload
  } as Extract<ArguiEvent, { type: TType }>;
}

function readHeapUsedMb(): number | "n/a" {
  const processLike = (globalThis as {
    readonly process?: { memoryUsage?(): { readonly heapUsed: number } };
  }).process;
  const heapUsed = processLike?.memoryUsage?.().heapUsed;
  return heapUsed === undefined ? "n/a" : Math.round((heapUsed / 1024 / 1024) * 100) / 100;
}
