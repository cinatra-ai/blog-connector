import { describe, it, expect, beforeEach, vi } from "vitest";
import type { BlogSystemProvider, ExtensionHostContext } from "@cinatra-ai/sdk-extensions";
import { register } from "../register";
import * as packageExports from "../index";
import { blogConnectorRegistry, listInstalledBlogConnectors } from "../registry";
import type { BlogConnector } from "../contract";

// A site connector registers itself through the host capability registry. The
// facade's `register(ctx)` reads the `blog-provider` key and, for now, the older
// `blog-connector` key (cinatra-ai/cinatra#5319). These tests activate the
// facade through its real server entry and read both registry paths.

function fakeConnector(id: string, name: string): BlogConnector {
  return {
    definition: { connectorId: id, name, slug: id, description: "", settingsHref: "" },
    buildDraftPayload: async () => ({
      createPayload: { title: "", excerpt: "", status: "draft", content: "" },
    }),
  } as unknown as BlogConnector;
}

/** Runs the server entry on a host with these routing members; returns what it registered, per capability. */
function activate(providers: Record<string, BlogConnector[]>, routing: object = {}): Record<string, unknown> {
  const registered: Record<string, unknown> = {};
  const ctx = {
    capabilities: {
      resolveProviders: (capability: string) => {
        if (capability === "@cinatra-ai/host:blog-routing") {
          return [{ packageName: "@cinatra-ai/host", impl: { projectStore: {}, ...routing } }];
        }
        return (providers[capability] ?? []).map((impl) => ({ packageName: "@example-org/site-connector", impl }));
      },
      registerProvider: (capability: string, provider: { impl: unknown }) => {
        registered[capability] = provider.impl;
      },
    },
    mcp: { registerTool: () => {} },
  } as unknown as ExtensionHostContext;
  register(ctx);
  return registered;
}

function listed(id: string): BlogConnector[] {
  return listInstalledBlogConnectors().filter((c) => c.definition.connectorId === id);
}

describe("register(ctx) — site connector capability keys", () => {
  beforeEach(() => {
    blogConnectorRegistry._clearForTests();
  });

  it("finds a site connector registered under the blog-provider key only", () => {
    const site = fakeConnector("site", "current");
    activate({ "blog-provider": [site] });
    expect(blogConnectorRegistry.get("site")).toBe(site);
    expect(listed("site")).toEqual([site]);
  });

  it("finds a site connector registered under the older blog-connector key only", () => {
    const site = fakeConnector("site", "legacy");
    activate({ "blog-connector": [site] });
    expect(blogConnectorRegistry.get("site")).toBe(site);
    expect(listed("site")).toEqual([site]);
  });

  it("takes the blog-provider registration when both keys carry the same connector id", () => {
    const current = fakeConnector("site", "current");
    const legacy = fakeConnector("site", "legacy");
    activate({ "blog-provider": [current], "blog-connector": [legacy] });
    expect(blogConnectorRegistry.get("site")).toBe(current);
    expect(listed("site")).toEqual([current]);
  });

  it("keeps only the default connector when neither key carries a site connector", () => {
    activate({});
    expect(blogConnectorRegistry.get("site")).toBeNull();
    expect(listInstalledBlogConnectors().map((c) => c.definition.connectorId)).toEqual(["default"]);
  });
});

describe("register(ctx) — the blog-system facade it publishes", () => {
  it("publishes only the member the host calls: no image member (cinatra-ai/cinatra#4529), no converter lookup", () => {
    const hostImageWriter = vi.fn(async () => ({ artifactId: "a", representationRevisionId: "r" }));
    const registered = activate({}, { materializeBlogImage: hostImageWriter });
    expect(Object.keys(registered)).toEqual(["blog-system"]);
    const facade = registered["blog-system"] as BlogSystemProvider;
    // The one member the host calls; no lookup named for one blog system (cinatra-ai/cinatra#5121).
    expect(Object.keys(facade)).toEqual(["buildDraftPayload"]);
    // Inherited members count too.
    expect("materializeBlogImage" in facade).toBe(false);
    expect("getWordPressContentConverter" in facade).toBe(false);
    expect(hostImageWriter).not.toHaveBeenCalled();
  });
});

// The facade needs nothing from the host to activate: core holds no blog code
// (cinatra-ai/cinatra#4864), so it has no blog project store to publish.
describe("register(ctx) on a host without a blog routing service", () => {
  /** A host that publishes no service of its own for blogs. */
  function bareHost() {
    const asked: string[] = [];
    const registered: Record<string, unknown> = {};
    const ctx = {
      capabilities: {
        resolveProviders: (capability: string) => {
          asked.push(capability);
          return [];
        },
        registerProvider: (capability: string, provider: { impl: unknown }) => {
          registered[capability] = provider.impl;
        },
      },
      mcp: { registerTool: () => {} },
    } as unknown as ExtensionHostContext;
    return { ctx, asked, registered };
  }

  beforeEach(() => {
    blogConnectorRegistry._clearForTests();
  });

  it("activates, publishes the blog-system facade and keeps the default connector", () => {
    const { ctx, registered } = bareHost();
    expect(() => register(ctx)).not.toThrow();
    expect(Object.keys(registered)).toEqual(["blog-system"]);
    expect(listInstalledBlogConnectors().map((c) => c.definition.connectorId)).toEqual(["default"]);
  });

  it("asks the host for site connectors and never for a blog routing service", () => {
    const { ctx, asked } = bareHost();
    register(ctx);
    listInstalledBlogConnectors();
    expect(asked).not.toContain("@cinatra-ai/host:blog-routing");
    expect(asked).toContain("blog-provider");
  });

  it("offers no accessor of a blog project store", () => {
    expect(packageExports).not.toHaveProperty("getBlogProjectStore");
  });
});
