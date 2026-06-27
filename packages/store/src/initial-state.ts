import type { ArguiState } from "@argui/core";

export function createInitialState(): ArguiState {
  return {
    threads: {},
    messages: {},
    parts: {},
    agents: {},
    agentSteps: {},
    tools: {},
    artifacts: {},
    attachments: {},
    citations: {},
    indexes: {
      threadMessages: {},
      messageParts: {},
      agentSteps: {},
      messageTools: {},
      messageArtifacts: {},
      messageAttachments: {},
      messageCitations: {}
    }
  };
}

