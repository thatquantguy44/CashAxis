import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { initial, factor, solve, prepare } from "./engine.mjs";
const h = await highs(),
  date = "2026-12-15";
const data = prepare(
  ["A", "B"].map((fund, i) => ({
    date,
    fund,
    yield: 2 - i,
    daily: 60,
    weekly: 80,
    wam: 15,
  })),
);
const setup = {
  ...initial,
  cap: 100,
  date,
  penalty: 0.05,
  factors: [{ ...factor("yield"), z: false }],
};
const mandate = {
  name: "A cap",
  key: "__weight",
  op: "<=",
  limit: 40,
  soft: false,
  penalty: 0.1,
  funds: ["A"],
};
const base = {
  date,
  holdings: [
    { fund: "A", amount: 600, nav: 2, saleUnit: "shares", saleSize: 100 },
    { fund: "B", amount: 400, nav: 1, saleUnit: "none", saleSize: 0 },
  ],
  flowUsd: 0,
  maxTurnoverPct: 100,
  buyBps: 10,
  sellBps: 20,
  costWeight: 1,
  lockOthers: true,
  liquidateAll: false,
  allowBuyback: false,
};
const run = (mode, rules = [mandate], params = {}) =>
  solve(h, data, {
    ...setup,
    mode,
    rules,
    amount: 1000 + (params.flowUsd || 0),
    rebalance: { ...base, ...params },
  });
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " != " + y);
for (const mode of ["LP", "MIP", "QP"]) {
  test(mode + " gross sale, mandate and score deductions reconcile", () => {
    const r = run(mode);
    near(r.rebalance.sellUsd, 200);
    near(r.rebalance.buyUsd, 200);
    near(r.rebalance.costUsd, 0.6);
    near(r.rebalance.details.find((x) => x.fund === "A").soldShares, 100);
    near(r.mandates.details[0].actual, 40);
    near(r.objective, 1.4 - 0.0006 - (mode === "QP" ? 0.05 * 0.52 : 0));
  });
  test(
    mode +
      " fully reinvested book charges both gross legs even when final weights coincide",
    () => {
      const r = run(mode, [{ ...mandate, limit: 60 }], { liquidateAll: true });
      near(r.rebalance.sellUsd, 1000);
      near(r.rebalance.buyUsd, 1000);
      near(r.rebalance.costUsd, 3);
      near(r.rebalance.turnoverPct, 100);
      near(r.rebalance.details.find((t) => t.fund === "A").targetUsd, 600);
    },
  );
  test(mode + " soft limit, locked shares and withdrawal", () => {
    const r = run(mode, [{ ...mandate, soft: true }], { flowUsd: -200 });
    near(r.rebalance.sellUsd, 200);
    near(r.rebalance.buyUsd, 0);
    near(r.rebalance.costUsd, 0.4);
    near(r.rebalance.turnoverPct, 0);
    near(r.mandates.penalty, 1);
    near(r.objective, 1.5 - 1 - 0.0005 - (mode === "QP" ? 0.025 : 0));
  });
}
test("incompatible hard mandate and directed sale cannot silently relax", () => {
  assert.throws(
    () => run("LP", [{ ...mandate, op: ">=", limit: 70 }]),
    /infeasible/i,
  );
});

test("QP respects small directed sales in a large diversified book", async () => {
  const { demo } = await import("./engine.mjs");
  const panel = prepare(demo());
  const funds = [...panel.at.get(date).keys()];
  for (const lockOthers of [true, false])
    for (const saleSize of [0.01, 100, 10000]) {
      const holdings = funds.map((fund, i) => ({
        fund,
        amount: 1e8 / funds.length,
        nav: 2,
        saleUnit: i ? "none" : "usd",
        saleSize,
      }));
      const r = solve(h, panel, {
        ...initial,
        date,
        mode: "QP",
        rebalance: { ...base, holdings, lockOthers },
      });
      const first = r.rebalance.details.find((t) => t.fund === funds[0]);
      assert.ok(first.soldUsd >= saleSize - 1e-6);
      near(first.boughtUsd, 0);
      if (lockOthers) near(r.rebalance.sellUsd, saleSize);
    }
});
