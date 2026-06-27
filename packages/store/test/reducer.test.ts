import { describe, expect, it } from "vitest";
import { createInitialState, reduceArguiEvent, selectMessageParts, selectThreadMessages } from "../src/index.js";
import type { ArguiEvent } from "@argui/core";

const base = {
  id: "event-1",
  runId: "run-1",
  timestamp: 1
} as const;

describe("@argui/store reducer", () => {
  it("normalizes threads, messages, and streaming text parts", () => {
    const events: readonly ArguiEvent[] = [
      {
        ...base,
        type: "message.start",
        payload: { id: "message-1", threadId: "thread-1", role: "assistant" }
      },
      {
        ...base,
        id: "event-2",
        type: "text.start",
        payload: { id: "part-1", messageId: "message-1" }
      },
      {
        ...base,
        id: "event-3",
        type: "text.delta",
        payload: { id: "part-1", delta: "Hel" }
      },
      {
        ...base,
        id: "event-4",
        type: "text.delta",
        payload: { id: "part-1", delta: "lo" }
      },
      {
        ...base,
        id: "event-5",
        type: "text.end",
        payload: { id: "part-1" }
      }
    ];

    const state = events.reduce(reduceArguiEvent, createInitialState());

    expect(state.messages["message-1"]?.threadId).toBe("thread-1");
    expect(state.parts["part-1"]?.content).toBe("Hello");
    expect(state.parts["part-1"]?.status).toBe("complete");
    expect(selectThreadMessages(state, "thread-1")).toHaveLength(1);
    expect(selectMessageParts(state, "message-1")).toHaveLength(1);
  });

  it("preserves unaffected branches during streaming updates", () => {
    const state = reduceArguiEvent(createInitialState(), {
      ...base,
      type: "text.start",
      payload: { id: "part-1", messageId: "message-1" }
    });

    const nextState = reduceArguiEvent(state, {
      ...base,
      id: "event-2",
      type: "text.delta",
      payload: { id: "part-1", delta: "A" }
    });

    expect(nextState.messages).toBe(state.messages);
    expect(nextState.threads).toBe(state.threads);
    expect(nextState.parts).not.toBe(state.parts);
  });

  it("removes attachments from relationship indexes", () => {
    const withAttachment = reduceArguiEvent(createInitialState(), {
      ...base,
      type: "attachment.add",
      payload: { id: "attachment-1", messageId: "message-1", name: "brief.pdf" }
    });

    const withoutAttachment = reduceArguiEvent(withAttachment, {
      ...base,
      id: "event-2",
      type: "attachment.remove",
      payload: { id: "attachment-1" }
    });

    expect(withoutAttachment.attachments["attachment-1"]).toBeUndefined();
    expect(withoutAttachment.indexes.messageAttachments["message-1"]).toEqual([]);
  });

  it("keeps empty relationship selector arrays referentially stable", () => {
    const state = createInitialState();

    expect(selectThreadMessages(state, "missing-thread")).toBe(
      selectThreadMessages(state, "another-missing-thread")
    );
    expect(selectMessageParts(state, "missing-message")).toBe(
      selectMessageParts(state, "another-missing-message")
    );
  });

  it("keeps thread message selector results stable during text deltas", () => {
    const events: readonly ArguiEvent[] = [
      {
        ...base,
        type: "message.start",
        payload: { id: "message-1", threadId: "thread-1", role: "assistant" }
      },
      {
        ...base,
        id: "event-2",
        type: "text.start",
        payload: { id: "part-1", messageId: "message-1" }
      }
    ];
    const state = events.reduce(reduceArguiEvent, createInitialState());

    const messages = selectThreadMessages(state, "thread-1");
    const nextState = reduceArguiEvent(state, {
      ...base,
      id: "event-3",
      type: "text.delta",
      payload: { id: "part-1", delta: "A" }
    });

    expect(selectThreadMessages(nextState, "thread-1")).toBe(messages);
  });

  it("keeps message part selector results stable for unrelated part updates", () => {
    const events: readonly ArguiEvent[] = [
      {
        ...base,
        type: "message.start",
        payload: { id: "message-1", threadId: "thread-1", role: "assistant" }
      },
      {
        ...base,
        id: "event-2",
        type: "text.start",
        payload: { id: "part-1", messageId: "message-1" }
      },
      {
        ...base,
        id: "event-3",
        type: "message.start",
        payload: { id: "message-2", threadId: "thread-1", role: "assistant" }
      },
      {
        ...base,
        id: "event-4",
        type: "text.start",
        payload: { id: "part-2", messageId: "message-2" }
      }
    ];
    const state = events.reduce(reduceArguiEvent, createInitialState());

    const messageOneParts = selectMessageParts(state, "message-1");
    const nextState = reduceArguiEvent(state, {
      ...base,
      id: "event-5",
      type: "text.delta",
      payload: { id: "part-2", delta: "B" }
    });

    expect(selectMessageParts(nextState, "message-1")).toBe(messageOneParts);
  });
});
