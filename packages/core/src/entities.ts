import type {
  AgentId,
  ArtifactId,
  AttachmentId,
  CitationId,
  MessageId,
  PartId,
  RunId,
  ThreadId,
  ToolId
} from "./ids.js";
import type { ArguiError, ArguiMetadata, ArguiStatus } from "./shared.js";

export type PartKind =
  | "text"
  | "markdown"
  | "thinking"
  | "reasoning"
  | "image"
  | "tool"
  | "artifact"
  | "citation"
  | "attachment"
  | "custom";

export type ThreadRecord = {
  readonly id: ThreadId;
  readonly title?: string;
  readonly status: ArguiStatus;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
};

export type MessageRole = "system" | "user" | "assistant" | "tool" | "agent";

export type MessageRecord = {
  readonly id: MessageId;
  readonly threadId: ThreadId;
  readonly role: MessageRole;
  readonly status: ArguiStatus;
  readonly runId?: RunId;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
  readonly error?: ArguiError;
};

export type PartRecord = {
  readonly id: PartId;
  readonly messageId: MessageId;
  readonly type: PartKind;
  readonly status: ArguiStatus;
  readonly content: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
};

export type AgentRecord = {
  readonly id: AgentId;
  readonly name?: string;
  readonly status: ArguiStatus;
  readonly runId?: RunId;
  readonly messageId?: MessageId;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
  readonly error?: ArguiError;
};

export type AgentStepRecord = {
  readonly id: string;
  readonly agentId: AgentId;
  readonly title: string;
  readonly status: ArguiStatus;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
};

export type ToolRecord = {
  readonly id: ToolId;
  readonly name: string;
  readonly status: ArguiStatus;
  readonly messageId?: MessageId;
  readonly input?: unknown;
  readonly output?: unknown;
  readonly progress?: number;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
  readonly error?: ArguiError;
};

export type ArtifactRecord = {
  readonly id: ArtifactId;
  readonly type: string;
  readonly status: ArguiStatus;
  readonly messageId?: MessageId;
  readonly title?: string;
  readonly content?: unknown;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly metadata?: ArguiMetadata;
};

export type AttachmentRecord = {
  readonly id: AttachmentId;
  readonly messageId?: MessageId;
  readonly name: string;
  readonly mediaType?: string;
  readonly url?: string;
  readonly size?: number;
  readonly createdAt: number;
  readonly metadata?: ArguiMetadata;
};

export type CitationRecord = {
  readonly id: CitationId;
  readonly messageId?: MessageId;
  readonly url?: string;
  readonly title?: string;
  readonly source?: string;
  readonly quote?: string;
  readonly createdAt: number;
  readonly metadata?: ArguiMetadata;
};

