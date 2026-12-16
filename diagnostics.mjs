import { asOf, solve } from "./engine.mjs";

// Each endpoint is a redundant bound on a fully invested long-only book.
// Group and conditional rules include zero coefficients outside their scope.
function controls(data, c) {
  const day = asOf(data, c.date).at.get(c.date),
    stats = [...day.values()];
  function extreme(key, sign) {
    return key === "__weight"
      ? sign === 1
        ? 100
        : 0
      : sign * stats.reduce((a, s) => Math.max(a, sign * s[key]), 0);
  }
  const axes = [];
  function add(id, name, original, endpoint) {
    if (Number.isFinite(endpoint) && original !== endpoint)
      axes.push({ id, name, original, endpoint });
  }
  add("daily", "Daily liquidity %", c.daily, 0);
  add("weekly", "Weekly liquidity %", c.weekly, 0);
  add("wam", "WAM days", c.wam, Math.max(c.wam, extreme("wam", 1)));
  add("cap", "Fund cap %", c.cap, 100);
  if (c.mode === "MIP") {
    add("count", "Max holdings", c.count, Math.max(c.count, day.size));
    add("floor", "Min if held %", c.floor, Math.min(c.floor, 0.00001));
  }
  if (c.rebalance) {
    const max = c.rebalance.maxTurnoverPct;
    add("turnover", "Turnover cap %", max, Math.max(100, max));
  }
  c.rules?.forEach((rule, i) => {
    if (!rule.soft) {
      const sign = rule.op === "<=" ? 1 : -1;
      const end = extreme(rule.key, sign);
      if (sign * (end - rule.limit) > 0)
        add("rule" + i, rule.name, rule.limit, end);
    }
  });
  return axes;
}
function at(axis, fraction) {
  const { original, endpoint, id } = axis;
  if (fraction === 1) return endpoint;
  if (fraction === 0) return original;
  const value = original + (endpoint - original) * fraction;
  return id === "count" ? Math.floor(value) : value;
}
function modify(c, axes, fraction) {
  const next = { ...c };
  for (const axis of axes) {
    const { id } = axis,
      value = at(axis, fraction);
    if (id === "turnover")
      next.rebalance = { ...c.rebalance, maxTurnoverPct: value };
    else if (id.startsWith("rule")) {
      const i = Number(id.slice(4));
      if (next.rules === c.rules) next.rules = c.rules.slice();
      next.rules[i] = { ...c.rules[i], limit: value };
    } else next[id] = value;
  }
  return next;
}
function costs(target, reference) {
  return {
    yield: target.metrics.yield.target,
    score: target.objective,
    scoreCost: reference.objective - target.objective,
    yieldCostBps:
      100 * (reference.metrics.yield.target - target.metrics.yield.target),
  };
}

// Yield before every solve so the browser can cancel between WASM calls.
export function* diagnosticSteps(
  h,
  data,
  c,
  { budget = 256, timeMs = 15000 } = {},
) {
  let calls = 0;
  const started = Date.now(),
    state = {};
  function* probe(config) {
    yield calls;
    if (calls >= budget || Date.now() - started >= timeMs)
      throw Error("Analysis budget reached. Narrow the policy or retry.");
    calls++;
    try {
      return solve(h, data, config);
    } catch (e) {
      if (e.message.startsWith("Infeasible •")) {
        state.reason = e.message;
        return null;
      }
      throw e;
    }
  }
  // Locate the first feasible point on a monotone path. Keep the actual
  // feasible side of the bracket, never infer weights from an interpolation.
  function* boundary(axes, free) {
    let lo = 0,
      hi = 1,
      target = free;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      if (
        axes.length === 1 &&
        axes[0].id === "count" &&
        at(axes[0], hi) - at(axes[0], lo) <= 1
      )
        break;
      if (
        axes.every((a) => Math.abs(a.endpoint - a.original) * (hi - lo) <= 1e-5)
      )
        break;
      let result;
      try {
        result = yield* probe(modify(c, axes, mid));
      } catch (err) {
        // A failed post-check proves nothing about feasibility. Near a
        // numeric boundary keep the last verified interval and expose its
        // wider precision. Never move either endpoint using the failed run.
        if (
          /check failed|Allocation failed/.test(err.message) &&
          axes.every((a) =>
            a.id === "count"
              ? at(a, hi) === at(a, lo)
              : Math.abs(a.endpoint - a.original) * (hi - lo) < 0.001,
          )
        )
          break;
        throw err;
      }
      if (result) {
        target = result;
        hi = mid;
      } else lo = mid;
    }
    const edits = axes
      .map((a) => {
        const proposed = at(a, hi);
        return {
          ...a,
          proposed,
          change: proposed - a.original,
          precision: a.id === "count" ? 0 : Math.abs(proposed - at(a, lo)),
        };
      })
      .filter((e) => e.change !== 0);
    return { fraction: hi, edits, ...costs(target, free) };
  }
  try {
    const base = yield* probe(c);
    const axes = controls(data, c);
    const options = [];
    if (base) {
      for (const a of axes) {
        const free = yield* probe(modify(c, [a], 1));
        if (!free)
          throw Error("A relaxed solve failed. Inspect numerical tolerances.");
        options.push({
          ...a,
          proposed: a.endpoint,
          change: a.endpoint - a.original,
          ...costs(base, free),
        });
      }
      return { status: "feasible", calls, options };
    }
    const free = yield* probe(modify(c, axes, 1));
    if (!free) return { status: "fixed", calls, reason: state.reason };
    // Deletion identifies one inclusion-minimal policy conflict. A single
    // successful repair of the original must touch this conflict.
    let conflict = axes.slice(),
      removed = [];
    for (const a of axes) {
      if (!(yield* probe(modify(c, [...removed, a], 1)))) {
        removed.push(a);
        conflict = conflict.filter((x) => x !== a);
      }
    }
    for (const a of conflict) {
      const relaxed = yield* probe(modify(c, [a], 1));
      if (!relaxed) continue;
      const { edits, ...summary } = yield* boundary([a], relaxed);
      options.push({ ...edits[0], ...summary });
    }
    const joint = options.length ? null : yield* boundary(axes, free);
    return { status: "conflict", calls, conflict, options, joint };
  } catch (e) {
    const uncertain =
      /budget reached|optimal solution|check failed|allocation failed|relaxed solve failed/i.test(
        e.message,
      );
    return {
      status: uncertain ? "incomplete" : "invalid",
      calls,
      reason: e.message,
    };
  }
}
export function diagnose(...args) {
  const steps = diagnosticSteps(...args);
  let next;
  do {
    next = steps.next();
  } while (!next.done);
  return next.value;
}
