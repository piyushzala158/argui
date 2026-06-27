import { describe, expect, it } from "vitest";
import { createArguiRegistry, createInlineRenderer } from "../src/index.js";

describe("@argui/registry", () => {
  it("registers, resolves, and unregisters renderers", async () => {
    const registry = createArguiRegistry();
    const renderer = createInlineRenderer((props: { readonly label: string }) => props.label);
    const unregister = registry.register("weather", renderer);

    const resolved = registry.resolve("weather");
    await expect(resolved?.load()).resolves.toEqual({ default: expect.any(Function) });

    unregister();

    expect(registry.resolve("weather")).toBeUndefined();
  });

  it("falls back to parent registries", () => {
    const parent = createArguiRegistry();
    const child = createArguiRegistry({ parent });
    const renderer = createInlineRenderer(() => "parent");

    parent.register("chart", renderer);

    expect(child.resolve("chart")).toBe(renderer);
  });
});
