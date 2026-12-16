import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { mandates } from "./mandates.mjs";
import { initial, prepare, solve, factor } from "./engine.mjs";

const h = await highs();
const date = "2026-01-01";
const data = prepare(
  ["A", "B"].map((fund, i) => ({
    fund,
    date,
    yield: i + 1,
    wam: 20,
    daily: 60,
    weekly: 80,
  })),
);
const config = {
  ...initial,
  date,
  cap: 100,
  factors: [{ ...factor("yield"), z: false }],
};
const rule = {
  name: "B ceiling",
  key: "__weight",
  funds: ["B"],
  op: "<=",
  limit: 40,
  soft: false,
};
const run = (rules, c = {}) => solve(h, data, { ...config, rules, ...c });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " expected " + b);
const bWeight = (r) => r.rows.find((x) => x.fund === "B").weight;

test("AC01 hard exposure in LP, MIP and QP", () => {
  for (const mode of ["LP", "MIP", "QP"]) {
    const r = run([rule], { mode });
    near(bWeight(r), 0.4);
    near(r.mandates.details[0].slack, 0);
    near(r.mandates.penalty, 0);
  }
});
test("AC01 metric contribution and intersection membership", () => {
  const r = run([{ ...rule, key: "yield", limit: 0.8 }]);
  near(bWeight(r), 0.4);
  const rows = ["A", "B", "C"].map((fund, i) => ({
    fund,
    stats: { v: i },
    weight: [0.1, 0.4, 0.5][i],
  }));
  const result = mandates(rows, {
    cap: 100,
    rules: [
      {
        ...rule,
        funds: ["A", "B"],
        op: ">=",
        when: { key: "v", op: ">=", limit: 1 },
      },
    ],
  }).evaluate();
  near(result.details[0].actual, 40);
});
test("AC02 price changes soft breach and objective", () => {
  const soft = { ...rule, soft: true, penalty: 0.005 };
  for (const mode of ["LP", "MIP"]) {
    const r = run([soft], { mode });
    near(bWeight(r), 1);
    near(r.mandates.details[0].violation, 60);
    near(r.mandates.penalty, 0.3);
    near(r.objective, 1.7);
    near(bWeight(run([{ ...soft, penalty: 0.02 }], { mode })), 0.4);
  }
  const q = run([soft], { mode: "QP", penalty: 2 });
  // In the breached region d/dx = 1 - 0.5 - 2(4x - 2).
  near(bWeight(q), 0.5625);
  near(q.objective, 1.5625 - 2 * (0.5625 ** 2 + 0.4375 ** 2) - 0.005 * 16.25);
});
test("AC02 soft shortfall, concurrent rows and zero coefficient", () => {
  const r = run([
    { ...rule, soft: true, penalty: 0.005, op: ">=", limit: 80, name: "floor" },
    rule,
  ]);
  near(r.mandates.penalty, 0.2);
  near(r.mandates.details[0].slack, -40);
  const zero = prepare(
    [...data.at.get(date)].map(([fund, stats]) => ({
      date,
      fund,
      ...stats,
      zero: 0,
    })),
  );
  const out = solve(h, zero, {
    ...config,
    rules: [
      { ...rule, key: "zero", op: ">=", limit: 2, soft: true, penalty: 0.1 },
    ],
  });
  near(out.mandates.penalty, 0.2);
});
test("AC03 validation and named infeasibility", () => {
  for (const invalid of [
    { funds: ["missing"] },
    { funds: ["B", "B"] },
    { key: "absent" },
    { limit: NaN },
    { op: "=" },
    { soft: true, penalty: 0 },
    { when: { key: "yield", op: "<=", limit: 1 } },
  ])
    assert.throws(() => run([{ ...rule, ...invalid }]), /B ceiling/);
  assert.throws(() => run([rule, rule]), /B ceiling/);
  assert.throws(
    () => run([{ ...rule, op: ">=", limit: 70 }], { cap: 60 }),
    /Infeasible.*B ceiling/,
  );
  const rows = [
    { fund: "A", weight: 0.1 },
    { fund: "B", weight: 0.9 },
  ];
  assert.throws(
    () => mandates(rows, { cap: 100, rules: [rule] }).evaluate(),
    /B ceiling/,
  );
});
test("AC03 disabled rules preserve optimum", () => {
  near(run([]).objective, 2);
  near(run(undefined).objective, 2);
});

test("AC01 conditional snapshot and unrestricted metric", () => {
  const r = run([
    {
      ...rule,
      funds: [],
      when: { key: "yield", op: "<=", limit: 1 },
      op: ">=",
      limit: 60,
    },
  ]);
  near(bWeight(r), 0.4);
  const ceiling = run([{ ...rule, key: "yield", funds: [], limit: 1.4 }]);
  near(bWeight(ceiling), 0.4);
});
test("AC03 conflicting rules remain hard and names cannot change LP syntax", () => {
  const minimum = { ...rule, op: ">=", name: "B floor", limit: 50 };
  assert.throws(() => run([minimum, rule]), /Infeasible/);
  const malicious = "Bad\nEnd";
  const result = run([{ ...rule, name: malicious }]);
  assert.ok(!result.lp.includes(malicious));
  near(bWeight(result), 0.4);
});
