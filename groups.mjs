// Group names and fund IDs are exact, case-sensitive identifiers. Children may
// overlap with direct holdings. Count each fund once within any given group.
export const kinds = ["family", "sponsor", "issuer", "category", "custom"];

function validateIds(values, label, known) {
  if (
    !Array.isArray(values) ||
    new Set(values).size !== values.length ||
    values.some(
      (v) => typeof v !== "string" || !v.trim() || (known && !known.has(v)),
    )
  ) {
    throw Error(
      label +
        " requires unique, valid identifiers" +
        (known ? " present on this date." : "."),
    );
  }
}

export function groupIndex(groups = [], ids) {
  if (!Array.isArray(groups)) throw Error("Expected a list of groups.");
  const definitions = new Map(),
    members = new Map();
  for (const g of groups) {
    if (
      typeof g?.name !== "string" ||
      !g.name ||
      g.name !== g.name.trim() ||
      definitions.has(g.name)
    )
      throw Error("Use unique group names without surrounding spaces.");
    if (g.kind !== undefined && !kinds.includes(g.kind))
      throw Error("Invalid group type for " + g.name);
    const { funds = [], children = [] } = g;
    validateIds(funds, "Group " + g.name, ids);
    validateIds(children, "Child groups of " + g.name);
    definitions.set(g.name, { funds, children });
  }
  // Iterative depth-first traversal keeps long imported hierarchies off the call stack.
  for (const root of definitions.keys()) {
    const pending = [root],
      visiting = new Set();
    while (pending.length) {
      const name = pending.at(-1);
      if (members.has(name)) {
        pending.pop();
        continue;
      }
      const def = definitions.get(name);
      if (!def) throw Error("Unknown group " + name);
      if (!visiting.has(name)) {
        visiting.add(name);
        for (const child of def.children) {
          if (visiting.has(child))
            throw Error("Cycle in group hierarchy at " + child);
          if (!members.has(child)) pending.push(child);
        }
      } else {
        const resolved = new Set(def.funds);
        for (const child of def.children)
          for (const fund of members.get(child)) resolved.add(fund);
        members.set(name, resolved);
        visiting.delete(name);
        pending.pop();
      }
    }
  }
  return members;
}
export function resolveGroup(groups, name) {
  const result = groupIndex(groups).get(name);
  if (!result) throw Error("Unknown group " + name);
  return [...result];
}
export function eligibility(ids, approved, restricted = []) {
  if (approved !== undefined) validateIds(approved, "Approved list", ids);
  validateIds(restricted, "Restricted list", ids);
  const included = new Set(approved ?? ids),
    blocked = new Set(restricted);
  const allowed = [],
    excluded = [];
  for (const id of ids)
    (included.has(id) && !blocked.has(id) ? allowed : excluded).push(id);
  return { allowed, excluded };
}
