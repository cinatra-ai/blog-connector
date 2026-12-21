// cinatra#4515: `blog_connector_list` states `outward: "none"`. It only reads: it
// lists the blog connectors registered in this instance's own registry, and it
// changes nothing, here or in any outside system. The statement lets the host
// tell "does not act outward" from "nothing stated". It is a statement, not a
// permission: the host still decides the tool by its own rules. A host older
// than SDK ABI 2.9.0 cannot read the value and holds the tool during an agent
// run.
//
// `mcp/module.ts` spreads this constant, so an SDK config type without the field
// still accepts it. `register.ts` states the same value as a literal member of
// its tool object (`outward: "none"`), because the host authz inventory reads
// only the literal members of a `ctx.mcp.registerTool({ ... })` call.
export const NO_OUTWARD = { outward: "none" as const };
