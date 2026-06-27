import type { ArguiEvent } from "./events.js";
import type { ArguiState } from "./state.js";
import type { ArguiError, MaybePromise } from "./shared.js";

export type ArguiParser<TChunk, TOptions = unknown> = {
  readonly source: string;
  parse(chunks: AsyncIterable<TChunk>, options?: TOptions): AsyncIterable<ArguiEvent>;
};

export type ArguiAdapter<TInput, TOptions = unknown> = {
  readonly provider: string;
  stream(input: TInput, options?: TOptions): AsyncIterable<ArguiEvent>;
};

export type RuntimeStartOptions = {
  readonly runId?: string;
  readonly signal?: AbortSignal;
};

export type RuntimeEventSource = AsyncIterable<ArguiEvent>;

/**
 * A factory is required for retry because most AsyncIterable instances are
 * one-shot streams. Reusing the same stream would silently drop events.
 */
export type RuntimeEventSourceFactory = () => RuntimeEventSource;
export type RuntimeEventInput = RuntimeEventSource | RuntimeEventSourceFactory;

export type RuntimeRunStatus = "running" | "complete" | "error" | "cancelled";

export type RuntimeRun = {
  readonly id: string;
  readonly done: Promise<void>;
  getStatus(): RuntimeRunStatus;
  cancel(): void;
};

export type RuntimeListener = (state: ArguiState, events: readonly ArguiEvent[]) => void;

export type RuntimeRetryOptions = RuntimeStartOptions;

export type ArguiRuntime = {
  readonly id: string;
  start(input: RuntimeEventInput, options?: RuntimeStartOptions): RuntimeRun;
  dispatch(event: ArguiEvent): void;
  cancel(runId?: string): void;
  retry(runId: string, options?: RuntimeRetryOptions): RuntimeRun;
  getSnapshot(): ArguiState;
  subscribe(listener: RuntimeListener): () => void;
};

export type PluginCleanup = () => void;

export type PluginContext = {
  readonly runtime: ArguiRuntime;
  onEvent(listener: (event: ArguiEvent) => MaybePromise<void>): PluginCleanup;
};

export type ArguiPlugin = {
  readonly name: string;
  setup(context: PluginContext): PluginCleanup | undefined;
};

export type RegistryRenderer<TProps = unknown> = {
  load(): Promise<{ readonly default: (props: TProps) => unknown }>;
};

export type ArguiRegistry = {
  register<TProps>(type: string, renderer: RegistryRenderer<TProps>): () => void;
  resolve<TProps>(type: string): RegistryRenderer<TProps> | undefined;
};

export type StoreListener = (state: ArguiState, events: readonly ArguiEvent[]) => void;

export type ArguiStore = {
  getSnapshot(): ArguiState;
  dispatch(event: ArguiEvent): void;
  dispatchMany(events: readonly ArguiEvent[]): void;
  subscribe(listener: StoreListener): () => void;
};

export type RuntimeError = ArguiError & {
  readonly runId?: string;
};
