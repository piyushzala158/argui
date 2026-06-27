import type { ArguiRegistry, ArguiRuntime } from "@argui/core";
import { createArguiRegistry } from "@argui/registry";
import { createArguiRuntime } from "@argui/runtime";
import type { ReactNode } from "react";
import { createContext, useContext, useMemo, useState } from "react";

export type ArguiProviderProps = {
  readonly children: ReactNode;
  readonly runtime?: ArguiRuntime;
  readonly registry?: ArguiRegistry;
};

type ArguiContextValue = {
  readonly runtime: ArguiRuntime;
  readonly registry: ArguiRegistry;
};

const ArguiContext = createContext<ArguiContextValue | undefined>(undefined);

export function ArguiProvider({ children, runtime, registry }: ArguiProviderProps) {
  const parent = useContext(ArguiContext);
  const [defaultRuntime] = useState(() => createArguiRuntime());
  const [defaultRegistry] = useState(() => createArguiRegistry());
  const scopedRegistry = useMemo(
    () =>
      registry === undefined || parent?.registry === undefined
        ? registry
        : createScopedRegistry(registry, parent.registry),
    [parent?.registry, registry]
  );

  return (
    <ArguiContext.Provider
      value={{
        runtime: runtime ?? parent?.runtime ?? defaultRuntime,
        registry: scopedRegistry ?? parent?.registry ?? defaultRegistry
      }}
    >
      {children}
    </ArguiContext.Provider>
  );
}

export function useArguiContext(): ArguiContextValue {
  const context = useContext(ArguiContext);
  if (context === undefined) {
    throw new Error("Argui hooks must be used inside <ArguiProvider>.");
  }
  return context;
}

function createScopedRegistry(local: ArguiRegistry, parent: ArguiRegistry): ArguiRegistry {
  return {
    register(type, renderer) {
      return local.register(type, renderer);
    },
    resolve(type) {
      return local.resolve(type) ?? parent.resolve(type);
    }
  };
}
