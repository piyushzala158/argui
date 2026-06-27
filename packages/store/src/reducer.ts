import type {
  AgentRecord,
  AgentStepRecord,
  ArguiEvent,
  ArguiIndexes,
  ArguiState,
  ArtifactRecord,
  AttachmentRecord,
  CitationRecord,
  MessageRecord,
  PartRecord,
  ThreadRecord,
  ToolRecord
} from "@argui/core";

export function reduceArguiEvent(state: ArguiState, event: ArguiEvent): ArguiState {
  const timestamp = event.timestamp ?? Date.now();

  switch (event.type) {
    case "run.start": {
      const threadId = event.payload.threadId ?? event.threadId;
      if (threadId === undefined || state.threads[threadId] !== undefined) {
        return state;
      }

      const thread: ThreadRecord = {
        id: threadId,
        status: "streaming",
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };

      return { ...state, threads: { ...state.threads, [threadId]: thread } };
    }

    case "message.start": {
      const thread = ensureThread(state, event.payload.threadId, timestamp);
      const message: MessageRecord = {
        id: event.payload.id,
        threadId: event.payload.threadId,
        role: event.payload.role,
        status: "streaming",
        runId: event.runId,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };

      return {
        ...thread,
        messages: { ...thread.messages, [message.id]: message },
        indexes: updateIndex(thread.indexes, "threadMessages", message.threadId, message.id)
      };
    }

    case "message.end": {
      const message = state.messages[event.payload.id];
      if (message === undefined) {
        return state;
      }

      return updateMessage(state, { ...message, status: "complete", updatedAt: timestamp });
    }

    case "text.start":
      return upsertPart(state, {
        id: event.payload.id,
        messageId: event.payload.messageId,
        type: "text",
        status: "streaming",
        content: "",
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      });

    case "text.delta":
      return appendToPart(state, event.payload.id, event.payload.delta, timestamp);

    case "text.end":
      return completePart(state, event.payload.id, timestamp);

    case "markdown.delta":
      return appendToKnownOrNewPart(state, event.payload.id, event.payload.messageId, "markdown", event.payload.delta, timestamp, event.metadata);

    case "markdown.end":
      return completePart(state, event.payload.id, timestamp);

    case "thinking.start":
      return upsertPart(state, newPart(event.payload.id, event.payload.messageId, "thinking", timestamp, event.metadata));

    case "thinking.delta":
      return appendToPart(state, event.payload.id, event.payload.delta, timestamp);

    case "thinking.end":
      return completePart(state, event.payload.id, timestamp);

    case "reasoning.start":
      return upsertPart(state, newPart(event.payload.id, event.payload.messageId, "reasoning", timestamp, event.metadata));

    case "reasoning.delta":
      return appendToPart(state, event.payload.id, event.payload.delta, timestamp);

    case "reasoning.end":
      return completePart(state, event.payload.id, timestamp);

    case "image.create":
      return upsertPart(state, {
        id: event.payload.id,
        messageId: event.payload.messageId,
        type: "image",
        status: "complete",
        content: event.payload.url,
        createdAt: timestamp,
        updatedAt: timestamp,
        metadata: { ...(event.metadata ?? {}), ...(event.payload.alt === undefined ? {} : { alt: event.payload.alt }) }
      });

    case "tool.start": {
      const tool: ToolRecord = {
        id: event.payload.id,
        name: event.payload.name,
        status: "streaming",
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.payload.messageId === undefined ? {} : { messageId: event.payload.messageId }),
        ...(event.payload.input === undefined ? {} : { input: event.payload.input }),
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };
      return upsertTool(state, tool);
    }

    case "tool.progress": {
      const tool = state.tools[event.payload.id];
      if (tool === undefined) {
        return state;
      }
      return upsertTool(state, {
        ...tool,
        updatedAt: timestamp,
        ...(event.payload.progress === undefined ? {} : { progress: event.payload.progress })
      });
    }

    case "tool.result": {
      const tool = state.tools[event.payload.id];
      if (tool === undefined) {
        return state;
      }
      return upsertTool(state, { ...tool, output: event.payload.output, updatedAt: timestamp });
    }

    case "tool.end": {
      const tool = state.tools[event.payload.id];
      if (tool === undefined) {
        return state;
      }
      return upsertTool(state, {
        ...tool,
        status: event.payload.error === undefined ? "complete" : "error",
        updatedAt: timestamp,
        ...(event.payload.error === undefined ? {} : { error: event.payload.error })
      });
    }

    case "agent.start": {
      const agent: AgentRecord = {
        id: event.payload.id,
        status: "streaming",
        runId: event.runId,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.payload.name === undefined ? {} : { name: event.payload.name }),
        ...(event.payload.messageId === undefined ? {} : { messageId: event.payload.messageId }),
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };
      return { ...state, agents: { ...state.agents, [agent.id]: agent } };
    }

    case "agent.step": {
      const step: AgentStepRecord = {
        id: event.payload.id,
        agentId: event.payload.agentId,
        title: event.payload.title,
        status: event.payload.status ?? "complete",
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };
      return {
        ...state,
        agentSteps: { ...state.agentSteps, [step.id]: step },
        indexes: updateIndex(state.indexes, "agentSteps", step.agentId, step.id)
      };
    }

    case "agent.end": {
      const agent = state.agents[event.payload.id];
      if (agent === undefined) {
        return state;
      }
      return {
        ...state,
        agents: {
          ...state.agents,
          [agent.id]: {
            ...agent,
            status: event.payload.error === undefined ? "complete" : "error",
            updatedAt: timestamp,
            ...(event.payload.error === undefined ? {} : { error: event.payload.error })
          }
        }
      };
    }

    case "artifact.create": {
      const artifact: ArtifactRecord = {
        id: event.payload.id,
        type: event.payload.type,
        status: "streaming",
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(event.payload.messageId === undefined ? {} : { messageId: event.payload.messageId }),
        ...(event.payload.title === undefined ? {} : { title: event.payload.title }),
        ...(event.payload.content === undefined ? {} : { content: event.payload.content }),
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };
      return upsertArtifact(state, artifact);
    }

    case "artifact.update": {
      const artifact = state.artifacts[event.payload.id];
      if (artifact === undefined) {
        return state;
      }
      return upsertArtifact(state, { ...artifact, content: event.payload.content, updatedAt: timestamp });
    }

    case "artifact.end": {
      const artifact = state.artifacts[event.payload.id];
      if (artifact === undefined) {
        return state;
      }
      return upsertArtifact(state, { ...artifact, status: "complete", updatedAt: timestamp });
    }

    case "attachment.add": {
      const attachment: AttachmentRecord = {
        id: event.payload.id,
        name: event.payload.name,
        createdAt: timestamp,
        ...(event.payload.messageId === undefined ? {} : { messageId: event.payload.messageId }),
        ...(event.payload.mediaType === undefined ? {} : { mediaType: event.payload.mediaType }),
        ...(event.payload.url === undefined ? {} : { url: event.payload.url }),
        ...(event.payload.size === undefined ? {} : { size: event.payload.size }),
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };
      return upsertAttachment(state, attachment);
    }

    case "attachment.remove": {
      const attachment = state.attachments[event.payload.id];
      if (attachment === undefined) {
        return state;
      }
      const attachments = omitRecord(state.attachments, event.payload.id);
      return {
        ...state,
        attachments,
        indexes:
          attachment.messageId === undefined
            ? state.indexes
            : removeFromIndex(state.indexes, "messageAttachments", attachment.messageId, attachment.id)
      };
    }

    case "citation.add": {
      const citation: CitationRecord = {
        id: event.payload.id,
        createdAt: timestamp,
        ...(event.payload.messageId === undefined ? {} : { messageId: event.payload.messageId }),
        ...(event.payload.url === undefined ? {} : { url: event.payload.url }),
        ...(event.payload.title === undefined ? {} : { title: event.payload.title }),
        ...(event.payload.source === undefined ? {} : { source: event.payload.source }),
        ...(event.payload.quote === undefined ? {} : { quote: event.payload.quote }),
        ...(event.metadata === undefined ? {} : { metadata: event.metadata })
      };
      return upsertCitation(state, citation);
    }

    case "run.error":
    case "error":
    case "run.end":
    case "custom":
      return state;
  }
}

