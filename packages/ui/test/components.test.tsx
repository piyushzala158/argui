import { describe, expect, it } from "vitest";
import { Thread, ToolCall } from "../src/index.js";

describe("@argui/ui", () => {
  it("exports default UI components", () => {
    expect(typeof Thread).toBe("function");
    expect(typeof ToolCall).toBe("function");
  });
});
