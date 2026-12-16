import { solve, factor } from "./engine.mjs";
export const axes = {
  daily: "Daily liquidity %",
  weekly: "Weekly liquidity %",
  wam: "WAM days",
  cap: "Largest position %",
  turnover: "Turnover %",
};
const increasing = (k) => ["daily", "weekly"].includes(k);
const tolerance = 1e-7;
function change(c, key, limit) {
  if (key === "turnover") {
    if (!c.rebalance) throw Error("Add holdings in Trading to sweep turnover.");
    return { ...c, rebalance: { ...c.rebalance, maxTurnoverPct: limit } };
  }
  if (key.startsWith("mandate"))
    return {
      ...c,
      rules: c.rules.map((v, i) =>
        key === "mandate" + i ? { ...v, limit } : v,
      ),
    };
  return { ...c, [key]: limit };
}
function objective(c, key, net) {
  const factors = [{ ...factor(key), z: false }];
  if (net) return { ...c, factors };
  if (c.mode === "QP")
    throw Error(
      "Gross objectives require LP or MIP. Use penalized sweep for QP.",
    );
  return {
    ...c,
    factors,
    rules: (c.rules || []).filter((r) => !r.soft),
    rebalance: c.rebalance ? { ...c.rebalance, costWeight: 0 } : null,
  };
}
export function measure(r, key) {
  if (key === "turnover") return r.rebalance?.turnoverPct ?? null;
  return key === "cap" ? 100 * r.rows[0].weight : r.metrics[key].target;
}
export function opening(r, key) {
  if (!r.rebalance || key === "turnover") return null;
  const legs = r.rebalance.details,
    total = legs.reduce((a, l) => a + l.currentUsd, 0);
  if (!total) return null;
  if (key === "cap")
    return (100 * Math.max(...legs.map((l) => l.currentUsd))) / total;
  const weights = new Map(legs.map((l) => [l.fund, l.currentUsd / total]));
  return r.rows.reduce((a, b) => a + weights.get(b.fund) * b.stats[key], 0);
}
// Generator allows the browser to yield between synchronous WASM calls.
export function* sweep(h, data, c, { axis, from, to, steps, net = false }) {
  if (
    !Object.hasOwn(axes, axis) ||
    ![from, to].every(Number.isFinite) ||
    from < 0 ||
    from >= to ||
    !Number.isInteger(steps) ||
    steps < 2 ||
    steps > 41
  )
    throw Error("Choose an increasing nonnegative range and 2–41 points.");
  const base = objective(c, "yield", net);
  const bound = axis === "turnover" ? c.rebalance?.maxTurnoverPct : c[axis];
  if (bound == null) throw Error("Add holdings in Trading to sweep turnover.");
  const start = Date.now();
  for (let i = 0; i < steps; i++) {
    const limit = from + ((to - from) * i) / (steps - 1);
    try {
      if (Date.now() - start > 15000)
        throw Error("Skipped • time budget reached");
      if (
        increasing(axis) ? limit < bound - tolerance : limit > bound + tolerance
      )
        throw Error("Outside current policy");
      const result = solve(h, data, change(base, axis, limit));
      yield {
        limit,
        result,
        x: measure(result, axis),
        yield: measure(result, "yield"),
      };
    } catch (e) {
      yield { limit, error: e.message };
    }
  }
}
export function classify(points, axis) {
  const sign = increasing(axis) ? 1 : -1;
  const ordered = points
    .filter((p) => p.result)
    .sort((a, b) => sign * (a.x - b.x));
  let prev;
  for (const p of ordered) {
    p.efficient = !ordered.some(
      (q) =>
        sign * (q.x - p.x) >= -tolerance &&
        q.yield >= p.yield - tolerance &&
        (sign * (q.x - p.x) > tolerance || q.yield > p.yield + tolerance),
    );
    if (!p.efficient) continue;
    if (prev && Math.abs(p.x - prev.x) > tolerance)
      p.marginal = (100 * (prev.yield - p.yield)) / Math.abs(p.x - prev.x);
    prev = p;
  }
  return points;
}
export function frontier(h, data, c, opt) {
  return classify([...sweep(h, data, c, opt)], opt.axis);
}
export function lexicographic(h, data, c, key, bps) {
  if (
    !["daily", "weekly", "wam"].includes(key) ||
    !Number.isFinite(bps) ||
    bps < 0
  )
    throw Error("Select a secondary metric and nonnegative yield budget.");
  const first = solve(h, data, objective(c, "yield", false));
  const best = measure(first, "yield");
  const next = objective(c, key, false);
  let name = "Yield budget";
  while (next.rules.some((rule) => rule.name.trim() === name)) name += "*";
  next.rules.push({ key: "yield", name, op: ">=", limit: best - bps / 100 });
  const result = solve(h, data, next);
  return {
    ...result,
    primaryYield: best,
    budgetBps: bps,
    concessionBps: 100 * (best - measure(result, "yield")),
  };
}
export function limits(r) {
  const entries = r.checks.map((v) => ({
    ...v,
    id: { "Fund cap %": "cap", Holdings: "count" }[v.key] || v.key,
  }));
  r.mandates.details.forEach((v, i) =>
    entries.push({ ...v, id: "mandate" + i, key: v.name }),
  );
  if (r.rebalance) {
    const limit = r.config.rebalance.maxTurnoverPct,
      actual = r.rebalance.turnoverPct;
    entries.push({
      id: "turnover",
      key: "Turnover %",
      op: "<=",
      limit,
      actual,
      slack: limit - actual,
    });
  }
  return entries.map((v) => ({ ...v, shadow: r.prices?.[v.id] ?? null }));
}
export function sensitivity(h, data, r, id, bump) {
  const entry = limits(r).find((v) => v.id === id);
  if (!entry || !Number.isFinite(bump) || !bump)
    throw Error("Select a limit and enter a nonzero change.");
  const limit = entry.limit + bump;
  const header = {
    ...entry,
    bump,
    newLimit: limit,
    predicted: entry.shadow == null ? null : entry.shadow * bump,
  };
  try {
    const result = solve(h, data, change(r.config, id, limit));
    const delta = result.objective - r.objective;
    return {
      ...header,
      result,
      delta,
      slope: delta / bump,
      yieldBps: 100 * (measure(result, "yield") - measure(r, "yield")),
    };
  } catch (e) {
    return { ...header, error: e.message };
  }
}
export function explain(r) {
  return [
    ...r.config.factors.map((f, i) => ({
      name: f.key + " · " + f.op,
      value: r.rows.reduce((a, x) => a + x.weight * x.parts[i].contribution, 0),
    })),
    { name: "Mandates", value: -r.mandates.penalty },
    { name: "Trading", value: -(r.rebalance?.penalty ?? 0) },
    {
      name: "Concentration",
      value: r.config.mode === "QP" ? -r.config.penalty * r.hhi : 0,
    },
  ];
}
