import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { prepare, initial, factor, solve, demo } from "./engine.mjs";
import { diagnose } from "./diagnostics.mjs";

const h = await highs(),
  date = "2026-01-02";
const data = prepare(
  [1, 2].map((i) => ({
    date,
    fund: "F" + i,
    yield: i,
    daily: i === 1 ? 60 : 30,
    weekly: 80,
    wam: 20,
  })),
);
const c = {
  ...initial,
  date,
  daily: 45,
  cap: 100,
  factors: [{ ...factor("yield"), z: false }],
};
const run = (options = {}) => diagnose(h, data, { ...c, ...options });
const near = (x, y) => assert.ok(Math.abs(x - y) < 0.0001, x + " != " + y);
const exposure = (name, fund, limit) => ({
  name,
  key: "__weight",
  op: ">=",
  limit,
  funds: [fund],
});

test("feasible baseline compares each limit in native units", () => {
  const a = run();
  assert.equal(a.status, "feasible");
  const row = a.options.find((x) => x.id === "daily");
  near(row.scoreCost, 0.5);
  near(row.yieldCostBps, 50);
});
for (const mode of ["LP", "MIP", "QP"])
  test(
    mode + " diagnoses a liquidity floor beyond the attainable maximum",
    () => {
      const a = run({ mode, daily: 70 });
      assert.equal(a.status, "conflict", a.reason);
      assert.deepEqual(
        a.conflict.map((x) => x.id),
        ["daily"],
      );
      const row = a.options[0];
      near(row.proposed, 60);
      near(row.change, -10);
      near(row.yield, 1);
      assert.ok(row.precision < 0.0001);
      assert.equal(
        solve(h, data, { ...c, mode, daily: row.proposed }).status,
        "Optimal",
      );
    },
  );
test("jointly impossible rules are diagnosed without changing the originals", () => {
  const options = {
    daily: 0,
    rules: [
      exposure("Reserve", "F1", 65),
      exposure("Income", "F2", 60),
      { ...exposure("Prefer", "F2", 70), soft: true, penalty: 0.001 },
    ],
  };
  const before = structuredClone(options),
    report = run(options);
  assert.deepEqual(options, before);
  assert.deepEqual(
    report.conflict.map((x) => x.name),
    ["Reserve", "Income"],
  );
  near(report.options[0].proposed, 40);
  near(report.options[1].proposed, 35);
});
test("independent conflicts require multiple edits, with normalized distance", () => {
  const report = run({ daily: 70, weekly: 90 });
  assert.equal(report.status, "conflict", report.reason);
  assert.equal(report.options.length, 0);
  near(report.joint.fraction, 1 / 7);
  const edits = Object.fromEntries(
    report.joint.edits.map((x) => [x.id, x.proposed]),
  );
  assert.doesNotThrow(() => solve(h, data, { ...c, ...edits }));
});
test("holding count changes in integer steps", () => {
  const report = run({ cap: 60, mode: "MIP", count: 1 });
  assert.equal(report.options.find((x) => x.id === "count").proposed, 2);
  near(report.options.find((x) => x.id === "cap").proposed, 100);
});
test("turnover pressure and fixed trading restrictions are distinguished", () => {
  const rebalance = {
    date,
    holdings: [{ fund: "F2", amount: 100, nav: 1 }],
    flowUsd: 0,
    maxTurnoverPct: 10,
    buyBps: 0,
    sellBps: 0,
    costWeight: 0,
  };
  const a = run({ amount: 100, rebalance });
  near(a.options.find((x) => x.id === "turnover").proposed, 50);
  const b = run({
    amount: 90,
    rebalance: { ...rebalance, lockOthers: true, flowUsd: -10 },
  });
  assert.equal(b.status, "fixed");
});
test("invalid and incomplete diagnostics never masquerade as proven conflicts", () => {
  assert.equal(run({ daily: -10 }).status, "invalid");
  assert.equal(diagnose(h, data, c, { budget: 0 }).status, "incomplete");
  assert.equal(
    run({ cap: 10, rules: [exposure("Bad", "missing", 2)] }).status,
    "invalid",
  );
});
test("group conflicts respect immutable restricted fund eligibility", () => {
  const a = run({
    daily: 0,
    restricted: ["F2"],
    groups: [{ name: "Sponsor", kind: "sponsor", funds: ["F2"] }],
    rules: [
      {
        name: "Reserve",
        key: "__weight",
        group: "Sponsor",
        op: ">=",
        limit: 20,
      },
    ],
  });
  assert.equal(a.status, "conflict", a.reason);
  near(a.options[0].proposed, 0);
});

test("MIP boundary proposals survive numerical rejection near the demo limit", () => {
  const d = prepare(demo());
  const policy = { ...initial, date: d.dates.at(-1), mode: "MIP", daily: 70 };
  const a = diagnose(h, d, policy);
  assert.equal(a.status, "conflict", a.reason);
  assert.ok(a.options[0].precision < 0.001);
  assert.equal(
    solve(h, d, { ...policy, daily: a.options[0].proposed }).status,
    "Optimal",
  );
});
