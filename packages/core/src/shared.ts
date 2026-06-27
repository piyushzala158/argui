export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = { readonly [key: string]: JsonValue };
export type ArguiMetadata = Readonly<Record<string, unknown>>;

export type MaybePromise<T> = T | Promise<T>;

export type ArguiErrorCode =
  | "PARSE_ERROR"
  | "RUNTIME_ERROR"
  | "CANCELLED"
  | "RETRY_SOURCE_UNAVAILABLE"
  | "UNKNOWN_RENDERER"
  | "CUSTOM";

export type ArguiError = {
  readonly code: ArguiErrorCode;
  readonly message: string;
  readonly recoverable: boolean;
  readonly cause?: unknown;
  readonly metadata?: ArguiMetadata;
};

export type ArguiStatus = "idle" | "streaming" | "complete" | "error" | "cancelled";

