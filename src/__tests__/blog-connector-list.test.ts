import { beforeEach, describe, expect, it } from "vitest";
import type { ExtensionHostContext } from "@cinatra-ai/sdk-extensions";

import { registerBlogPrimitives } from "../mcp/module";
import { register } from "../register";
import { blogConnectorRegistry, registerBlogConnector } from "../registry";
import type { BlogConnector } from "../contract";

// cinatra-ai/cinatra#5121: the list says of every connector the same neutral
// things. Which layouts a connector writes stands in its description, not in a
// flag for one site plugin. Both roads that register the tool are read.

const site = {
  definition: {
    connectorId: "site",
    name: "Site",
    slug: "site",
    description: "Writes the page builder layout of the site.",
    settingsHref: "/settings/site",
    supportsElementor: true,
  },
  buildDraftPayload: async () => ({ createPayload: { title: "", content: "", excerpt: "", status: "draft" } }),
} as BlogConnector;

const listedSite = {
  connectorId: "site",
  name: "Site",
  slug: "site",
  description: "Writes the page builder layout of the site.",
  settingsHref: "/settings/site",
};

describe("blog_connector_list", () => {
  beforeEach(() => blogConnectorRegistry._clearForTests());

  it("lists the neutral facts of a connector on the serverEntry road", async () => {
    let handler: (() => Promise<unknown>) | undefined;
    register({
      capabilities: {
        resolveProviders: (capability: string) =>
          capability === "@cinatra-ai/host:blog-routing" ? [{ packageName: "@cinatra-ai/host", impl: { projectStore: {} } }] : [],
        registerProvider: () => {},
      },
      mcp: { registerTool: (tool: { handler: () => Promise<unknown> }) => { handler = tool.handler; } },
    } as unknown as ExtensionHostContext);
    registerBlogConnector(site);
    expect(((await handler!()) as { connectorId: string }[]).find((c) => c.connectorId === "site")).toStrictEqual(listedSite);
  });

  it("lists the neutral facts of a connector on the host-static road", async () => {
    let handler: (() => Promise<{ structuredContent: unknown }>) | undefined;
    registerBlogPrimitives({
      registerTool: (_name: string, _config: unknown, run: () => Promise<{ structuredContent: unknown }>) => { handler = run; },
    });
    registerBlogConnector(site);
    expect((await handler!()).structuredContent).toStrictEqual({ items: [listedSite] });
  });
});
