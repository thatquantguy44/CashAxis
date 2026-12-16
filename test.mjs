import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import {
  solve,
  score,
  initial,
  prepare,
  factor,
  feature,
  demo,
} from "./engine.mjs";
const h = await highs();
const date = "2026-01-02";
const pair = [1, 2].map((i) => ({
  date,
  fund: "F" + i,
  yield: i,
  daily: i === 2 ? 30 : 60,
  weekly: 80,
  wam: 20,
  expense: i * 0.1,
}));
const data = prepare(pair),
  f = { ...factor("yield"), z: false };
const c = { ...initial, date, cap: 100, daily: 0, factors: [f] };
const run = (p) => solve(h, data, { ...c, ...p });
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " expected " + y);
test("LP binding liquidity floor", () =>
  near(run({ daily: 40 }).rows[0].weight, 2 / 3));
test("MIP cardinality forces lower yield liquid fund", () =>
  assert.equal(run({ daily: 40, mode: "MIP", count: 1 }).rows[0].fund, "F1"));
test("MIP minimum holding forces 60/40", () =>
  near(run({ daily: 40, mode: "MIP", floor: 40 }).rows[0].weight, 0.6));
test("QP analytic interior optimum", () =>
  near(run({ mode: "QP", penalty: 2 }).rows[0].weight, 0.625));
test("constant z-score has no effect", () =>
  near(run({ factors: [factor("wam")] }).objective, 0));
test("expense direction and normalized weights", () =>
  near(
    run({ factors: [factor("expense", 3), factor("yield", 1)] }).objective,
    0.5,
  ));
test("raw negative direction", () =>
  near(run({ factors: [{ ...f, dir: -1 }] }).objective, -1));
test("infeasible floor", () =>
  assert.throws(() => run({ daily: 70 }), /Infeasible/));
test("duplicate fund", () =>
  assert.throws(() => prepare([...pair, ...pair]), /Duplicate/));
test("invalid data", () =>
  assert.throws(() => prepare([{ ...pair[0], daily: "" }]), /Missing/));
test("window math", () =>
  assert.deepEqual(
    ["Mean", "Volatility", "Change", "Minimum", "Maximum"].map((o) =>
      feature([2, 4], o),
    ),
    [3, 1, 2, 2, 4],
  ));
const past = pair.map((r) => ({ ...r, date: "2026-01-01", yield: 0 })),
  rolling = { ...c, factors: [{ ...f, op: "Mean", window: 2 }] };
test("no lookahead", () =>
  near(
    score(
      prepare([
        ...past,
        ...pair,
        { ...pair[1], date: "2026-01-03", yield: 100 },
      ]),
      rolling,
    )[1].score,
    1,
  ));
test("missing window rejected", () =>
  assert.throws(
    () => score(prepare([past[0], ...pair]), rolling),
    /Incomplete/,
  ));
test("demo all modes checked and fully invested", () => {
  const d = prepare(demo());
  for (const mode of ["LP", "MIP", "QP"]) {
    const r = solve(h, d, { ...initial, date: d.dates.at(-1), mode });
    near(
      r.rows.reduce((s, t) => s + t.weight, 0),
      1,
    );
    assert(r.checks.every((t) => t.slack >= -1e-6));
  }
});

test("AC02: rolling cutoff excludes later values from every score and allocation", () => {
  const historical = [...past, ...pair];
  const future = { ...pair[1], date: "2026-01-03", yield: 100 };
  const before = solve(h, prepare(historical), rolling);
  const after = solve(h, prepare([...historical, future]), rolling);
  assert.deepEqual(after.rows, before.rows);
  near(after.objective, before.objective);
});

test("AC03: signed contributions reconcile for both funds", () => {
  const rows = score(data, {
    ...c,
    factors: [factor("expense", 3), factor("yield", 1), factor("wam", 4)],
  });
  // A constant z-score has zero contribution but retains its share of weight.
  for (const row of rows) {
    const sign = row.fund === "F1" ? 1 : -1;
    near(row.parts[0].contribution, (sign * 3) / 8);
    near(row.parts[1].contribution, -sign / 8);
    near(row.parts[2].contribution, 0);
    near(row.score, sign / 4);
  }
  const two = score(data, {
    ...c,
    factors: [factor("expense", 3), factor("yield", 1)],
  });
  near(two[0].score, 0.5);
  near(two[1].score, -0.5);
});

test("AC04–06: independently reconcile named allocations, dollars, slack and objective", () => {
  const cases = [
    [{ mode: "LP", daily: 40 }, 2 / 3, 0, 5 / 3],
    [{ mode: "MIP", daily: 40, count: 1 }, 0, 20, 1],
    [{ mode: "MIP", daily: 40, count: 2, floor: 40 }, 0.6, 2, 1.6],
    [{ mode: "QP", daily: 0, penalty: 2 }, 0.625, 41.25, 0.5625],
  ];
  for (const [params, f2, slack, optimum] of cases) {
    const result = run(params);
    for (const [name, weight] of [["F1", 1 - f2], ["F2", f2]]) {
      const row = result.rows.find((r) => r.fund === name);
      near(row.weight, weight);
      near(row.dollars / c.amount, weight);
    }
    near(result.checks.find((t) => t.key === "daily").slack, slack);
    near(result.objective, optimum);
  }
});

test("AC07: reject each invalid holding parameter independently", () => {
  for (const invalid of [{ floor: 0 }, { cap: 60, floor: 61 }, { count: 1.5 }]) {
    assert.throws(() => run({ mode: "MIP", ...invalid }), /holding count/);
  }
});
