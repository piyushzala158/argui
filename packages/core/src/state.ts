import type {
  AgentRecord,
  AgentStepRecord,
  ArtifactRecord,
  AttachmentRecord,
  CitationRecord,
  MessageRecord,
  PartRecord,
  ThreadRecord,
  ToolRecord
} from "./entities.js";

export type ArguiIndexes = {
  readonly threadMessages: Readonly<Record<string, readonly string[]>>;
  readonly messageParts: Readonly<Record<string, readonly string[]>>;
  readonly agentSteps: Readonly<Record<string, readonly string[]>>;
  readonly messageTools: Readonly<Record<string, readonly string[]>>;
  readonly messageArtifacts: Readonly<Record<string, readonly string[]>>;
  readonly messageAttachments: Readonly<Record<string, readonly string[]>>;
  readonly messageCitations: Readonly<Record<string, readonly string[]>>;
};

export type ArguiState = {
  readonly threads: Readonly<Record<string, ThreadRecord>>;
  readonly messages: Readonly<Record<string, MessageRecord>>;
  readonly parts: Readonly<Record<string, PartRecord>>;
  readonly agents: Readonly<Record<string, AgentRecord>>;
  readonly agentSteps: Readonly<Record<string, AgentStepRecord>>;
  readonly tools: Readonly<Record<string, ToolRecord>>;
  readonly artifacts: Readonly<Record<string, ArtifactRecord>>;
  readonly attachments: Readonly<Record<string, AttachmentRecord>>;
  readonly citations: Readonly<Record<string, CitationRecord>>;
  readonly indexes: ArguiIndexes;
};

