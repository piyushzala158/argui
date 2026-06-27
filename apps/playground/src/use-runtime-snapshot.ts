import type { ArguiEvent, ArguiRuntime, ArguiState } from "@argui/core";
import { useEffect, useState } from "react";

export type RuntimeEventBatch = {
  readonly id: number;
  readonly eventTypes: readonly string[];
};

export type RuntimeSnapshot = {
  readonly state: ArguiState;
  readonly eventLog: readonly RuntimeEventBatch[];
};

export function useRuntimeSnapshot(runtime: ArguiRuntime): RuntimeSnapshot {
  const [snapshot, setSnapshot] = useState<RuntimeSnapshot>(() => ({
    state: runtime.getSnapshot(),
    eventLog: []
  }));

  useEffect(() => {
    return runtime.subscribe((state, events) => {
      setSnapshot((current) => ({
        state,
        eventLog: [toEventBatch(current.eventLog.length + 1, events), ...current.eventLog].slice(0, 12)
      }));
    });
  }, [runtime]);

  return snapshot;
}

function toEventBatch(id: number, events: readonly ArguiEvent[]): RuntimeEventBatch {
  return {
    id,
    eventTypes: events.map((event) => event.type)
  };
}

