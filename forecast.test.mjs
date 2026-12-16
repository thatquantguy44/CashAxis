import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import {
  forecast,
  forecastDefaults,
  demo,
  prepare,
  solve,
  initial,
} from "./engine.mjs";
const h = await highs(),
  data = prepare(demo()),
  base = solve(h, data, { ...initial, date: data.dates.at(-1) });
const r = {
  ...base,
  config: { ...base.config, date: "2026-01-02", amount: 100 },
};
const event = (date, amount, type = "Redemption", repeat = "Once") => ({
  date,
  amount,
  type,
  repeat,
});
const f = {
  ...forecastDefaults,
  enabled: true,
  days: 4,
  cash: 20,
  lag: 1,
  events: [event("2026-01-05", 100)],
};
test("off bypasses solver and invalid drafts", () => {
  assert.deepEqual(forecast(null, null, { enabled: false, days: -1 }), {
    status: "Off",
  });
});
test("Friday sale funds Monday with no premature credit", () => {
  const a = forecast(h, r, f);
  assert.equal(a.status, "Optimal");
  assert.deepEqual(
    a.days.map((d) => [d.cash, d.pending, d.invested]),
    [
      [20, 80, 20],
      [20, 80, 20],
      [20, 80, 20],
      [0, 0, 20],
    ],
  );
  assert.equal(a.days[3].gap, 80);
  for (const change of [
    { missed: true },
    { holidays: "2026-01-05" },
    { reserve: 21 },
    { lag: 2 },
  ]) {
    const b = forecast(h, r, { ...f, ...change });
    assert.equal(b.status, "Infeasible");
    assert.ok(b.days.every((d) => d.cash === undefined));
  }
});
test("stress and recurring reserve, cash swept on dealing day", () => {
  const a = forecast(h, r, {
    ...f,
    lag: 0,
    haircut: 50,
    buffer: 10,
    events: [
      event("2026-01-02", 20, "Subscription", "Daily"),
      event("2026-01-05", 50),
      event("2026-01-02", 5, "Reserve", "Daily"),
    ],
  });
  assert.equal(a.days[0].buy, 25);
  assert.ok(Math.abs(a.days[3].sell - 25) < 1e-6);
  assert.equal(a.days[3].cash, 5);
});
test("weekly and anchored monthly recurrences", () => {
  const a = forecast(h, r, {
    ...f,
    days: 90,
    events: [
      event("2026-01-31", 2, "Subscription", "Monthly"),
      event("2026-01-02", 5, "Reserve", "Weekly"),
    ],
  });
  assert.deepEqual(
    a.days.filter((d) => d.inflow).map((d) => d.date),
    ["2026-01-31", "2026-02-28", "2026-03-31"],
  );
  assert.equal(a.days.filter((d) => d.floor).length, 13);
});
test("bad inputs and rebalance fail closed", () => {
  for (const x of [
    { days: 0 },
    { lag: 1.5 },
    { buffer: -1 },
    { haircut: 101 },
    { cash: NaN },
    { holidays: "2026-02-30" },
    { events: [event("2026-01-06", 1)] },
    { events: [event("2026-01-02", -1)] },
  ])
    assert.throws(() => forecast(h, r, { ...f, ...x }));
  assert.throws(() => forecast(h, { ...r, rebalance: {} }, f));
});
test("all snapshot modes preserve source and missed cutoff permits next dealing date", () => {
  for (const mode of ["LP", "MIP", "QP"]) {
    const source = solve(h, data, { ...base.config, mode }),
      before = JSON.stringify(source);
    const a = forecast(h, source, { ...f, days: 10, missed: true, events: [] });
    assert.ok(Math.abs(a.days[0].buy) < 1e-6);
    assert.equal(a.days.find((d) => d.trade).buy, 20);
    assert.equal(JSON.stringify(source), before);
  }
});
