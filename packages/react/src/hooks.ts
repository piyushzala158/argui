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
import {
  selectAgent,
  selectArtifact,
  selectAttachment,
  selectCitation,
  selectMessage,
  selectMessageParts,
  selectPart,
  selectThread,
  selectThreadMessages,
  selectTool
} from "@argui/store";
import { useCallback, useRef, useSyncExternalStore } from "react";
import { useArguiContext } from "./context.js";

type SelectorCache<TValue> = {
  readonly selector: (state: ArguiState) => TValue;
  readonly state: ArguiState;
  readonly value: TValue;
};

export function useRuntime() {
  return useArguiContext().runtime;
}

export function useRegistry() {
  return useArguiContext().registry;
}

export function useArguiState(): ArguiState {
  const runtime = useRuntime();
  return useSyncExternalStore(
    useCallback((listener) => runtime.subscribe(() => listener()), [runtime]),
    () => runtime.getSnapshot(),
    () => runtime.getSnapshot()
  );
}

export function useArguiSelector<TValue>(selector: (state: ArguiState) => TValue): TValue {
  const runtime = useRuntime();
  const cacheRef = useRef<SelectorCache<TValue> | undefined>(undefined);
  const getSelectedSnapshot = useCallback(() => {
    const state = runtime.getSnapshot();
    const cache = cacheRef.current;

    if (cache?.state === state && cache.selector === selector) {
      return cache.value;
    }

    const value = selector(state);
    cacheRef.current = { selector, state, value };
    return value;
  }, [runtime, selector]);

  return useSyncExternalStore(
    useCallback((listener) => runtime.subscribe(() => listener()), [runtime]),
    getSelectedSnapshot,
    getSelectedSnapshot
  );
}

export function useThread(threadId: string): ThreadRecord | undefined {
  return useArguiSelector((state) => selectThread(state, threadId));
}

export function useThreadMessages(threadId: string): readonly MessageRecord[] {
  return useArguiSelector((state) => selectThreadMessages(state, threadId));
}

export function useMessage(messageId: string): MessageRecord | undefined {
  return useArguiSelector((state) => selectMessage(state, messageId));
}

export function useMessageParts(messageId: string): readonly PartRecord[] {
  return useArguiSelector((state) => selectMessageParts(state, messageId));
}

export function usePart(partId: string): PartRecord | undefined {
  return useArguiSelector((state) => selectPart(state, partId));
}

export function useTool(toolId: string): ToolRecord | undefined {
  return useArguiSelector((state) => selectTool(state, toolId));
}

export function useAgent(agentId: string): AgentRecord | undefined {
  return useArguiSelector((state) => selectAgent(state, agentId));
}

export function useArtifact(artifactId: string): ArtifactRecord | undefined {
  return useArguiSelector((state) => selectArtifact(state, artifactId));
}

export function useAttachment(attachmentId: string): AttachmentRecord | undefined {
  return useArguiSelector((state) => selectAttachment(state, attachmentId));
}

export function useCitation(citationId: string): CitationRecord | undefined {
  return useArguiSelector((state) => selectCitation(state, citationId));
}
