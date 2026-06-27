import type { ArguiError } from "@argui/core";

export const RUNTIME_ERROR_CODES = {
  retrySourceUnavailable: "RETRY_SOURCE_UNAVAILABLE",
  cancelled: "CANCELLED",
  runtimeError: "RUNTIME_ERROR"
} as const;

export class ArguiRuntimeError extends Error {
  readonly code: ArguiError["code"];
  readonly recoverable: boolean;
  readonly metadata?: ArguiError["metadata"];

  constructor(error: ArguiError) {
    super(error.message);
    this.name = "ArguiRuntimeError";
    this.code = error.code;
    this.recoverable = error.recoverable;
    if (error.metadata !== undefined) {
      this.metadata = error.metadata;
    }
    this.cause = error.cause;
  }
}

export function createRetrySourceUnavailableError(runId: string): ArguiRuntimeError {
  return new ArguiRuntimeError({
    code: RUNTIME_ERROR_CODES.retrySourceUnavailable,
    message: `Run "${runId}" cannot be retried because it was started from a one-shot stream.`,
    recoverable: false
  });
}
