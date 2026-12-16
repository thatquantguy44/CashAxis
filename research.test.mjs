import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import {
  prepare,
  asOf,
  score,
  solve,
  feature,
  initial,
  factor,
} from "./engine.mjs";
import { frontier, lexicographic, sensitivity, explain } from "./research.mjs";
const h = await highs(),
  date = "2026-01-02",
  prior = "2026-01-01";
const rows = [1, 2].map((i) => ({
  date,
  fund: "F" + i,
  yield: i,
  daily: i === 1 ? 60 : 30,
  weekly: 80,
  wam: 20,
  sofr: 1,
}));
const data = prepare(rows),
  f = { ...factor("yield"), z: false },
  c = { ...initial, date, cap: 100, daily: 30, factors: [f] };
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " vs " + y);
test("cutoffs, revisions, spread and gaps", () => {
  const old = { ...rows[0], date: prior, yield: 3 },
    correction = {
      ...old,
      revision: 1,
      available_at: "2026-01-03T00:00:00Z",
      yield: 99,
    };
  const d = prepare([...rows, old, correction]);
  assert.equal(asOf(d, date).at.get(prior).get("F1").yield, 3);
  assert.equal(asOf(d, "2026-01-03").at.get(prior).get("F1").yield, 99);
  assert.throws(() => prepare([old, old]), /Duplicate/);
  assert.throws(
    () => prepare([{ ...old, available_at: "2025-01-01" }]),
    /availability/,
  );
  const k = { ...f, op: "Mean", window: 2, benchmark: "sofr" };
  assert.throws(() => score(d, { ...c, factors: [k] }), /Incomplete/);
  near(
    score(prepare([rows[0], old, correction]), { ...c, factors: [k] })[0].score,
    1,
  );
  const gap = prepare([
    rows[0],
    { ...old, fund: "F2" },
    { ...old, date: "2025-12-31" },
  ]);
  near(
    score(gap, { ...c, factors: [{ ...k, window: 3, minObs: 2 }] })[0].score,
    1,
  );
});
test("rolling calculations", () => {
  for (const [op, x] of Object.entries({
    "Rolling Z": 1,
    EWMA: 7 / 3,
    Percentile: 75,
    Persistence: 100,
    Deterioration: 0,
    Stability: -1,
  }))
    near(feature([1, 3], op, { halfLife: 1 }), x);
  near(feature([1, 1], "Rolling Z"), 0);
});
test("achieved frontier, failed point and yield budget", () => {
  const a = frontier(h, data, c, { axis: "daily", from: 30, to: 75, steps: 4 });
  near(a[1].yield, 1.5);
  near(a[1].marginal, 50 / 15);
  assert.ok(a[3].error && !a[3].result);
  near(lexicographic(h, data, c, "daily", 10).metrics.daily.target, 33);
  assert.throws(
    () => frontier(h, data, c, { axis: "turnover", from: 0, to: 10, steps: 2 }),
    /holdings/,
  );
});
for (const mode of ["LP", "MIP", "QP"])
  test(mode + " sensitivity and objective bridge", () => {
    const r = solve(h, data, { ...c, mode, daily: 45, penalty: 0.01 });
    const s = sensitivity(h, data, r, "daily", 1);
    if (mode === "LP") {
      near(s.shadow, -1 / 30);
      near(s.delta, -1 / 30);
    } else assert.equal(s.shadow, null);
    near(
      explain(r).reduce((a, b) => a + b.value, 0),
      r.objective,
    );
    assert.ok(sensitivity(h, data, r, "daily", 20).error);
  });
test("cap, mandate and turnover shadow prices are per percentage point", () => {
  const rebalance = {
    date,
    holdings: [{ fund: "F1", amount: 100, nav: 1 }],
    flowUsd: 0,
    maxTurnoverPct: 25,
    buyBps: 10,
    sellBps: 20,
    costWeight: 0,
  };
  for (const [id, update, x] of [
    ["cap", { cap: 80 }, 0.01],
    [
      "mandate0",
      { rules: [{ name: "Reserve", key: "daily", op: ">=", limit: 45 }] },
      -1 / 30,
    ],
    ["turnover", { amount: 100, rebalance }, 0.01],
  ]) {
    const result = solve(h, data, { ...c, ...update });
    const s = sensitivity(h, data, result, id, 1);
    near(s.shadow, x);
    near(s.delta, x);
  }
  const pts = frontier(
    h,
    data,
    { ...c, amount: 100, rebalance },
    { axis: "turnover", from: 0, to: 25, steps: 2 },
  );
  near(pts[1].yield, 1.25);
});
test("hard limits survive gross and penalized sweeps", () => {
  const cfg = {
    ...c,
    daily: 45,
    rules: [
      {
        name: "Preference",
        key: "daily",
        op: ">=",
        limit: 60,
        soft: true,
        penalty: 1,
      },
    ],
  };
  const opt = { axis: "daily", from: 30, to: 60, steps: 3 };
  const gross = frontier(h, data, cfg, opt);
  assert.ok(gross[0].error);
  near(gross[1].yield, 1.5);
  near(frontier(h, data, cfg, { ...opt, net: true })[1].yield, 1);
  near(
    frontier(h, data, { ...cfg, mode: "QP" }, { ...opt, net: true })[1].yield,
    1,
  );
  near(
    lexicographic(h, data, { ...cfg, mode: "MIP" }, "daily", 0).metrics.yield
      .target,
    1.5,
  );
});
