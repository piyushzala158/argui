import type { ArguiEvent, ArguiState, ArguiStore, StoreListener } from "@argui/core";
import { createInitialState } from "./initial-state.js";
import { reduceArguiEvent } from "./reducer.js";

export type CreateArguiStoreOptions = {
  readonly initialState?: ArguiState;
};

export function createArguiStore(options: CreateArguiStoreOptions = {}): ArguiStore {
  let state = options.initialState ?? createInitialState();
  const listeners = new Set<StoreListener>();

  function notify(events: readonly ArguiEvent[]): void {
    for (const listener of listeners) {
      listener(state, events);
    }
  }

  return {
    getSnapshot() {
      return state;
    },
    dispatch(event) {
      const nextState = reduceArguiEvent(state, event);
      if (nextState === state) {
        return;
      }
      state = nextState;
      notify([event]);
    },
    dispatchMany(events) {
      if (events.length === 0) {
        return;
      }

      let nextState = state;
      for (const event of events) {
        nextState = reduceArguiEvent(nextState, event);
      }

      if (nextState === state) {
        return;
      }

      state = nextState;
      notify(events);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}

