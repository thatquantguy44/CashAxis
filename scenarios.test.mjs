import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { initial, prepare, asOf } from "./engine.mjs";
import {
  capture,
  decode,
  runId,
  applySettings,
  duplicate,
  versionKey,
  replay,
} from "./scenarios.mjs";

const h = await highs(),
  date = "2026-01-02";
const rows = [1, 2].map((i) => ({
  fund: "F" + i,
  date,
  daily: 50,
  weekly: 70,
  wam: 20,
  yield: i,
  expense: 0.1,
}));
const data = prepare([
  ...rows,
  { ...rows[0], date: "2026-01-01" },
  { ...rows[0], date: "2026-01-01", revision: 1, available_at: date, yield: 4 },
  { ...rows[1], revision: 1, available_at: "2026-01-03", yield: 99 },
]);
const c = { ...initial, date, cap: 100 };
const meta = {
  account: "Core",
  mandate: "Liquid",
  name: "Day one",
  source: "Demo",
};
test("stable input IDs, immutable capture, and cutoff-safe historical replay", () => {
  const input = structuredClone(c);
  const a = capture(data, input, meta, []);
  input.factors[0].weight = 1;
  assert.equal(a.config.factors[0].weight, 55);
  assert.equal(a.observations.length, 4);
  assert.equal(
    runId(data, c),
    runId(asOf(data, date), Object.fromEntries(Object.entries(c).reverse())),
  );
  assert.equal(
    runId(data, c),
    runId(
      prepare(
        rows.concat({
          ...rows[0],
          date: "2026-01-01",
          revision: 1,
          available_at: date,
          yield: 4,
        }),
      ),
      c,
    ),
  );
  assert.notEqual(runId(data, c), runId(data, input));
  const imported = decode(JSON.stringify(a));
  assert.equal(replay(h, imported).metrics.yield.target, 2);
  assert.equal(
    asOf(prepare(imported.observations), "2026-01-01")
      .at.get("2026-01-01")
      .get("F1").yield,
    1,
  );
});
test("accounts and mandates have distinct revision sequences and exact duplication", () => {
  const a = capture(data, c, meta, []);
  const b = capture(data, c, meta, [a]);
  assert.equal(b.version, 2);
  assert.notEqual(versionKey(a), versionKey(b));
  assert.equal(
    capture(data, c, { ...meta, account: "Reserve" }, [a, b]).version,
    1,
  );
  assert.equal(
    capture(data, c, { ...meta, mandate: "Risk" }, [a, b]).version,
    1,
  );
  const copy = duplicate(a, [a, b]);
  assert.equal(copy.runId, a.runId);
  assert.notEqual(copy.name, a.name);
});
test("settings exclude cash, date, and existing holdings", () => {
  const base = capture(data, c, meta, []);
  const live = {
    ...c,
    cap: 60,
    amount: 500,
    date: "2026-01-03",
    rebalance: { holdings: [] },
  };
  const next = applySettings(base, live);
  assert.deepEqual(next, { ...live, cap: 100 });
});
test("reject corrupt, malformed, unsupported and unsafe imports before restoration", () => {
  const a = capture(data, c, meta, []);
  for (const mutate of [
    (v) => (v.runId = "other"),
    (v) => (v.config.cap = 50),
    (v) => v.observations.push({ ...rows[1], date: "2026-01-03" }),
    (v) => (v.config.factors[0].z = {}),
    (v) => (v.config.rules = [{}]),
    (v) => (v.account = {}),
    (v) => (v.schema = "cashaxis/99"),
    (v) => (v.config.rebalance = { holdings: 5 }),
    (v) => (v.config.future = true),
  ]) {
    const bad = structuredClone(a);
    mutate(bad);
    assert.throws(() => decode(JSON.stringify(bad)));
  }
  assert.throws(() => decode('{"__proto__":{}}'));
});
