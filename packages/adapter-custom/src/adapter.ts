import type { ArguiAdapter, ArguiEvent } from "@argui/core";

export type CustomAdapterOptions<TInput, TOptions = unknown> = {
  readonly provider?: string;
  stream(input: TInput, options?: TOptions): AsyncIterable<ArguiEvent>;
};

export type EventMapperContext = {
  readonly runId: string;
  createId(prefix?: string): string;
};

export type EventMapperResult = ArguiEvent | readonly ArguiEvent[] | undefined;

export type EventMapperOptions<TEvent> = {
  readonly provider?: string;
  readonly runId?: string;
  map(event: TEvent, context: EventMapperContext): EventMapperResult;
};

export function createCustomAdapter<TInput, TOptions = unknown>(
  options: CustomAdapterOptions<TInput, TOptions>
): ArguiAdapter<TInput, TOptions> {
  return {
    provider: options.provider ?? "custom",
    stream(input, streamOptions) {
      return options.stream(input, streamOptions);
    }
  };
}

export function createEventMapper<TEvent>(
  options: EventMapperOptions<TEvent>
): ArguiAdapter<AsyncIterable<TEvent>> {
  return createCustomAdapter({
    provider: options.provider ?? "custom-event-mapper",
    async *stream(input) {
      const context: EventMapperContext = {
        runId: options.runId ?? createId("run"),
        createId
      };

      for await (const event of input) {
        const mapped = options.map(event, context);
        if (mapped === undefined) {
          continue;
        }

        if (Array.isArray(mapped)) {
          yield* mapped;
        } else {
          yield mapped;
        }
      }
    }
  });
}

export function createFinalTextEvents(options: {
  readonly text: string;
  readonly runId?: string;
  readonly threadId: string;
  readonly messageId?: string;
  readonly partId?: string;
}): readonly ArguiEvent[] {
  const runId = options.runId ?? createId("run");
  const messageId = options.messageId ?? createId("message");
  const partId = options.partId ?? createId("part");
  const timestamp = Date.now();

  return [
    {
      id: createId("event"),
      type: "message.start",
      runId,
      threadId: options.threadId,
      timestamp,
      payload: { id: messageId, threadId: options.threadId, role: "assistant" }
    },
    {
      id: createId("event"),
      type: "text.start",
      runId,
      threadId: options.threadId,
      timestamp,
      payload: { id: partId, messageId }
    },
    {
      id: createId("event"),
      type: "text.delta",
      runId,
      threadId: options.threadId,
      timestamp,
      payload: { id: partId, delta: options.text }
    },
    {
      id: createId("event"),
      type: "text.end",
      runId,
      threadId: options.threadId,
      timestamp,
      payload: { id: partId }
    },
    {
      id: createId("event"),
      type: "message.end",
      runId,
      threadId: options.threadId,
      timestamp,
      payload: { id: messageId }
    }
  ];
}

function createId(prefix = "argui"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

