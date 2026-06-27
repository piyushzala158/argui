import type {
  AgentRecord,
  ArguiState,
  ArtifactRecord,
  AttachmentRecord,
  CitationRecord,
  MessageRecord,
  PartRecord,
  ThreadRecord,
  ToolRecord
} from "@argui/core";

export function selectThread(state: ArguiState, threadId: string): ThreadRecord | undefined {
  return state.threads[threadId];
}

export function selectMessage(state: ArguiState, messageId: string): MessageRecord | undefined {
  return state.messages[messageId];
}

export function selectPart(state: ArguiState, partId: string): PartRecord | undefined {
  return state.parts[partId];
}

export function selectTool(state: ArguiState, toolId: string): ToolRecord | undefined {
  return state.tools[toolId];
}

export function selectAgent(state: ArguiState, agentId: string): AgentRecord | undefined {
  return state.agents[agentId];
}

export function selectArtifact(state: ArguiState, artifactId: string): ArtifactRecord | undefined {
  return state.artifacts[artifactId];
}

export function selectAttachment(state: ArguiState, attachmentId: string): AttachmentRecord | undefined {
  return state.attachments[attachmentId];
}

export function selectCitation(state: ArguiState, citationId: string): CitationRecord | undefined {
  return state.citations[citationId];
}

export function selectThreadMessages(state: ArguiState, threadId: string): readonly MessageRecord[] {
  return idsToRecords(state.indexes.threadMessages[threadId], state.messages);
}

export function selectMessageParts(state: ArguiState, messageId: string): readonly PartRecord[] {
  return idsToRecords(state.indexes.messageParts[messageId], state.parts);
}

function idsToRecords<TRecord>(
  ids: readonly string[] | undefined,
  records: Readonly<Record<string, TRecord>>
): readonly TRecord[] {
  if (ids === undefined) {
    return [];
  }

  return ids.flatMap((id) => {
    const record = records[id];
    return record === undefined ? [] : [record];
  });
}

