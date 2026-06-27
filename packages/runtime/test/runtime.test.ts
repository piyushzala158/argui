import { describe, expect, it } from "vitest";
import type { ArguiEvent } from "@argui/core";
import { createArguiRuntime, RUNTIME_ERROR_CODES } from "../src/index.js";

const event: ArguiEvent = {
  id: "event-1",
  type: "message.start",
  runId: "run-1",
  timestamp: 1,
  payload: { id: "message-1", threadId: "thread-1", role: "assistant" }
};

async function* events(): AsyncIterable<ArguiEvent> {
  await Promise.resolve();
  yield event;
}

describe("@argui/runtime", () => {
  it("consumes an async event stream and updates state", async () => {
    const runtime = createArguiRuntime();
    const run = runtime.start(events(), { runId: "run-1" });

    await run.done;

    expect(run.getStatus()).toBe("complete");
    expect(runtime.getSnapshot().messages["message-1"]?.threadId).toBe("thread-1");
  });

  it("batches subscriber notifications", async () => {
    const runtime = createArguiRuntime({ batchIntervalMs: 0 });
    const batches: number[] = [];

    runtime.subscribe((_state, batch) => {
      batches.push(batch.length);
    });

    const run = runtime.start(async function* stream() {
      await Promise.resolve();
      yield event;
      yield {
        id: "event-2",
        type: "text.start",
        runId: "run-1",
        timestamp: 2,
        payload: { id: "part-1", messageId: "message-1" }
      };
    }());

    await run.done;

    expect(batches).toEqual([2]);
  });

  it("supports cancellation", async () => {
    const runtime = createArguiRuntime();

    async function* stream(): AsyncIterable<ArguiEvent> {
      yield event;
      await new Promise((resolve) => setTimeout(resolve, 20));
      yield {
        id: "event-2",
        type: "message.end",
        runId: "run-1",
        timestamp: 2,
        payload: { id: "message-1" }
      };
    }

    const run = runtime.start(stream(), { runId: "run-1" });
    run.cancel();
    await run.done;

    expect(run.getStatus()).toBe("cancelled");
  });

  it("retries replayable source factories", async () => {
    const runtime = createArguiRuntime();
    let starts = 0;
    const source = () => {
      starts += 1;
      return events();
    };

    const run = runtime.start(source, { runId: "run-1" });
    await run.done;
    const retry = runtime.retry("run-1");
    await retry.done;

    expect(starts).toBe(2);
    expect(retry.getStatus()).toBe("complete");
  });

  it("throws a typed error when retrying a one-shot stream", async () => {
    const runtime = createArguiRuntime();
    const run = runtime.start(events(), { runId: "run-1" });
    await run.done;

    try {
      runtime.retry("run-1");
      throw new Error("Expected retry to throw");
    } catch (error) {
      expect(error).toMatchObject({ code: RUNTIME_ERROR_CODES.retrySourceUnavailable });
    }
  });
});
