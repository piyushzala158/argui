import type { ArguiEvent, ArguiRuntime, ArtifactRecord, RuntimeRun } from "@argui/core";
import { ArguiProvider, useArguiState } from "@argui/react";
import { createInlineRenderer, createArguiRegistry } from "@argui/registry";
import { createArguiRuntime } from "@argui/runtime";
import { Artifact, AgentTimeline, Attachment, Citation, Messages, ToolCall } from "@argui/ui";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  getScenario,
  SCENARIOS,
  type PlaygroundScenario,
} from "./fake-streams";

const THREAD_ID = "playground-thread";
const RUN_ID = "playground-run";

type EventBatch = {
  readonly id: number;
  readonly eventTypes: readonly string[];
};

const weatherRegistry = createArguiRegistry();
weatherRegistry.register(
  "artifact:weather",
  createInlineRenderer(({ artifact }: { readonly artifact?: ArtifactRecord }) => (
    <article className="weather-card">
      <strong>{artifact?.title ?? "Weather"}</strong>
      <span>{JSON.stringify(artifact?.content ?? {})}</span>
    </article>
  )),
);

export function App() {
  const [runtime, setRuntime] = useState(() =>
    createArguiRuntime({ id: "argui-playground", batchIntervalMs: 24 }),
  );

  function resetRuntime() {
    setRuntime(
      createArguiRuntime({ id: "argui-playground", batchIntervalMs: 24 }),
    );
  }

  return (
    <ArguiProvider runtime={runtime} registry={weatherRegistry}>
      <Playground runtime={runtime} resetRuntime={resetRuntime} />
    </ArguiProvider>
  );
}

function Playground({
  runtime,
  resetRuntime,
}: {
  readonly runtime: ArguiRuntime;
  readonly resetRuntime: () => void;
}) {
  const [activeRun, setActiveRun] = useState<RuntimeRun | undefined>();
  const [selectedScenario, setSelectedScenario] =
    useState<PlaygroundScenario>("text");
  const state = useArguiState();

  function startScenario() {
    const scenario = getScenario(selectedScenario);
    const run = runtime.start(() => scenario.createStream(), { runId: RUN_ID });
    setActiveRun(run);
    void run.done.finally(() => {
      setActiveRun((current) => (current?.id === run.id ? undefined : current));
    });
  }

  function retryScenario() {
    try {
      const run = runtime.retry(RUN_ID);
      setActiveRun(run);
      void run.done.finally(() => {
        setActiveRun((current) =>
          current?.id === run.id ? undefined : current,
        );
      });
    } catch (error) {
      console.error(error);
    }
  }

  function reset() {
    activeRun?.cancel();
    setActiveRun(undefined);
    resetRuntime();
  }

  const isRunning = activeRun?.getStatus() === "running";
  const toolIds = Object.keys(state.tools);
  const agentIds = Object.keys(state.agents);
  const artifactIds = Object.keys(state.artifacts);
  const attachmentIds = Object.keys(state.attachments);
  const citationIds = Object.keys(state.citations);

  return (
    <main className="shell">
      <section className="toolbar" aria-label="Playground controls">
        <div>
          <p className="eyebrow">Argui playground</p>
          <h1>React SDK and UI harness</h1>
        </div>

        <label className="field">
          <span>Scenario</span>
          <select
            value={selectedScenario}
            onChange={(event) =>
              setSelectedScenario(event.target.value as PlaygroundScenario)
            }
          >
            {SCENARIOS.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.label}
              </option>
            ))}
          </select>
        </label>

        <div className="actions">
          <button type="button" onClick={startScenario} disabled={isRunning}>
            Start stream
          </button>
          <button
            type="button"
            onClick={() => activeRun?.cancel()}
            disabled={!isRunning}
          >
            Cancel
          </button>
          <button type="button" onClick={retryScenario} disabled={isRunning}>
            Retry
          </button>
          <button type="button" onClick={reset}>
            Reset
          </button>
        </div>
      </section>

      <p className="scenario-copy">
        {getScenario(selectedScenario).description}
      </p>

      <section className="grid">
        <article className="panel">
          <h2>Default UI renderers</h2>
          <Messages threadId={THREAD_ID} />
        </article>

        <article className="panel">
          <h2>Event batches</h2>
          <EventLog runtime={runtime} />
        </article>
      </section>

      <section className="grid">
        <RecordList title="Tools" ids={toolIds} render={(id) => <ToolCall toolId={id} />} />
        <RecordList title="Agents" ids={agentIds} render={(id) => <AgentTimeline agentId={id} />} />
        <RecordList title="Artifacts" ids={artifactIds} render={(id) => <Artifact artifactId={id} />} />
        <RecordList title="Attachments" ids={attachmentIds} render={(id) => <Attachment attachmentId={id} />} />
        <RecordList title="Citations" ids={citationIds} render={(id) => <Citation citationId={id} />} />
      </section>

      <details className="debug">
        <summary>Raw normalized store</summary>
        <pre>{JSON.stringify(state, null, 2)}</pre>
      </details>
    </main>
  );
}

function EventLog({ runtime }: { readonly runtime: ArguiRuntime }) {
  const [eventLog, setEventLog] = useState<readonly EventBatch[]>([]);

  useEffect(() => {
    return runtime.subscribe((_state, events) => {
      setEventLog((current) => [toEventBatch(current.length + 1, events), ...current].slice(0, 12));
    });
  }, [runtime]);

  if (eventLog.length === 0) {
    return <p className="empty">No runtime notifications yet.</p>;
  }

  return (
    <ol className="event-log">
      {eventLog.map((batch) => (
        <li key={batch.id}>
          <strong>Batch {batch.id}</strong>
          <span>{batch.eventTypes.join(", ")}</span>
        </li>
      ))}
    </ol>
  );
}

function RecordList({
  title,
  ids,
  render,
}: {
  readonly title: string;
  readonly ids: readonly string[];
  readonly render: (id: string) => ReactNode;
}) {
  return (
    <article className="panel compact">
      <h2>{title}</h2>
      {ids.length === 0 ? (
        <p className="empty">None yet.</p>
      ) : (
        <div className="records">
          {ids.map((id) => (
            <div key={id}>{render(id)}</div>
          ))}
        </div>
      )}
    </article>
  );
}

function toEventBatch(id: number, events: readonly ArguiEvent[]): EventBatch {
  return {
    id,
    eventTypes: events.map((event) => event.type),
  };
}