function ensureThread(state: ArguiState, threadId: string, timestamp: number): ArguiState {
  if (state.threads[threadId] !== undefined) {
    return state;
  }

  return {
    ...state,
    threads: {
      ...state.threads,
      [threadId]: {
        id: threadId,
        status: "streaming",
        createdAt: timestamp,
        updatedAt: timestamp
      }
    }
  };
}

function newPart(
  id: string,
  messageId: string,
  type: PartRecord["type"],
  timestamp: number,
  metadata: PartRecord["metadata"] | undefined
): PartRecord {
  return {
    id,
    messageId,
    type,
    status: "streaming",
    content: "",
    createdAt: timestamp,
    updatedAt: timestamp,
    ...(metadata === undefined ? {} : { metadata })
  };
}

function appendToKnownOrNewPart(
  state: ArguiState,
  id: string,
  messageId: string,
  type: PartRecord["type"],
  delta: string,
  timestamp: number,
  metadata: PartRecord["metadata"] | undefined
): ArguiState {
  const existing = state.parts[id];
  if (existing === undefined) {
    return upsertPart(state, { ...newPart(id, messageId, type, timestamp, metadata), content: delta });
  }
  return appendToPart(state, id, delta, timestamp);
}

function appendToPart(state: ArguiState, partId: string, delta: string, timestamp: number): ArguiState {
  const part = state.parts[partId];
  if (part === undefined) {
    return state;
  }
  return upsertPart(state, { ...part, content: part.content + delta, updatedAt: timestamp });
}

