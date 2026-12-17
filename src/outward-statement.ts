// cinatra#4515: `blog_connector_list` states `outward: "none"`. It only reads: it
// lists the blog connectors registered in this instance's own registry, and it
// changes nothing, here or in any outside system. The statement lets the host
// tell "does not act outward" from "nothing stated". It is a statement, not a
// permission: the host still decides the tool by its own rules. A host older
// than SDK ABI 2.9.0 cannot read the value and holds the tool during an agent
// run.
//
// Both roads that register the tool (`mcp/module.ts` and `register.ts`) spread
// this one constant, so they cannot state different things. It is spread, not
// written inline, so an SDK config type without the field still accepts it.
export const NO_OUTWARD = { outward: "none" as const };
