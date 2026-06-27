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

const EMPTY_RECORDS: readonly never[] = [];
const MAX_RELATIONSHIP_CACHE_SIZE = 2_000;

type RelationshipCache<TRecord> = {
  readonly ids: readonly string[];
  readonly records: readonly (TRecord | undefined)[];
  readonly value: readonly TRecord[];
};

const threadMessagesCache = new Map<string, RelationshipCache<MessageRecord>>();
const messagePartsCache = new Map<string, RelationshipCache<PartRecord>>();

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
  return selectRelatedRecords(
    threadMessagesCache,
    threadId,
    state.indexes.threadMessages[threadId],
    state.messages
  );
}

export function selectMessageParts(state: ArguiState, messageId: string): readonly PartRecord[] {
  return selectRelatedRecords(
    messagePartsCache,
    messageId,
    state.indexes.messageParts[messageId],
    state.parts
  );
}

function selectRelatedRecords<TRecord>(
  cache: Map<string, RelationshipCache<TRecord>>,
  ownerId: string,
  ids: readonly string[] | undefined,
  records: Readonly<Record<string, TRecord>>
): readonly TRecord[] {
  if (ids === undefined) {
    return EMPTY_RECORDS;
  }

  const cached = cache.get(ownerId);
  if (cached?.ids === ids && haveSameRecordReferences(cached.records, ids, records)) {
    return cached.value;
  }

  const recordRefs: Array<TRecord | undefined> = [];
  const value: TRecord[] = [];

  for (const id of ids) {
    const record = records[id];
    recordRefs.push(record);
    if (record !== undefined) {
      value.push(record);
    }
  }

  const next: RelationshipCache<TRecord> = { ids, records: recordRefs, value };
  cache.set(ownerId, next);
  pruneRelationshipCache(cache);
  return value;
}

function pruneRelationshipCache<TRecord>(cache: Map<string, RelationshipCache<TRecord>>): void {
  if (cache.size <= MAX_RELATIONSHIP_CACHE_SIZE) {
    return;
  }

  const oldestKey = cache.keys().next().value;
  if (typeof oldestKey === "string") {
    cache.delete(oldestKey);
  }
}

function haveSameRecordReferences<TRecord>(
  cachedRecords: readonly (TRecord | undefined)[],
  ids: readonly string[],
  records: Readonly<Record<string, TRecord>>
): boolean {
  if (cachedRecords.length !== ids.length) {
    return false;
  }

  for (let index = 0; index < ids.length; index += 1) {
    const id = ids[index];
    if (id === undefined || cachedRecords[index] !== records[id]) {
      return false;
    }
  }

  return true;
}
