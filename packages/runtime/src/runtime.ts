import type {
  ArguiEvent,
  ArguiRuntime,
  ArguiState,
  RuntimeEventInput,
  RuntimeEventSource,
  RuntimeEventSourceFactory,
  RuntimeListener,
  RuntimeRetryOptions,
  RuntimeRun,
  RuntimeRunStatus,
  RuntimeStartOptions
} from "@argui/core";
import { createArguiStore } from "@argui/store";
import { createRetrySourceUnavailableError } from "./errors.js";

export type CreateArguiRuntimeOptions = {
  readonly id?: string;
  readonly batchMode?: RuntimeBatchMode;
  readonly batchIntervalMs?: number;
  readonly store?: ReturnType<typeof createArguiStore>;
};

export type RuntimeBatchMode = "microtask" | "timer" | "animationFrame";

type RunState = {
  readonly id: string;
  readonly controller: AbortController;
  readonly source?: RuntimeEventSourceFactory;
  status: RuntimeRunStatus;
};

export function createArguiRuntime(options: CreateArguiRuntimeOptions = {}): ArguiRuntime {
  const store = options.store ?? createArguiStore();
  const id = options.id ?? "argui-runtime";
  const batchMode = options.batchMode ?? "timer";
  const batchIntervalMs = options.batchIntervalMs ?? 0;
  const listeners = new Set<RuntimeListener>();
  const runs = new Map<string, RunState>();
  let queue: ArguiEvent[] = [];
  let flushScheduled = false;
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  let animationFrameId: number | undefined;

  // Runtime subscribers observe store commits, not raw dispatch calls.
  // This keeps high-frequency stream deltas batched behind one notification.
  store.subscribe((state, events) => {
    for (const listener of listeners) {
      listener(state, events);
    }
  });

  function flush(): void {
    flushScheduled = false;
    if (flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }

    if (animationFrameId !== undefined) {
      const cancelFrame = globalThis.cancelAnimationFrame;
      if (typeof cancelFrame === "function") {
        cancelFrame(animationFrameId);
      }
      animationFrameId = undefined;
    }

    if (queue.length === 0) {
      return;
    }

    const events = queue;
    queue = [];
    store.dispatchMany(events);
  }

  function scheduleFlush(): void {
    if (flushScheduled) {
      return;
    }

    flushScheduled = true;

    if (batchMode === "microtask") {
      queueMicrotask(flush);
      return;
    }

    if (batchMode === "animationFrame") {
      const requestFrame = globalThis.requestAnimationFrame;
      if (typeof requestFrame === "function") {
        animationFrameId = requestFrame(() => flush());
        return;
      }
      flushTimer = setTimeout(flush, 16);
      return;
    }

    flushTimer = setTimeout(flush, batchIntervalMs);
  }

  function dispatch(event: ArguiEvent): void {
    queue.push(event);
    scheduleFlush();
  }

  function start(input: RuntimeEventInput, startOptions: RuntimeStartOptions = {}): RuntimeRun {
    const sourceFactory = toSourceFactory(input);
    const source = sourceFactory();
    const runId = startOptions.runId ?? createRunId();
    const controller = new AbortController();
    const runState: RunState = {
      id: runId,
      controller,
      ...(isSourceFactory(input) ? { source: sourceFactory } : {}),
      status: "running"
    };

    if (startOptions.signal !== undefined) {
      if (startOptions.signal.aborted) {
        controller.abort(startOptions.signal.reason);
      } else {
        startOptions.signal.addEventListener("abort", () => controller.abort(startOptions.signal?.reason), { once: true });
      }
    }

    runs.set(runId, runState);

    const done = pumpSource(source, runState, controller.signal).finally(() => {
      flush();
    });

    return {
      id: runId,
      done,
      getStatus() {
        return runState.status;
      },
      cancel() {
        controller.abort();
      }
    };
  }

  function cancel(runId?: string): void {
    if (runId === undefined) {
      for (const run of runs.values()) {
        run.controller.abort();
      }
      return;
    }

    runs.get(runId)?.controller.abort();
  }

  function retry(runId: string, retryOptions: RuntimeRetryOptions = {}): RuntimeRun {
    const run = runs.get(runId);
    if (run?.source === undefined) {
      throw createRetrySourceUnavailableError(runId);
    }

    return start(run.source, { ...retryOptions, runId });
  }

  async function pumpSource(source: RuntimeEventSource, run: RunState, signal: AbortSignal): Promise<void> {
    try {
      for await (const event of source) {
        // Cancellation is cooperative: sources that block between yields need
        // their own AbortSignal handling in the adapter/parser layer.
        if (signal.aborted) {
          run.status = "cancelled";
          return;
        }
        dispatch(event);
      }

      run.status = signal.aborted ? "cancelled" : "complete";
    } catch (error) {
      run.status = signal.aborted ? "cancelled" : "error";
      if (!signal.aborted) {
        throw error;
      }
    }
  }

  return {
    id,
    start,
    dispatch,
    cancel,
    retry,
    getSnapshot(): ArguiState {
      flush();
      return store.getSnapshot();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}

function isSourceFactory(input: RuntimeEventInput): input is RuntimeEventSourceFactory {
  return typeof input === "function";
}

function toSourceFactory(input: RuntimeEventInput): RuntimeEventSourceFactory {
  if (isSourceFactory(input)) {
    return input;
  }

  return () => input;
}

function createRunId(): string {
  return `run-${String(Date.now())}`;
}
