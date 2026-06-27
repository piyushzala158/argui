import { createArguiRuntime } from "@argui/runtime";
import { describe, expect, it } from "vitest";
import { useRuntime } from "../src/index.js";

describe("@argui/react", () => {
  it("can create a runtime for provider usage", () => {
    const runtime = createArguiRuntime({ id: "test-runtime" });

    expect(runtime.id).toBe("test-runtime");
    expect(typeof useRuntime).toBe("function");
  });
});
