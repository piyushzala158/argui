import { describe, expect, it } from "vitest";
import { createArguiStore } from "../src/index.js";

describe("@argui/store", () => {
  it("notifies subscribers with changed events", () => {
    const store = createArguiStore();
    const seen: number[] = [];

    const unsubscribe = store.subscribe((_state, events) => {
      seen.push(events.length);
    });

    store.dispatch({
      id: "event-1",
      type: "message.start",
      runId: "run-1",
      timestamp: 1,
      payload: { id: "message-1", threadId: "thread-1", role: "assistant" }
    });

    unsubscribe();

    expect(seen).toEqual([1]);
  });
});
