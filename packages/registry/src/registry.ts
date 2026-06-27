import type { ArguiRegistry, RegistryRenderer } from "@argui/core";

export type CreateArguiRegistryOptions = {
  readonly parent?: ArguiRegistry;
  readonly fallback?: RegistryRenderer;
};

export type ArguiRegistryInstance = ArguiRegistry & {
  unregister(type: string): void;
  entries(): ReadonlyMap<string, RegistryRenderer>;
};

export function createArguiRegistry(options: CreateArguiRegistryOptions = {}): ArguiRegistryInstance {
  // Registry storage intentionally erases renderer prop types; register/resolve
  // restore the caller-facing generic type at the API boundary.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderers = new Map<string, RegistryRenderer<any>>();

  return {
    register<TProps>(type: string, renderer: RegistryRenderer<TProps>) {
      renderers.set(type, renderer);
      return () => {
        renderers.delete(type);
      };
    },
    unregister(type) {
      renderers.delete(type);
    },
    resolve<TProps>(type: string) {
      return renderers.get(type) ?? options.parent?.resolve<TProps>(type) ?? options.fallback;
    },
    entries() {
      return renderers;
    }
  };
}

export function createInlineRenderer<TProps>(
  component: (props: TProps) => unknown
): RegistryRenderer<TProps> {
  return {
    load() {
      return Promise.resolve({ default: component });
    }
  };
}
