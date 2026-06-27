import type { ArguiEvent, RuntimeEventInput, RuntimeRun } from "@argui/core";
import { useState } from "react";
import { useRuntime } from "./hooks.js";

export type ComposerSubmitInput = {
  readonly threadId: string;
  readonly text: string;
};

export type UseComposerOptions = {
  readonly threadId: string;
  readonly onSubmit?: (input: ComposerSubmitInput) => RuntimeEventInput | undefined;
};

export type ComposerState = {
  readonly text: string;
  readonly isRunning: boolean;
  readonly activeRun: RuntimeRun | undefined;
  setText(text: string): void;
  submit(): RuntimeRun | undefined;
  cancel(): void;
  retry(): RuntimeRun | undefined;
};

export function useComposer(options: UseComposerOptions): ComposerState {
  const runtime = useRuntime();
  const [text, setText] = useState("");
  const [activeRun, setActiveRun] = useState<RuntimeRun | undefined>();
  const [lastRunId, setLastRunId] = useState<string | undefined>();

  function submit(): RuntimeRun | undefined {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      return undefined;
    }

    for (const event of createUserMessageEvents(options.threadId, trimmed)) {
      runtime.dispatch(event);
    }
    setText("");

    const source = options.onSubmit?.({ threadId: options.threadId, text: trimmed });
    if (source === undefined) {
      return undefined;
    }

    const run = runtime.start(source);
    setLastRunId(run.id);
    setActiveRun(run);
    void run.done.finally(() => {
      setActiveRun((current) => (current?.id === run.id ? undefined : current));
    });
    return run;
  }

  function cancel(): void {
    activeRun?.cancel();
  }

  function retry(): RuntimeRun | undefined {
    if (lastRunId === undefined) {
      return undefined;
    }

    const run = runtime.retry(lastRunId);
    setActiveRun(run);
    void run.done.finally(() => {
      setActiveRun((current) => (current?.id === run.id ? undefined : current));
    });
    return run;
  }

  return {
    text,
    isRunning: activeRun?.getStatus() === "running",
    activeRun,
    setText,
    submit,
    cancel,
    retry
  };
}

function createUserMessageEvents(threadId: string, text: string): readonly ArguiEvent[] {
  const timestamp = Date.now();
  const messageId = `user-message-${Date.now()}`;
  const partId = `user-part-${Date.now()}`;
  const runId = `user-run-${Date.now()}`;

  return [
    {
      id: `event-${messageId}-start`,
      type: "message.start",
      runId,
      threadId,
      timestamp,
      payload: {
        id: messageId,
        threadId,
        role: "user"
      }
    },
    {
      id: `event-${partId}-start`,
      type: "text.start",
      runId,
      threadId,
      timestamp,
      payload: { id: partId, messageId }
    },
    {
      id: `event-${partId}-delta`,
      type: "text.delta",
      runId,
      threadId,
      timestamp,
      payload: { id: partId, delta: text }
    },
    {
      id: `event-${partId}-end`,
      type: "text.end",
      runId,
      threadId,
      timestamp,
      payload: { id: partId }
    },
    {
      id: `event-${messageId}-end`,
      type: "message.end",
      runId,
      threadId,
      timestamp,
      payload: { id: messageId }
    }
  ];
}
