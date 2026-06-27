import { describe, expect, it } from "vitest";
import { createEventMapper, createFinalTextEvents } from "../src/index.js";

describe("@argui/adapter-custom", () => {
  it("maps custom events into Argui events", async () => {
    const adapter = createEventMapper<{ readonly kind: "chunk"; readonly text: string }>({
      map(event, context) {
        return {
          id: context.createId("event"),
          type: "text.delta",
          runId: context.runId,
          payload: { id: "part-1", delta: event.text }
        };
      }
    });

    async function* input() {
      await Promise.resolve();
      yield { kind: "chunk" as const, text: "Hello" };
    }

    const events = [];
    for await (const event of adapter.stream(input())) {
      events.push(event);
    }

    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe("text.delta");
  });

  it("creates final text event sequences", () => {
    const events = createFinalTextEvents({ threadId: "thread-1", text: "Done" });

    expect(events.map((event) => event.type)).toEqual([
      "message.start",
      "text.start",
      "text.delta",
      "text.end",
      "message.end"
    ]);
  });
});
