import { eligibility, groupIndex } from "./groups.mjs";
// Compute the exact continuous bound with only the budget and common cap.
// Other mandates, integrality and turnover can narrow this interval.
function extreme(coefficients, cap, direction) {
  const sorted = [...coefficients].sort((a, b) => direction * (b - a));
  let remaining = 1;
  let value = 0;
  for (const coefficient of sorted) {
    const amount = Math.min(remaining, cap);
    value += amount * coefficient;
    remaining -= amount;
    if (remaining <= 0) break;
  }
  return value;
}

const validBound = (r) =>
  [">=", "<="].includes(r?.op) && Number.isFinite(r.limit);
const sign = (n) => (n < 0 ? " - " : " + ") + Math.abs(n);
const tolerance = 1e-6;

export function mandates(rows, c) {
  const { rules = [], cap = 100 } = c;
  if (!Array.isArray(rules)) throw Error("Expected an array of mandate rules.");
  const constraints = [],
    bounds = [],
    cost = [];
  const ids = new Set(rows.map((r) => r.fund));
  const groups = groupIndex(c.groups, ids);
  const policy = eligibility(ids, c.approved, c.restricted);
  const excluded = new Set(policy.excluded);
  const ineligible = [];
  rows.forEach((row, index) => {
    if (excluded.has(row.fund)) {
      constraints.push(" eligibility" + index + ": x" + index + " = 0");
      ineligible.push(row);
    }
  });
  if (excluded.size && cap * policy.allowed.length < 100 - 1e-9)
    throw Error(
      "Infeasible • approved and restricted lists leave too little capacity under the fund cap.",
    );
  const names = new Set();
  const evaluators = rules.map((rule, i) => {
    const name = typeof rule?.name === "string" ? rule.name.trim() : "";
    function requireValid(ok, reason) {
      if (!ok) throw Error((name || "Mandate " + (i + 1)) + " • " + reason);
    }
    requireValid(name && !names.has(name), "Give each rule a unique name.");
    names.add(name);
    const { key, op, limit, soft = false, penalty, when, funds = [] } = rule;
    requireValid(validBound(rule), "Choose >= or <= and a numeric limit.");
    requireValid(
      typeof soft === "boolean" &&
        (!soft || (Number.isFinite(penalty) && penalty > 0)),
      "Soft rules need a positive penalty.",
    );
    requireValid(
      Array.isArray(funds) &&
        new Set(funds).size === funds.length &&
        funds.every((f) => ids.has(f)),
      "Use unique fund IDs present on this date.",
    );
    if (when != null)
      requireValid(
        validBound(when),
        "Invalid condition operator or threshold.",
      );
    function metric(row, k) {
      requireValid(
        typeof k === "string" &&
          Object.hasOwn(row.stats, k) &&
          Number.isFinite(row.stats[k]),
        "Unknown or invalid metric " + k + ".",
      );
      return row.stats[k];
    }
    const selected = new Set(funds);
    const scope = rule.group === undefined ? null : groups.get(rule.group);
    requireValid(scope !== undefined, "Unknown group " + rule.group);
    let matches = 0;
    const coefficients = rows.map((row) => {
      const value = key === "__weight" ? 100 : metric(row, key);
      const observed = when == null ? null : metric(row, when.key);
      if (scope && !scope.has(row.fund)) return 0;
      if (selected.size && !selected.has(row.fund)) return 0;
      if (
        when != null &&
        (when.op === ">=" ? observed < when.limit : observed > when.limit)
      )
        return 0;
      matches++;
      return value;
    });
    requireValid(matches, "No funds match the selection on this date.");
    const direction = op === ">=" ? 1 : -1;
    if (!soft) {
      const best = extreme(
        coefficients.filter((_, i) => !excluded.has(rows[i].fund)),
        cap / 100,
        direction,
      );
      if (direction * (best - limit) < -tolerance)
        throw Error(
          "Infeasible • " +
            name +
            " requires " +
            op +
            " " +
            limit +
            " but the " +
            (direction === 1 ? "maximum" : "minimum") +
            (excluded.size
              ? " under eligibility and the fund cap is "
              : " under the fund cap is ") +
            Number(best.toPrecision(8)) +
            ".",
        );
    }
    let expression = coefficients
      .map((v, j) => (v === 0 ? "" : sign(v) + " x" + j))
      .join("");
    if (soft) {
      const variable = "mandateSlack" + i;
      // Keep auxiliary values near portfolio scale. For example, 50 percentage
      // points becomes 0.5, avoiding QP regularization bias on large slacks.
      const scale = coefficients.reduce(
        (max, v) => Math.max(max, Math.abs(v)),
        1,
      );
      requireValid(
        Number.isFinite(scale * penalty),
        "Reduce the soft penalty or change metric units.",
      );
      expression += sign(direction * scale) + " " + variable;
      bounds.push(" 0 <= " + variable);
      cost.push(" + " + penalty * scale + " " + variable);
    }
    // An identically zero hard row has already passed its feasibility test.
    if (expression)
      constraints.push(
        " mandate" + i + ":" + expression + " " + op + " " + limit,
      );
    return () => {
      const actual = coefficients.reduce(
        (sum, v, j) => sum + v * rows[j].weight,
        0,
      );
      const slack = direction * (actual - limit);
      const violation = Math.max(0, -slack);
      requireValid(
        Number.isFinite(slack) && (soft || violation <= tolerance),
        "Allocation failed the mandate check.",
      );
      return {
        name,
        actual,
        limit,
        op,
        slack,
        violation,
        penalty: soft ? penalty * violation : 0,
        soft,
      };
    };
  });
  return {
    constraints,
    bounds,
    cost,
    evaluate() {
      const details = evaluators.map((fn) => fn());
      const penalty = details.reduce((sum, d) => sum + d.penalty, 0);
      if (!Number.isFinite(penalty))
        throw Error("Invalid mandate penalty total.");
      if (
        ineligible.some(
          (row) => !Number.isFinite(row.weight) || Math.abs(row.weight) > 1e-8,
        )
      )
        throw Error("Allocation failed eligibility check.");
      const result = { penalty, details };
      if (c.approved !== undefined || c.restricted !== undefined || groups.size)
        result.eligibility = policy;
      if (groups.size) {
        const weights = new Map(rows.map((row) => [row.fund, row.weight]));
        result.groups = c.groups.map(({ name, kind = "custom" }) => {
          const funds = [...groups.get(name)];
          return {
            name,
            kind,
            funds,
            exposure: funds.reduce((v, id) => v + 100 * weights.get(id), 0),
          };
        });
      }
      return result;
    },
  };
}
