import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { prepare, initial, solve, factor } from "./engine.mjs";
const h = await highs();
const date = "2026-01-02";
const data = prepare(
  ["A", "B", "C"].map((fund, i) => ({
    fund,
    date,
    yield: i + 1,
    daily: 50,
    weekly: 80,
    wam: 20,
  })),
);
const base = {
  ...initial,
  date,
  cap: 100,
  floor: 1,
  penalty: 0.05,
  factors: [{ ...factor("yield"), z: false }],
};
const defaults = {
  date,
  flowUsd: 0,
  maxTurnoverPct: 100,
  buyBps: 0,
  sellBps: 0,
  costWeight: 100,
};
const holding = (fund, amount, options = {}) => ({ fund, amount, ...options });
const run = (holdings, p = {}, options = {}) =>
  solve(h, data, {
    ...base,
    amount: holdings.reduce((s, x) => s + x.amount, 0) + (p.flowUsd ?? 0),
    rebalance: { ...defaults, holdings, ...p },
    ...options,
  }).rebalance;
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-5, x + " != " + y);
const leg = (r, fund) => r.details.find((x) => x.fund === fund);
for (const mode of ["LP", "MIP", "QP"]) {
  test(mode + " fund fees apply to both flexible and fixed sales", () => {
    const holdings = [
      holding("A", 100, { sellBps: 20 }),
      holding("B", 0, { buyBps: 10 }),
      holding("C", 0, { buyBps: 250 }),
    ];
    for (const liquidateAll of [false, true]) {
      const r = run(holdings, { liquidateAll }, { mode });
      near(leg(r, "B").boughtUsd, 100);
      near(r.costUsd, 0.3);
      near(r.penalty, 0.3);
    }
  });
  test(mode + " exact withdrawal honors group, locks and balances", () => {
    const holdings = [
      holding("A", 40),
      holding("B", 35, { locked: true }),
      holding("C", 25, { sellBps: 15 }),
    ];
    const p = { flowUsd: -20, exactRaise: true, saleGroup: "Prime" };
    const c = {
      mode,
      groups: [
        { name: "Prime", kind: "category", funds: ["B", "C"], children: [] },
      ],
    };
    const r = run(holdings, p, c);
    near(leg(r, "C").soldUsd, 20);
    near(r.costUsd, 0.03);
    near(r.buyUsd, 0);
    assert.throws(() => run(holdings, { ...p, flowUsd: -26 }, c), /Infeasible/);
  });
  test(
    mode +
      " settlement ladder blocks unfunded reinvestment and early withdrawal",
    () => {
      const holdings = [
        holding("A", 100, { sellDays: 2 }),
        holding("B", 0, { buyDays: 2 }),
        holding("C", 0, { buyDays: 1 }),
      ];
      for (const liquidateAll of [true, false]) {
        const r = run(holdings, { liquidateAll }, { mode });
        near(leg(r, "B").boughtUsd, 100);
        near(r.settlements.at(-1).balanceUsd, 0);
      }
      const p = { flowUsd: -50, exactRaise: true };
      assert.throws(() => run(holdings, p, { mode }), /Infeasible/);
      near(run(holdings, { ...p, withdrawalDays: 2 }, { mode }).sellUsd, 50);
    },
  );
}
test("MIP jointly solves lot sizes, minimums and share precision", () => {
  const cfg = { mode: "MIP" };
  const partial = { exactRaise: true, flowUsd: -30 };
  const a = holding("A", 50, { incrementUsd: 20 });
  const b = holding("B", 50, { minTradeUsd: 10, nav: 4, shareDecimals: 1 });
  const r = run([a, b], partial, cfg);
  near(leg(r, "A").soldUsd, 20);
  near(leg(r, "B").soldShares, 2.5);
  assert.throws(
    () => run([a, b], { ...partial, flowUsd: -30.1 }, cfg),
    /Infeasible/,
  );
  const cap = run([holding("A", 50, { minPositionUsd: 40 }), b], partial, cfg);
  near(leg(cap, "A").soldUsd, 10);
  const noSmall = run([a, { ...b, minTradeUsd: 15 }], partial, cfg);
  near(leg(noSmall, "B").soldUsd, 30);
});
test("MIP prevents circular same-fund cash financing", () => {
  const holdings = [
    holding("A", 100, { buyDays: 2 }),
    holding("B", 100, { sellDays: 2 }),
  ];
  const r = run(holdings, {}, { mode: "MIP" });
  near(leg(r, "C").boughtUsd, 100);
  near(leg(r, "B").soldUsd, 0);
});
test("invalid settings fail safely", () => {
  for (const opts of [
    { locked: 1 },
    { buyDays: -1 },
    { sellDays: 1.1 },
    { shareDecimals: 9 },
    { incrementUsd: -2 },
    { buyBps: -1 },
    { minTradeUsd: 5 },
    { shareDecimals: 0 },
    { locked: true, saleUnit: "all" },
  ]) {
    assert.throws(() => run([holding("A", 100, opts)]));
  }
  assert.throws(() => run([holding("A", 100)], { saleFunds: ["missing"] }));
  assert.throws(() => run([holding("A", 100)], { exactRaise: true }));
});

test("too many lots are rejected before solver presolve can misclassify a feasible book", () => {
  assert.throws(
    () =>
      run(
        [holding("A", 1e8, { shareDecimals: 3 })],
        { exactRaise: true, flowUsd: -1e7 },
        { mode: "MIP" },
      ),
    /coarser/i,
  );
});
test("manual sale eligibility and positive deposit settle before later purchases", () => {
  const source = [holding("A", 50, { sellDays: 1 }), holding("B", 50)];
  const r = run(source, { saleFunds: ["B"], flowUsd: -10, exactRaise: true });
  near(leg(r, "B").soldUsd, 10);
  near(leg(r, "A").soldUsd, 0);
  const deposit = run([holding("C", 0, { buyDays: 2 })], { flowUsd: 100 });
  near(deposit.settlements[0].balanceUsd, 100);
  near(deposit.settlements[1].balanceUsd, 0);
});

test("large QP exact cash raise remains stable with sub-basis-point flows", () => {
  const panel = prepare(
    ["A", "B"].map((fund, i) => ({
      date,
      fund,
      yield: 1 + i,
      daily: 90,
      weekly: 99,
      wam: 20,
    })),
  );
  const rebalance = {
    ...defaults,
    holdings: [holding("A", 1e8)],
    flowUsd: -1000.01,
    exactRaise: true,
  };
  const r = solve(h, panel, {
    ...base,
    mode: "QP",
    amount: 99998999.99,
    rebalance,
  }).rebalance;
  near(r.sellUsd, 1000.01);
  near(r.buyUsd, 0);
});

test("institutional cash raises honor cent increments without rounding input", () => {
  for (const split of [0, 0.25, 0.5]) {
    const book = [
      holding("A", 1e8 * (1 - split), { incrementUsd: 0.01 }),
      holding("B", 1e8 * split, { shareDecimals: 2, nav: 1 }),
    ];
    for (const flowUsd of [-0.01, -1000.01, -1e7]) {
      const r = run(book, { exactRaise: true, flowUsd }, { mode: "MIP" });
      near(r.sellUsd, -flowUsd);
      near(r.buyUsd, 0);
    }
    assert.throws(() =>
      run(book, { exactRaise: true, flowUsd: -1000.015 }, { mode: "MIP" }),
    );
  }
});
