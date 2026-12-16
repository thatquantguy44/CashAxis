import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { solve, initial, prepare, factor } from "./engine.mjs";
import { capture, decode, replay, runId } from "./scenarios.mjs";
import { diagnose } from "./diagnostics.mjs";
import { frontier } from "./research.mjs";

const h = await highs(),
  date = "2026-12-15";
const rows = ["A", "B", "C"].map((fund, i) => ({
  date,
  fund,
  yield: [3, 1, 2][i],
  daily: 60,
  weekly: 80,
  wam: 20,
}));
const data = prepare(rows);
const base = {
  ...initial,
  date,
  cap: 60,
  mode: "MIP",
  amount: 900,
  factors: [{ ...factor("yield"), z: false }],
  groups: [{ name: "Core", kind: "family", funds: ["A", "B"], children: [] }],
  rules: [
    { name: "Family cap", group: "Core", op: "<=", key: "__weight", limit: 67 },
  ],
  rebalance: {
    date,
    flowUsd: -100,
    exactRaise: true,
    withdrawalDays: 0,
    maxTurnoverPct: 100,
    buyBps: 1,
    sellBps: 2,
    costWeight: 1,
    saleGroup: "Core",
    holdings: [
      { fund: "A", amount: 400, nav: 1, sellDays: 1 },
      {
        fund: "B",
        amount: 300,
        nav: 2,
        incrementUsd: 25,
        minTradeUsd: 50,
        sellBps: 20,
      },
      { fund: "C", amount: 300, nav: 1, locked: true },
    ],
  },
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " vs " + b);
test("replay MIP withdrawal from a group with delayed source, fund rates and a locked holding", () => {
  const record = capture(
    data,
    base,
    {
      account: "Treasury",
      mandate: "Operating",
      name: "Day zero",
      source: "Synthetic",
    },
    [],
  );
  const result = replay(h, decode(JSON.stringify(record)));
  assert.equal(record.runId, runId(data, result.config));
  near(result.rebalance.buyUsd, 0);
  near(result.rebalance.sellUsd, 100);
  near(result.rebalance.costUsd, 0.2);
  near(result.rebalance.details.find((x) => x.fund === "B").soldShares, 50);
  near(result.mandates.groups[0].exposure, 200 / 3);
  near(result.metrics.yield.target, 2000 / 900);
  const points = frontier(h, data, base, {
    axis: "daily",
    from: 40,
    to: 61,
    steps: 2,
  });
  near(points[0].result.rebalance.costUsd, 0.2);
  assert.ok(points[1].error);
});
test("restricted sale sources cannot fund illegal increments or unapproved dates", () => {
  for (const flowUsd of [-101, -25]) {
    assert.throws(() =>
      solve(h, data, {
        ...base,
        amount: 1000 + flowUsd,
        rebalance: { ...base.rebalance, flowUsd },
      }),
    );
  }
  assert.throws(() => solve(h, data, { ...base, restricted: ["C"] }));
});
test("group cap diagnosis leaves original sales and policy intact", () => {
  const c = structuredClone(base);
  c.rules[0].limit = 65;
  const prior = structuredClone(c);
  const diagnosis = diagnose(h, data, c);
  assert.deepEqual(c, prior);
  assert.equal(diagnosis.status, "conflict", diagnosis.reason);
  const repair = diagnosis.options.find((x) => x.name === "Family cap");
  assert.ok(Math.abs(repair.proposed - 200 / 3) < 0.001);
});
