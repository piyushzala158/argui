import type {
  AgentId,
  ArtifactId,
  AttachmentId,
  CitationId,
  EventId,
  MessageId,
  PartId,
  RunId,
  ThreadId,
  ToolId
} from "./ids.js";
import type { ArguiError, ArguiMetadata } from "./shared.js";
import type { MessageRole, PartKind } from "./entities.js";

/**
 * Every provider-specific chunk should be normalized into this event shape
 * before it reaches the runtime or store.
 */
export type ArguiEventBase<TType extends string, TPayload = unknown> = {
  readonly id: EventId;
  readonly type: TType;
  readonly runId: RunId;
  readonly threadId?: ThreadId;
  readonly messageId?: MessageId;
  readonly partId?: PartId;
  readonly agentId?: AgentId;
  readonly parentId?: string;
  readonly sequence?: number;
  readonly timestamp?: number;
  readonly source?: string;
  readonly metadata?: ArguiMetadata;
  readonly payload: TPayload;
};

export type RunStartEvent = ArguiEventBase<"run.start", { readonly threadId?: ThreadId }>;
export type RunEndEvent = ArguiEventBase<"run.end", { readonly reason?: string }>;
export type RunErrorEvent = ArguiEventBase<"run.error", { readonly error: ArguiError }>;

export type MessageStartEvent = ArguiEventBase<
  "message.start",
  { readonly id: MessageId; readonly threadId: ThreadId; readonly role: MessageRole }
>;
export type MessageEndEvent = ArguiEventBase<"message.end", { readonly id: MessageId }>;

export type TextStartEvent = ArguiEventBase<
  "text.start",
  { readonly id: PartId; readonly messageId: MessageId; readonly kind?: Extract<PartKind, "text"> }
>;
export type TextDeltaEvent = ArguiEventBase<"text.delta", { readonly id: PartId; readonly delta: string }>;
export type TextEndEvent = ArguiEventBase<"text.end", { readonly id: PartId }>;

export type MarkdownDeltaEvent = ArguiEventBase<
  "markdown.delta",
  { readonly id: PartId; readonly messageId: MessageId; readonly delta: string }
>;
export type MarkdownEndEvent = ArguiEventBase<"markdown.end", { readonly id: PartId }>;

export type ToolStartEvent = ArguiEventBase<
  "tool.start",
  { readonly id: ToolId; readonly name: string; readonly messageId?: MessageId; readonly input?: unknown }
>;
export type ToolProgressEvent = ArguiEventBase<
  "tool.progress",
  { readonly id: ToolId; readonly progress?: number; readonly message?: string }
>;
export type ToolResultEvent = ArguiEventBase<"tool.result", { readonly id: ToolId; readonly output: unknown }>;
export type ToolEndEvent = ArguiEventBase<"tool.end", { readonly id: ToolId; readonly error?: ArguiError }>;

export type AgentStartEvent = ArguiEventBase<
  "agent.start",
  { readonly id: AgentId; readonly name?: string; readonly messageId?: MessageId }
>;
export type AgentStepEvent = ArguiEventBase<
  "agent.step",
  { readonly id: string; readonly agentId: AgentId; readonly title: string; readonly status?: "streaming" | "complete" | "error" }
>;
export type AgentEndEvent = ArguiEventBase<"agent.end", { readonly id: AgentId; readonly error?: ArguiError }>;

export type ArtifactCreateEvent = ArguiEventBase<
  "artifact.create",
  { readonly id: ArtifactId; readonly type: string; readonly messageId?: MessageId; readonly title?: string; readonly content?: unknown }
>;
export type ArtifactUpdateEvent = ArguiEventBase<"artifact.update", { readonly id: ArtifactId; readonly content: unknown }>;
export type ArtifactEndEvent = ArguiEventBase<"artifact.end", { readonly id: ArtifactId }>;

export type ImageCreateEvent = ArguiEventBase<
  "image.create",
  { readonly id: PartId; readonly messageId: MessageId; readonly url: string; readonly alt?: string }
>;

export type CitationAddEvent = ArguiEventBase<
  "citation.add",
  { readonly id: CitationId; readonly messageId?: MessageId; readonly url?: string; readonly title?: string; readonly source?: string; readonly quote?: string }
>;

export type AttachmentAddEvent = ArguiEventBase<
  "attachment.add",
  { readonly id: AttachmentId; readonly messageId?: MessageId; readonly name: string; readonly mediaType?: string; readonly url?: string; readonly size?: number }
>;
export type AttachmentRemoveEvent = ArguiEventBase<"attachment.remove", { readonly id: AttachmentId }>;

export type ThinkingStartEvent = ArguiEventBase<"thinking.start", { readonly id: PartId; readonly messageId: MessageId }>;
export type ThinkingDeltaEvent = ArguiEventBase<"thinking.delta", { readonly id: PartId; readonly delta: string }>;
export type ThinkingEndEvent = ArguiEventBase<"thinking.end", { readonly id: PartId }>;

export type ReasoningStartEvent = ArguiEventBase<"reasoning.start", { readonly id: PartId; readonly messageId: MessageId }>;
export type ReasoningDeltaEvent = ArguiEventBase<"reasoning.delta", { readonly id: PartId; readonly delta: string }>;
export type ReasoningEndEvent = ArguiEventBase<"reasoning.end", { readonly id: PartId }>;

export type ErrorEvent = ArguiEventBase<"error", { readonly error: ArguiError }>;
export type CustomEvent<TPayload = unknown> = ArguiEventBase<"custom", { readonly name: string; readonly data: TPayload }>;

export type ArguiEvent =
  | RunStartEvent
  | RunEndEvent
  | RunErrorEvent
  | MessageStartEvent
  | MessageEndEvent
  | TextStartEvent
  | TextDeltaEvent
  | TextEndEvent
  | MarkdownDeltaEvent
  | MarkdownEndEvent
  | ToolStartEvent
  | ToolProgressEvent
  | ToolResultEvent
  | ToolEndEvent
  | AgentStartEvent
  | AgentStepEvent
  | AgentEndEvent
  | ArtifactCreateEvent
  | ArtifactUpdateEvent
  | ArtifactEndEvent
  | ImageCreateEvent
  | CitationAddEvent
  | AttachmentAddEvent
  | AttachmentRemoveEvent
  | ThinkingStartEvent
  | ThinkingDeltaEvent
  | ThinkingEndEvent
  | ReasoningStartEvent
  | ReasoningDeltaEvent
  | ReasoningEndEvent
  | ErrorEvent
  | CustomEvent;

export type ArguiEventType = ArguiEvent["type"];
