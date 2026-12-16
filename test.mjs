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
