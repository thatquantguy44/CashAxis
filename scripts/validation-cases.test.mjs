import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { initial, solve, factor, prepare } from "../engine.mjs";

const h = await highs(),
  date = "2026-01-02";
const panel = [1, 2].map((i) => ({
  date,
  fund: "F" + i,
  yield: i,
  daily: i === 1 ? 60 : 30,
  weekly: 80,
  wam: 20,
}));
const base = {
  ...initial,
  date,
  cap: 100,
  daily: 40,
  factors: [{ ...factor("yield"), z: false }],
};
const close = (x, y) => assert.ok(Math.abs(x - y) <= 1e-6, x + " vs " + y);
const run = (rows, config) => solve(h, prepare(rows), { ...base, ...config });
test("V02 analytical weights and independent objective values", () => {
  for (const [mode, settings, weight, value] of [
    ["LP", {}, 2 / 3, 5 / 3],
    ["MIP", { count: 1 }, 0, 1],
    ["QP", { daily: 0, penalty: 2 }, 5 / 8, 9 / 16],
  ]) {
    const r = run(panel, { mode, ...settings });
    close(r.rows.find((x) => x.fund === "F2").weight, weight);
    close(r.objective, value);
    if (mode !== "LP") assert.equal(r.prices, null);
  }
});
test("V03 ordering and capital invariance plus perturbation at a corner", () => {
  for (const rows of [panel, [...panel].reverse()])
    for (const amount of [100, 1e8]) {
      for (const daily of [30, 40, 40.001, 60]) {
        const r = run(rows, { amount, daily });
        close(r.objective, 1 + (60 - daily) / 30);
        close(
          r.rows.find((x) => x.fund === "F2").dollars,
          amount * ((60 - daily) / 30),
        );
        close(r.rows.find((x) => x.fund === "F2").weight, (60 - daily) / 30);
      }
      assert.throws(() => run(rows, { amount, daily: 60.001 }), /Infeasible/);
    }
});
test("V03 tied yield admits alternatives and constant factors normalize to zero", () => {
  const tied = panel.map((x) => ({ ...x, yield: 1 }));
  for (const rows of [tied, [...tied].reverse()]) {
    const r = run(rows, { factors: [factor("yield")] });
    close(r.objective, 0);
    assert.ok(r.metrics.daily.target >= 40 - 1e-6);
    close(
      r.rows.reduce((a, x) => a + x.weight, 0),
      1,
    );
  }
});

test("W03 five percentage points of soft exposure cost 0.05 score", () => {
  const rule = {
    name: "F2 ceiling",
    key: "__weight",
    funds: ["F2"],
    op: "<=",
    limit: 20,
    soft: true,
    penalty: 0.01,
  };
  const hard = { ...rule, name: "F2 floor", op: ">=", limit: 25, soft: false };
  const r = run(panel, {
    rules: [rule, hard, { ...hard, name: "F2 maximum", op: "<=" }],
  });
  close(r.mandates.details[0].actual, 25);
  close(r.mandates.penalty, 0.05);
});