function completePart(state: ArguiState, partId: string, timestamp: number): ArguiState {
  const part = state.parts[partId];
  if (part === undefined) {
    return state;
  }
  return upsertPart(state, { ...part, status: "complete", updatedAt: timestamp });
}

function upsertPart(state: ArguiState, part: PartRecord): ArguiState {
  const existing = state.parts[part.id];
  return {
    ...state,
    parts: { ...state.parts, [part.id]: part },
    indexes: existing === undefined ? updateIndex(state.indexes, "messageParts", part.messageId, part.id) : state.indexes
  };
}

function updateMessage(state: ArguiState, message: MessageRecord): ArguiState {
  return { ...state, messages: { ...state.messages, [message.id]: message } };
}

function upsertTool(state: ArguiState, tool: ToolRecord): ArguiState {
  const existing = state.tools[tool.id];
  return {
    ...state,
    tools: { ...state.tools, [tool.id]: tool },
    indexes:
      existing === undefined && tool.messageId !== undefined
        ? updateIndex(state.indexes, "messageTools", tool.messageId, tool.id)
        : state.indexes
  };
}

function upsertArtifact(state: ArguiState, artifact: ArtifactRecord): ArguiState {
  const existing = state.artifacts[artifact.id];
  return {
    ...state,
    artifacts: { ...state.artifacts, [artifact.id]: artifact },
    indexes:
      existing === undefined && artifact.messageId !== undefined
        ? updateIndex(state.indexes, "messageArtifacts", artifact.messageId, artifact.id)
        : state.indexes
  };
}

function upsertAttachment(state: ArguiState, attachment: AttachmentRecord): ArguiState {
  const existing = state.attachments[attachment.id];
  return {
    ...state,
    attachments: { ...state.attachments, [attachment.id]: attachment },
    indexes:
      existing === undefined && attachment.messageId !== undefined
        ? updateIndex(state.indexes, "messageAttachments", attachment.messageId, attachment.id)
        : state.indexes
  };
}

function upsertCitation(state: ArguiState, citation: CitationRecord): ArguiState {
  const existing = state.citations[citation.id];
  return {
    ...state,
    citations: { ...state.citations, [citation.id]: citation },
    indexes:
      existing === undefined && citation.messageId !== undefined
        ? updateIndex(state.indexes, "messageCitations", citation.messageId, citation.id)
        : state.indexes
  };
}

function updateIndex(
  indexes: ArguiIndexes,
  indexName: keyof ArguiIndexes,
  ownerId: string,
  childId: string
): ArguiIndexes {
  const index = indexes[indexName];
  const existing = index[ownerId] ?? [];
  if (existing.includes(childId)) {
    return indexes;
  }

  // Relationship indexes are the only source for ordered entity lists.
  // Entity records stay normalized for O(1) lookup by ID.
  return {
    ...indexes,
    [indexName]: {
      ...index,
      [ownerId]: [...existing, childId]
    }
  };
}

function removeFromIndex(
  indexes: ArguiIndexes,
  indexName: keyof ArguiIndexes,
  ownerId: string,
  childId: string
): ArguiIndexes {
  const index = indexes[indexName];
  const existing = index[ownerId];
  if (existing === undefined || !existing.includes(childId)) {
    return indexes;
  }

  return {
    ...indexes,
    [indexName]: {
      ...index,
      [ownerId]: existing.filter((id) => id !== childId)
    }
  };
}

function omitRecord<TRecord>(
  records: Readonly<Record<string, TRecord>>,
  omittedId: string
): Readonly<Record<string, TRecord>> {
  const next: Record<string, TRecord> = {};
  for (const [id, record] of Object.entries(records)) {
    if (id !== omittedId) {
      next[id] = record;
    }
  }
  return next;
}
