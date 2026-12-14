const AGE_MS = 300_000;
const WINDOW_MS = 120_000;
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Resolve each path once per snapshot. Cycles share a stable representative.
function family(id, rows, roots) {
  const path = [];
  const seen = new Map();
  let cursor = id;
  while (!roots.has(cursor)) {
    if (seen.has(cursor)) {
      cursor = path.slice(seen.get(cursor)).reduce((a, b) => a < b ? a : b);
      break;
    }
    seen.set(cursor, path.length);
    path.push(cursor);
    const parent = rows.get(cursor).parent;
    if (!rows.has(parent)) break;
    cursor = parent;
  }
  const root = roots.get(cursor) ?? cursor;
  for (const key of path) roots.set(key, root);
  return root;
}

export function createQueue() {
  let history = new Map();
  let clock = 0;
  return function observe(snapshot, now) {
    clock = Math.max(clock, now);
    const rows = new Map(snapshot.map(row => [row.id, row]));
    const roots = new Map();
    const groups = new Map();
    const next = new Map();
    for (const [id, row] of rows) {
      const prev = history.get(id);
      const blocked = row.status === "blocked";
      const times = (prev?.times ?? []).filter(t => clock - t <= WINDOW_MS);
      if (blocked && !prev?.blocked) times.push(clock);
      const start = blocked && prev?.blocked ? prev.start : clock;
      next.set(id, {blocked, times, start});
      if (!blocked) continue;

      const root = family(id, rows, roots);
      const group = groups.get(root) ?? {root, waitMs: 0, members: []};
      const waitMs = clock - start;
      group.waitMs = Math.max(group.waitMs, waitMs);
      group.overdue = group.waitMs >= AGE_MS;
      group.members.push({id, waitMs, hits: times.length, repeat: times.length >= 3});
      groups.set(root, group);
    }
    history = next;
    for (const g of groups.values()) {
      g.members.sort((a, b) => b.waitMs - a.waitMs || compare(a.id, b.id));
    }
    return [...groups.values()].sort((a, b) =>
      Number(b.overdue) - Number(a.overdue) ||
      (!a.overdue && b.members.length - a.members.length) ||
      b.waitMs - a.waitMs || compare(a.root, b.root));
  };
}

// Pane-less children may only be present in terminals().
export function snapshot(terminals, agents) {
  const listed = new Map(agents.map(a => [a.address, a.status]));
  return terminals.filter(t => t.state === "live").map(t => ({
    id: t.address,
    parent: t.parent,
    status: listed.get(t.address) ?? (t.status === "error" ? "blocked" : t.status)
  }));
}
