import test from "node:test";
import assert from "node:assert/strict";
import highs from "highs";
import { solve, factor, initial, prepare } from "./engine.mjs";
import { resolveGroup } from "./groups.mjs";
import { mandates } from "./mandates.mjs";

const h = await highs();
const date = "2026-01-01";
const data = prepare(
  ["A", "B", "C", "D"].map((fund, i) => ({
    date,
    fund,
    yield: i + 1,
    daily: 55,
    weekly: 75,
    wam: 20,
  })),
);
const groups = [
  { name: "Child", kind: "issuer", funds: ["C", "D"] },
  { name: "Parent", kind: "family", funds: ["B", "C"], children: ["Child"] },
];
const rule = {
  name: "Cap",
  group: "Parent",
  key: "__weight",
  op: "<=",
  limit: 60,
};
const run = (extra) =>
  solve(h, data, {
    ...initial,
    date,
    cap: 100,
    groups,
    factors: [{ ...factor("yield"), z: false }],
    ...extra,
  });
const near = (v, e) => assert.ok(Math.abs(v - e) < 1e-6, v + " vs " + e);
test("nesting is union while rule selectors intersect", () => {
  assert.deepEqual(resolveGroup(groups, "Parent"), ["B", "C", "D"]);
  const r = run({
    rules: [
      {
        ...rule,
        funds: ["A", "B", "C"],
        when: { key: "yield", op: ">=", limit: 3 },
        op: ">=",
        limit: 40,
      },
    ],
  });
  near(r.rows.find((x) => x.fund === "C").weight, 0.4);
  near(r.mandates.groups[1].exposure, 100);
});
test("reject malformed membership, dangling references and cycles", () => {
  for (const invalid of [
    [...groups, groups[0]],
    [{ ...groups[0], children: ["missing"] }],
    [{ ...groups[0], children: ["Parent"] }, groups[1]],
    [{ ...groups[0], funds: ["A", "A"] }],
    [{ ...groups[0], kind: "wrong" }],
    [{ ...groups[0], funds: ["absent"] }],
  ])
    assert.throws(() => run({ groups: invalid }), /group/i);
  assert.throws(
    () => run({ rules: [{ ...rule, group: "unknown" }] }),
    /group/i,
  );
  assert.throws(
    () => run({ groups: [{ name: "Parent", funds: [] }], rules: [rule] }),
    /No funds match/,
  );
});
for (const mode of ["LP", "MIP", "QP"])
  test(mode + " eligibility, nested exposure and hard floor", () => {
    const r = run({
      mode,
      approved: ["A", "B", "D"],
      restricted: ["D"],
      penalty: 0.01,
      rules: [rule, { ...rule, op: ">=", limit: 55, name: "floor" }],
    });
    near(r.mandates.details[0].actual, 60);
    near(r.rows.find((x) => x.fund === "A").weight, 0.4);
    assert.deepEqual(r.mandates.eligibility.excluded, ["C", "D"]);
  });
test("lists fail closed, independently verify zero weights", () => {
  assert.throws(() => run({ approved: [] }), /Infeasible/);
  assert.throws(
    () => run({ approved: ["B"], restricted: ["B"] }),
    /Infeasible/,
  );
  assert.throws(() => run({ approved: ["missing"] }), /approved/i);
  assert.throws(() => run({ restricted: ["D", "D"] }), /restricted/i);
  assert.throws(
    () =>
      mandates(
        [
          { fund: "A", weight: 0.5 },
          { fund: "B", weight: 0.5 },
        ],
        { restricted: ["A"] },
      ).evaluate(),
    /eligibility/i,
  );
});
