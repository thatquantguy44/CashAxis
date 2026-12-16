import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { prepare, initial, solve, factor } from "./engine.mjs";
import { turnover } from "./turnover.mjs";

const h = await highs();
const date = "2026-01-02";
const rows = [1, 2].map((i) => ({
  date,
  fund: "F" + i,
  yield: i,
  daily: 60,
  weekly: 80,
  wam: 10,
}));
const data = prepare(rows);
const cfg = {
  ...initial,
  date,
  amount: 100,
  cap: 100,
  factors: [{ ...factor("yield"), z: false }],
  penalty: 0.1,
};
const position = { fund: "F1", amount: 100, nav: 2 };
const base = {
  date,
  holdings: [position],
  flowUsd: 0,
  maxTurnoverPct: 25,
  buyBps: 10,
  sellBps: 20,
  costWeight: 100,
};
const run = (p = {}, q = {}) =>
  solve(h, data, { ...cfg, ...q, rebalance: { ...base, ...p } });
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " expected " + y);
test("AC01 rejects invalid data, accepts prior snapshots, and disables cleanly", () => {
  assert.equal(turnover(rows, cfg).evaluate(), null);
  assert.doesNotThrow(() =>
    turnover(rows, { ...cfg, rebalance: { ...base, date: "2025-12-31" } }),
  );
  for (const p of [
    { date: "2026-01-03" },
    { date: "2025-02-29" },
    { holdings: [position, position] },
    { holdings: [{ fund: "F3", amount: 100 }] },
    { flowUsd: 1 },
    { maxTurnoverPct: -1 },
    { costWeight: Infinity },
    { buyBps: -1 },
    { sellBps: "" },
  ]) {
    assert.throws(() =>
      turnover(rows, { ...cfg, rebalance: { ...base, ...p } }),
    );
  }
});
for (const mode of ["LP", "MIP", "QP"]) {
  test(mode + " AC02 and AC03 cap and asymmetric costs", () => {
    const r = run({}, { mode });
    near(r.rebalance.turnoverPct, 25);
    near(r.rebalance.costUsd, 0.075);
    near(r.rebalance.sellUsd, 25);
    near(r.rebalance.buyUsd, 25);
    near(r.objective, 1.25 - 0.075 - (mode === "QP" ? 0.0625 : 0));
  });
  test(mode + " AC04 full liquidation retains both legs of repurchases", () => {
    const r = run(
      { maxTurnoverPct: 100, liquidateAll: true, lockOthers: true },
      { mode },
    );
    near(r.rebalance.sellUsd, 100);
    near(r.rebalance.buyUsd, 100);
    near(r.rebalance.costUsd, 0.3);
    near(r.rebalance.turnoverPct, 100);
    near(r.objective, 2 - 0.3 - (mode === "QP" ? 0.1 : 0));
  });
}
test("AC02 pure cash flows consume no turnover", () => {
  for (const flowUsd of [-20, 20]) {
    const r = run(
      { maxTurnoverPct: 0, flowUsd },
      { amount: 100 + flowUsd },
    ).rebalance;
    near(r.sellUsd, Math.max(-flowUsd, 0));
    near(r.buyUsd, Math.max(flowUsd, 0));
    near(r.turnoverPct, 0);
  }
  assert.throws(() => run({ maxTurnoverPct: 0 }, { cap: 60 }), /infeasible/i);
});
test("AC03 cost aversion changes allocation and zero weight retains fee reporting", () => {
  near(run({ costWeight: 1000 }).rebalance.turnoverPct, 0);
  const r = run({ costWeight: 0 });
  near(r.objective, 1.25);
  near(r.rebalance.costUsd, 0.075);
});
test("AC04 sized sale locked to original shares with alternative fund preferred less", () => {
  for (const [saleUnit, saleSize] of [
    ["shares", 10],
    ["usd", 20],
    ["percent", 20],
  ]) {
    const r = run(
      { holdings: [{ ...position, saleUnit, saleSize }], lockOthers: true },
      { factors: [{ ...cfg.factors[0], dir: -1 }] },
    ).rebalance;
    const f = r.details.find((d) => d.fund === "F1");
    near(f.soldShares, 10);
    near(f.targetShares, 40);
    near(f.forcedUsd, 20);
    near(f.boughtShares, 0);
    near(f.tradeUsd, -20);
    near(r.buyUsd, 20);
  }
});
test("AC04 buyback retains directed costs, zero-weight gross trading is minimal", () => {
  const p = {
    holdings: [{ ...position, saleUnit: "usd", saleSize: 20 }],
    allowBuyback: true,
    costWeight: 0,
    maxTurnoverPct: 100,
  };
  const r = run(p, { factors: [{ ...cfg.factors[0], dir: -1 }] }).rebalance;
  near(r.details.find((d) => d.fund === "F1").boughtShares, 10);
  near(r.turnoverPct, 20);
  near(r.costUsd, 0.06);
  near(run({ lockOthers: true }).rebalance.sellUsd, 0);
  assert.throws(() => run({ ...p, maxTurnoverPct: 19 }), /infeasible/i);
});
test("AC04 invalid NAV, oversales and impossible dates fail closed", () => {
  for (const p of [
    { nav: 0 },
    { saleUnit: "shares", saleSize: 51 },
    { saleUnit: "percent", saleSize: 101 },
    { saleUnit: "usd", saleSize: 0 },
    { saleUnit: "unknown" },
  ]) {
    assert.throws(() =>
      turnover(rows, {
        ...cfg,
        rebalance: { ...base, holdings: [{ ...position, ...p }] },
      }),
    );
  }
});
test("AC04 individual full sale, fractional shares and directed withdrawal", () => {
  const all = run(
    { holdings: [{ ...position, saleUnit: "all" }], maxTurnoverPct: 100 },
    { factors: [{ ...cfg.factors[0], dir: -1 }] },
  ).rebalance;
  near(all.turnoverPct, 100);
  near(all.details.find((d) => d.fund === "F1").targetShares, 0);
  const out = run(
    {
      holdings: [{ ...position, saleUnit: "shares", saleSize: 10.25 }],
      lockOthers: true,
      flowUsd: -20.5,
      maxTurnoverPct: 0,
    },
    { amount: 79.5 },
  ).rebalance;
  near(out.turnoverPct, 0);
  near(out.sellUsd, 20.5);
  near(out.buyUsd, 0);
  near(out.costUsd, 0.041);
});
test("AC02 cash-only start and independent enforcement of turnover and locks", () => {
  const r = run({ holdings: [], flowUsd: 100, maxTurnoverPct: 0 }).rebalance;
  near(r.buyUsd, 100);
  near(r.sellUsd, 0);
  near(r.turnoverPct, 0);
  const candidate = rows.map((row, i) => ({ ...row, weight: i }));
  assert.throws(
    () => turnover(candidate, { ...cfg, rebalance: base }).evaluate(),
    /turnover/,
  );
  assert.throws(
    () =>
      turnover(candidate, {
        ...cfg,
        rebalance: { ...base, lockOthers: true },
      }).evaluate(),
    /restriction/,
  );
});
