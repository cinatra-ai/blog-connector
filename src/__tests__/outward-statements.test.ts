import { describe, it, expect } from "vitest";
import type { ExtensionHostContext } from "@cinatra-ai/sdk-extensions";

import { register } from "../register";
import { blogConnectorRegistry } from "../registry";
import { registerBlogPrimitives } from "../mcp/module";

// cinatra#4515: a registration states whether its tool acts outward on a
// person's behalf. `outward: {}` states that it does, `outward: "none"` that it
// does not (it only reads, or changes only this instance's own records), and no
// field states nothing. This test pins what every tool of this connector
// registers, on both roads that register it, so a new tool, or a changed
// statement, shows up here.
describe("what each blog tool states about acting outward (cinatra#4515)", () => {
  const UNSTATED = "(nothing stated)";
  function statement(config: Record<string, unknown>): unknown {
    return "outward" in config ? config.outward : UNSTATED;
  }

  /** The host-static road: `module.ts` registers through the tool server. */
  function statedByModule(): Record<string, unknown> {
    const stated: Record<string, unknown> = {};
    const server = {
      registerTool: (name: string, config: Record<string, unknown>) => {
        stated[name] = statement(config);
      },
    };
    registerBlogPrimitives(server);
    return stated;
  }

  /** The serverEntry road: `register(ctx)` registers through `ctx.mcp`. */
  function statedByServerEntry(): Record<string, unknown> {
    blogConnectorRegistry._clearForTests();
    const stated: Record<string, unknown> = {};
    const ctx = {
      capabilities: {
        resolveProviders: (capability: string) =>
          capability === "@cinatra-ai/host:blog-routing"
            ? [{ packageName: "@cinatra-ai/host", impl: { projectStore: {} } }]
            : [],
        registerProvider: () => {},
      },
      mcp: {
        registerTool: (definition: Record<string, unknown>) => {
          stated[String(definition.name)] = statement(definition);
        },
      },
    } as unknown as ExtensionHostContext;
    register(ctx);
    return stated;
  }

  it("states exactly: none on the one tool, on the host-static road", () => {
    expect(statedByModule()).toEqual({ blog_connector_list: "none" });
  });

  it("states exactly: none on the one tool, on the serverEntry road", () => {
    expect(statedByServerEntry()).toEqual({ blog_connector_list: "none" });
  });

  it("states the exact text \"none\" on both roads, not another value", () => {
    expect(statedByModule().blog_connector_list).toBe("none");
    expect(statedByServerEntry().blog_connector_list).toBe("none");
  });
});
