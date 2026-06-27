import type {
  AgentRecord,
  ArguiState,
  ArtifactRecord,
  AttachmentRecord,
  CitationRecord,
  MessageRecord,
  PartRecord,
  RuntimeRun,
  ToolRecord,
} from "@argui/core";
import { createArguiRuntime } from "@argui/runtime";
import { selectMessageParts, selectThreadMessages } from "@argui/store";
import { useState } from "react";
import {
  getScenario,
  SCENARIOS,
  type PlaygroundScenario,
} from "./fake-streams";
import { useRuntimeSnapshot } from "./use-runtime-snapshot";

const THREAD_ID = "playground-thread";
const RUN_ID = "playground-run";

export function App() {
  const [runtime, setRuntime] = useState(() =>
    createArguiRuntime({ id: "argui-playground", batchIntervalMs: 24 }),
  );
  const [activeRun, setActiveRun] = useState<RuntimeRun | undefined>();
  const [selectedScenario, setSelectedScenario] =
    useState<PlaygroundScenario>("text");
  const { state, eventLog } = useRuntimeSnapshot(runtime);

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

  function resetRuntime() {
    activeRun?.cancel();
    setActiveRun(undefined);
    setRuntime(
      createArguiRuntime({ id: "argui-playground", batchIntervalMs: 24 }),
    );
  }

  const isRunning = activeRun?.getStatus() === "running";
  const messages = selectThreadMessages(state, THREAD_ID);

  return (
    <main className="shell">
      <section className="toolbar" aria-label="Playground controls">
        <div>
          <p className="eyebrow">Argui playground</p>
          <h1>Runtime and store harness</h1>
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
          <button type="button" onClick={resetRuntime}>
            Reset
          </button>
        </div>
      </section>

      <p className="scenario-copy">
        {getScenario(selectedScenario).description}
      </p>

      <section className="grid">
        <article className="panel">
          <h2>Rendered state</h2>
          {messages.length === 0 ? (
            <p className="empty">
              Start a scenario to see normalized Argui state rendered through
              manual selectors.
            </p>
          ) : (
            <MessageList messages={messages} state={state} />
          )}
        </article>

        <article className="panel">
          <h2>Event batches</h2>
          {eventLog.length === 0 ? (
            <p className="empty">No runtime notifications yet.</p>
          ) : (
            <ol className="event-log">
              {eventLog.map((batch) => (
                <li key={batch.id}>
                  <strong>Batch {batch.id}</strong>
                  <span>{batch.eventTypes.join(", ")}</span>
                </li>
              ))}
            </ol>
          )}
        </article>
      </section>

      <section className="grid">
        <RecordPanel
          title="Tools"
          records={state.tools}
          renderRecord={renderTool}
        />
        <RecordPanel
          title="Agents"
          records={state.agents}
          renderRecord={renderAgent}
        />
        <RecordPanel
          title="Artifacts"
          records={state.artifacts}
          renderRecord={renderArtifact}
        />
        <RecordPanel
          title="Attachments"
          records={state.attachments}
          renderRecord={renderAttachment}
        />
        <RecordPanel
          title="Citations"
          records={state.citations}
          renderRecord={renderCitation}
        />
      </section>

      <details className="debug">
        <summary>Raw normalized store</summary>
        <pre>{JSON.stringify(state, null, 2)}</pre>
      </details>
    </main>
  );
}

function MessageList({
  messages,
  state,
}: {
  readonly messages: readonly MessageRecord[];
  readonly state: ArguiState;
}) {
  return (
    <div className="messages">
      {messages.map((message) => (
        <section className="message" key={message.id}>
          <header>
            <strong>{message.role}</strong>
            <span>{message.status}</span>
          </header>
          <PartList parts={selectMessageParts(state, message.id)} />
        </section>
      ))}
    </div>
  );
}

function PartList({ parts }: { readonly parts: readonly PartRecord[] }) {
  if (parts.length === 0) {
    return <p className="empty">No parts for this message.</p>;
  }

  return (
    <div className="parts">
      {parts.map((part) => (
        <article className="part" key={part.id}>
          <span>{part.type}</span>
          <p>{part.content || "(empty)"}</p>
        </article>
      ))}
    </div>
  );
}

function RecordPanel<TRecord>({
  title,
  records,
  renderRecord,
}: {
  readonly title: string;
  readonly records: Readonly<Record<string, TRecord>>;
  readonly renderRecord: (record: TRecord) => string;
}) {
  const values = Object.values(records);

  return (
    <article className="panel compact">
      <h2>{title}</h2>
      {values.length === 0 ? (
        <p className="empty">None yet.</p>
      ) : (
        <ul className="records">
          {values.map((record, index) => (
            <li key={index}>{renderRecord(record)}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function renderTool(tool: ToolRecord): string {
  return `${tool.name} -> ${tool.status}`;
}

function renderAgent(agent: AgentRecord): string {
  return `${agent.name ?? agent.id} -> ${agent.status}`;
}

function renderArtifact(artifact: ArtifactRecord): string {
  return `${artifact.title ?? artifact.id} (${artifact.type}) -> ${artifact.status}`;
}

function renderAttachment(attachment: AttachmentRecord): string {
  return `${attachment.name}${attachment.mediaType === undefined ? "" : ` (${attachment.mediaType})`}`;
}

function renderCitation(citation: CitationRecord): string {
  return citation.title ?? citation.source ?? citation.id;
}
