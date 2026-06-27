import { describe, expectTypeOf, it } from "vitest";
import type { ArguiEvent, ArguiEventType, MessageStartEvent } from "../src/index.js";

describe("@argui/core events", () => {
  it("exports a discriminated event union", () => {
    expectTypeOf<ArguiEventType>().toEqualTypeOf<ArguiEvent["type"]>();
    expectTypeOf<MessageStartEvent>().toExtend<ArguiEvent>();
  });
});
