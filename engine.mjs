import { mandates } from "./mandates.mjs";
import { turnover } from "./turnover.mjs";
export const names = {
  yield: "7-day net yield %",
  daily: "Daily liquidity %",
  weekly: "Weekly liquidity %",
  expense: "Expense ratio %",
  wam: "WAM days",
  wal: "WAL days",
  aum: "AUM $bn",
  flow: "Net flow %",
};
export const label = (k) => (Object.hasOwn(names, k) ? names[k] : k);
export const ops = [
  "Snapshot",
  "Mean",
  "Change",
  "Volatility",
  "Minimum",
  "Maximum",
  "EWMA",
  "Rolling Z",
  "Percentile",
  "Persistence",
  "Deterioration",
  "Stability",
];
export const factor = (key, weight = 1) => ({
  key,
  weight,
  dir: ["expense", "wam", "wal"].includes(key) ? -1 : 1,
  z: true,
  op: "Snapshot",
  window: 20,
});
export const initial = {
  mode: "LP",
  amount: 100000000,
  cap: 30,
  daily: 40,
  weekly: 55,
  wam: 45,
  count: 4,
  floor: 10,
  penalty: 2,
  factors: [factor("yield", 55), factor("daily", 30), factor("expense", 15)],
};
export function demo() {
  const rows = [];
  const funds = [
    "Alder Treasury",
    "Beacon Government",
    "Cobalt Prime",
    "Delta Federal",
    "Elm Treasury",
    "Falcon Prime",
    "Grove Government",
    "Harbor Treasury",
    "Indigo Prime",
    "Juniper Federal",
    "Kestrel Government",
    "Linden Prime",
  ];
  for (let i = 0; i < 182; i++) {
    const d = new Date(Date.UTC(2026, 5, 17 + i));
    if ([0, 6].includes(d.getUTCDay())) continue;
    funds.forEach((fund, j) => {
      const a = Math.sin(i / 8 + j * 1.5),
        b = Math.cos(i / 13 + j),
        risk = [1, 3, 9, 5, 2, 8, 4, 0, 10, 6, 3, 7][j];
      const daily = 65 - 3.9 * risk + 5 * a + 3 * b;
      rows.push({
        date: d.toISOString().slice(0, 10),
        fund,
        yield: +(
          4.12 +
          0.044 * risk -
          0.0016 * i +
          0.046 * a +
          0.04 * b +
          0.023 * Math.sin(i * 2 + j)
        ).toFixed(3),
        daily: +daily.toFixed(2),
        weekly: +Math.min(99, daily + 21 + 3 * b).toFixed(2),
        expense: [
          0.08, 0.11, 0.16, 0.09, 0.12, 0.1, 0.15, 0.07, 0.18, 0.13, 0.1, 0.14,
        ][j],
        wam: Math.round(18 + 3 * risk + 4 * b),
        wal: Math.round(41 + 5 * risk + 4 * a),
        aum: 21 + j * 5 + Math.round(3 * b),
        flow: +(2 * a + b).toFixed(2),
      });
    });
  }
  return rows;
}
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function prepare(rows) {
  check(rows.length, "No observations.");
  const keys = Object.keys(rows[0]).filter(
    (k) => !["date", "fund", "available_at", "revision"].includes(k),
  );
  check(
    ["yield", "daily", "weekly", "wam"].every((k) => keys.includes(k)),
    "Required columns are date, fund, yield, daily, weekly and wam.",
  );
  check(
    keys.every((k) => /^[a-zA-Z][a-zA-Z0-9_]*$/.test(k)),
    "Use letters, digits and underscores for metric headers.",
  );
  const versions = [],
    seen = new Set();
  for (const row of rows) {
    const { date, fund } = row;
    check(
      typeof fund === "string" &&
        fund.trim() === fund &&
        fund.length &&
        /^\d{4}-\d\d-\d\d$/.test(date) &&
        Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().startsWith(date),
      "Invalid fund or ISO date.",
    );
    const available_at = row.available_at ?? date,
      revision = Number(row.revision ?? 0);
    check(
      /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d(?:\.\d{3})?Z)?$/.test(available_at) &&
        Number.isFinite(Date.parse(available_at)) &&
        new Date(available_at)
          .toISOString()
          .startsWith(available_at.slice(0, 10)) &&
        available_at >= date,
      "Invalid availability • " + fund,
    );
    check(
      /^\d+$/.test(row.revision ?? 0) && Number.isSafeInteger(revision),
      "Invalid revision",
    );
    const id = JSON.stringify([fund, date, revision]);
    check(!seen.has(id), "Duplicate fund revision • " + fund);
    seen.add(id);
    const v = {};
    for (const k of keys) {
      check(
        String(row[k] ?? "").trim() !== "" && Number.isFinite(+row[k]),
        "Missing or invalid " + k + " • " + fund + " • " + date,
      );
      v[k] = +row[k];
    }
    check(
      v.daily >= 0 &&
        v.daily <= v.weekly &&
        v.weekly <= 100 &&
        v.wam >= 0 &&
        (v.expense ?? 0) >= 0,
      "Invalid liquidity, maturity or expense • " + fund,
    );
    versions.push({ date, fund, available_at, revision, v });
  }
  const dates = [...new Set(versions.map((r) => r.date))].sort();
  const raw = {
    dates,
    keys,
    versions,
    versioned: rows.some((r) => r.available_at != null || r.revision != null),
  };
  return { ...raw, at: asOf(raw, dates.at(-1)).at };
}
// Replay by UTC close. Only released versions leave this boundary.
export function asOf(data, cutoff) {
  if (data.cutoff === cutoff) return data;
  check(
    /^\d{4}-\d\d-\d\d$/.test(cutoff) &&
      Number.isFinite(Date.parse(cutoff)) &&
      new Date(cutoff).toISOString().startsWith(cutoff) &&
      (!data.cutoff || cutoff < data.cutoff),
    "Invalid cutoff",
  );
  const versions = data.versions.filter(
    (r) => r.available_at.slice(0, 10) <= cutoff,
  );
  const dates = [...new Set(versions.map((r) => r.date))].sort();
  const latest = new Map(dates.map((d) => [d, new Map()]));
  for (const r of versions) {
    const day = latest.get(r.date);
    if (!day.has(r.fund) || day.get(r.fund).revision < r.revision)
      day.set(r.fund, r);
  }
  const at = new Map(),
    observations = [];
  for (const [d, day] of latest) {
    const m = new Map();
    for (const { date, fund, revision, available_at, v } of day.values()) {
      m.set(fund, v);
      observations.push({ date, fund, revision, available_at, ...v });
    }
    at.set(d, m);
  }
  return {
    at,
    dates,
    versioned: data.versioned,
    keys: data.keys,
    versions,
    observations,
    cutoff,
  };
}
const sum = (a) => a.reduce((x, y) => x + y, 0),
  mean = (a) => sum(a) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};
export function feature(a, op, { halfLife = 5, ages } = {}) {
  const last = a.at(-1);
  if (op === "EWMA") {
    check(
      Number.isFinite(halfLife) && halfLife > 0,
      "Positive half-life required",
    );
    const weights = a.map(
      (_, i) => 2 ** -((ages?.[i] ?? a.length - 1 - i) / halfLife),
    );
    return sum(a.map((v, i) => v * weights[i])) / sum(weights);
  }
  if (op === "Rolling Z") return sd(a) <= 1e-12 ? 0 : (last - mean(a)) / sd(a);
  if (op === "Percentile")
    return 100 * mean(a.map((x) => (x < last ? 1 : x === last ? 0.5 : 0)));
  if (op === "Persistence")
    return 100 * mean(a.slice(1).map((v, i) => Number(v >= a[i])));
  if (op === "Deterioration") return Math.max(0, a[0] - last);
  if (op === "Stability") return -sd(a);

  return op === "Change"
    ? a.at(-1) - a[0]
    : op === "Mean"
      ? mean(a)
      : op === "Volatility"
        ? sd(a)
        : op === "Minimum"
          ? Math.min(...a)
          : op === "Maximum"
            ? Math.max(...a)
            : a.at(-1);
}
export function score(data, c) {
  const { date, factors } = c;
  data = asOf(data, date);
  check(data.at.has(date), "Select an observation date.");
  check(
    factors.length &&
      factors.every(
        (f) =>
          data.keys.includes(f.key) &&
          [1, -1].includes(f.dir) &&
          Number.isFinite(f.weight) &&
          f.weight > 0 &&
          ops.includes(f.op),
      ),
    "Select one or more valid factors with positive weights.",
  );
  const total = sum(factors.map((f) => f.weight));
  const calendar = data.dates.filter((d) => d <= date);
  const rows = [...data.at.get(date)].map(([fund, stats]) => ({
    fund,
    stats,
    parts: [],
    score: 0,
  }));
  for (const f of factors) {
    const n = f.op === "Snapshot" ? 1 : f.window;
    check(
      (n === 1 && f.op === "Snapshot") ||
        (Number.isInteger(n) && n >= 2 && n <= calendar.length),
      "Need a complete window of 2 to " +
        calendar.length +
        " observations for " +
        f.key +
        ".",
    );
    check(!f.benchmark || data.keys.includes(f.benchmark), "Unknown benchmark");
    const required = n === 1 ? 1 : (f.minObs ?? n);
    check(
      Number.isInteger(required) && required >= Math.min(2, n) && required <= n,
      "Invalid minimum observations",
    );
    const counts = [];
    const raw = rows.map((r) => {
      const values = [],
        ages = [],
        missing = [];
      calendar.slice(-n).forEach((d, i) => {
        const x = data.at.get(d).get(r.fund);
        if (x) {
          values.push(x[f.key] - (f.benchmark ? x[f.benchmark] : 0));
          ages.push(n - i - 1);
        } else missing.push(d);
      });
      check(
        values.length >= required,
        "Incomplete window • " +
          r.fund +
          " • " +
          missing[0] +
          " • " +
          values.length +
          "/" +
          n,
      );
      counts.push(values.length);
      return feature(values, f.op, { halfLife: f.halfLife, ages });
    });
    const m = mean(raw),
      s = sd(raw);
    rows.forEach((r, i) => {
      const value = f.z ? (s <= 1e-12 ? 0 : (raw[i] - m) / s) : raw[i];
      const contribution = (value * f.dir * f.weight) / total;
      check(Number.isFinite(contribution), "Invalid scaling.");
      r.parts.push({
        observations: counts[i],
        raw: raw[i],
        value,
        contribution,
      });
      r.score += contribution;
    });
  }
  return rows;
}
export function solve(h, data, c) {
  const rows = score(data, c),
    mip = c.mode === "MIP",
    qp = c.mode === "QP";
  check(["LP", "MIP", "QP"].includes(c.mode), "Unknown solver mode.");
  for (const k of [
    "amount",
    "cap",
    "daily",
    "weekly",
    "wam",
    ...(mip ? ["count", "floor"] : qp ? ["penalty"] : []),
  ])
    check(Number.isFinite(c[k]) && c[k] >= 0, "Invalid " + k);
  check(
    c.amount > 0 && c.cap <= 100 && c.daily <= 100 && c.weekly <= 100,
    "Check capital and percentage limits.",
  );
  check(!qp || c.penalty > 0, "Use a positive QP penalty.");
  check(
    !mip ||
      (Number.isInteger(c.count) &&
        c.count > 0 &&
        c.floor > 0 &&
        c.floor <= c.cap),
    "Check holding count and minimum position.",
  );
  check(
    Math.min(rows.length, mip ? c.count : Infinity) * c.cap >= 100 - 1e-9,
    "Infeasible • increase the fund cap or number of holdings.",
  );
  const mandateModel = mandates(rows, c);
  const tradeModel = turnover(rows, c);
  const extensions = [mandateModel, tradeModel];
  const linear = (fn) =>
    rows
      .map((r, i) => {
        const x = fn(r);
        return (x < 0 ? "- " : "+ ") + Math.abs(x) + " x" + i;
      })
      .join(" ");
  const binary = rows.map((r, i) => "y" + i);
  const limits = [
    ["daily", ">="],
    ["weekly", ">="],
    ["wam", "<="],
  ];
  const lines = [
    "Minimize",
    " obj: " +
      linear((r) => -r.score) +
      extensions.flatMap((m) => m.cost).join(" ") +
      (qp
        ? " + [ " +
          rows.map((_, i) => 2 * c.penalty + " x" + i + " ^ 2").join(" + ") +
          " ] / 2"
        : ""),
    "Subject To",
    " budget: " + linear(() => 1) + " = 1",
    ...limits.map(
      ([k, op]) =>
        " " + k + ": " + linear((r) => r.stats[k]) + " " + op + " " + c[k],
    ),
  ];
  lines.push(...extensions.flatMap((m) => m.constraints));
  if (mip) {
    lines.push(" count: " + binary.join(" + ") + " <= " + c.count);
    binary.forEach((y, i) =>
      lines.push(
        " x" + i + " - " + c.cap / 100 + " " + y + " <= 0",
        " x" + i + " - " + c.floor / 100 + " " + y + " >= 0",
      ),
    );
  }
  lines.push(
    "Bounds",
    ...extensions.flatMap((m) => m.bounds),
    ...rows.map((_, i) => " 0 <= x" + i + " <= " + c.cap / 100),
  );
  if (mip) {
    lines.push("Binary", ...binary, ...(tradeModel.binary ?? []));
    if (tradeModel.general?.length)
      lines.push("General", ...tradeModel.general);
  }
  const lp = [...lines, "End"].join("\n");
  return h.withModel({ format: "lp", data: lp }, (model) => {
    model.options.set("time_limit", 8);
    model.options.set("mip_rel_gap", 0);
    // Tightening the default integer tolerance can produce false infeasibility
    // when one cent represents 1e-10 of capital. Verify actual trade lots after solving.
    if (mip && c.rebalance && !tradeModel.general?.length)
      model.options.set("mip_feasibility_tolerance", 1e-9);
    model.run();
    const status = model.getModelStatus();
    check(
      status === 7,
      status === 8
        ? "Infeasible • check liquidity, WAM and holding limits." +
            (c.rules?.some((rule) => !rule.soft)
              ? " Check hard mandates: " +
                c.rules
                  .filter((rule) => !rule.soft)
                  .map((rule) => rule.name)
                  .join(", ") +
                "."
              : "") +
            (c.rebalance
              ? " Check directed sales, locked holdings, turnover and permitted repurchases. Verify ticket sizes and settlement funding."
              : "")
        : "No optimal solution • HiGHS status " + status,
    );
    const solution = model.getSolution(),
      vals = solution.colValue;
    const prices = {};
    if (!mip && !qp) {
      solution.rowDual.forEach((dual, i) => {
        const name = model.getRowName(i);
        if (name) prices[name] = -dual / (name === "turnover" ? 100 : 1);
      });
      prices.cap = 0;
      solution.colDual.forEach((dual, i) => {
        if (
          /^x\d+$/.test(model.getColName(i)) &&
          Math.abs(vals[i] - c.cap / 100) < 1e-7
        )
          prices.cap += Math.max(0, -dual) / 100;
      });
    }
    const x = new Map(Array.from(vals, (v, i) => [model.getColName(i), v]));
    const eps = 1e-6;
    rows.forEach((r, i) => {
      const w = x.get("x" + i);
      check(
        w >= -eps &&
          w <= c.cap / 100 + eps &&
          (!mip || w <= eps || w >= c.floor / 100 - eps),
        "Allocation check failed.",
      );
      r.weight = w < (c.rebalance ? 0 : 1e-9) ? 0 : w;
      r.dollars = r.weight * c.amount;
    });
    const dot = (fn) => sum(rows.map((r) => r.weight * fn(r)));
    const count = rows.filter((r) => r.weight > eps).length;
    check(
      Math.abs(dot(() => 1) - 1) < eps && (!mip || count <= c.count),
      "Budget or count check failed.",
    );
    const metrics = Object.fromEntries(
      data.keys.map((k) => [
        k,
        {
          target: dot((r) => r.stats[k]),
          equal: mean(rows.map((r) => r.stats[k])),
        },
      ]),
    );
    const checks = limits.map(([key, op]) => ({
      key,
      op,
      limit: c[key],
      actual: metrics[key].target,
      slack: (metrics[key].target - c[key]) * (op === ">=" ? 1 : -1),
    }));
    checks.push({
      key: "Fund cap %",
      op: "<=",
      actual: Math.max(...rows.map((r) => r.weight)) * 100,
      limit: c.cap,
      slack: c.cap - Math.max(...rows.map((r) => r.weight)) * 100,
    });
    if (mip)
      checks.push({
        key: "Holdings",
        op: "<=",
        actual: count,
        limit: c.count,
        slack: c.count - count,
      });
    check(
      checks.every((t) => t.slack >= -eps),
      "Limit check failed.",
    );
    const mandateResult = mandateModel.evaluate();
    const rebalance = tradeModel.evaluate();
    const composite = dot((r) => r.score),
      hhi = dot((r) => r.weight),
      objective =
        composite -
        (qp ? c.penalty * hhi : 0) -
        mandateResult.penalty -
        (rebalance?.penalty ?? 0);
    check(
      Math.abs(objective + model.getObjectiveValue()) <
        eps * (1 + Math.abs(objective)),
      "Objective check failed.",
    );
    return {
      schema: "cashaxis/1",
      status: "Optimal",
      solver: "HiGHS",
      prices: mip || qp ? null : prices,
      config: c,
      mandates: mandateResult,
      rebalance,
      count,
      metrics,
      checks,
      composite,
      hhi,
      objective,
      rows: rows.sort((a, b) => b.weight - a.weight || b.score - a.score),
      lp,
    };
  });
}

// Session-only overlay. Neither snapshot configuration nor scenario IDs include it.
export const forecastDefaults = {
  enabled: false,
  days: 30,
  cash: 0,
  reserve: 0,
  lag: 1,
  missed: false,
  holidays: "",
  haircut: 0,
  buffer: 0,
  events: [],
};
export function forecast(h, r, f = forecastDefaults) {
  if (f.enabled === false) return { status: "Off" };
  check(
    f.enabled === true && r?.status === "Optimal",
    "Solve a valid allocation first.",
  );
  check(
    !r.rebalance && !r.config.rebalance,
    "Disable Trading first. Forecast assumes a settled basket.",
  );
  const iso = (d) =>
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d);
  const start = r.config.date,
    principal = r.config.amount;
  check(iso(start) && start < "9999-01-01", "Invalid start date.");
  const amount = (x) => Number.isFinite(x) && x >= 0 && x <= 1e12;
  check(
    amount(principal) && principal > 0 && amount(f.cash) && amount(f.reserve),
    "Use USD balances from 0 to 1 trillion.",
  );
  check(
    Number.isInteger(f.days) &&
      f.days >= 1 &&
      f.days <= 366 &&
      Number.isInteger(f.lag) &&
      f.lag >= 0 &&
      f.lag <= 30,
    "Use 1–366 calendar days and 0–30 business days to settle.",
  );
  check(
    typeof f.missed === "boolean" &&
      typeof f.holidays === "string" &&
      [f.haircut, f.buffer].every((x) => amount(x) && x <= 100),
    "Check cutoff, closures and stress percentages (0–100).",
  );
  const closed = new Set(f.holidays.split(/[,\s]+/).filter(Boolean));
  check([...closed].every(iso), "Enter closures as YYYY-MM-DD.");
  const days = Array.from({ length: f.days }, (_, i) => {
    const d = new Date(Date.parse(start) + 86400000 * i),
      date = d.toISOString().slice(0, 10);
    const open = ![0, 6].includes(d.getUTCDay()) && !closed.has(date);
    return {
      date,
      open,
      trade: open && (i !== 0 || !f.missed),
      inflow: 0,
      outflow: 0,
      floor: f.reserve,
    };
  });
  check(
    Array.isArray(f.events) && f.events.length <= 200,
    "Limit schedules to 200 rows.",
  );
  for (const { date, type, amount: value, repeat } of f.events) {
    check(
      iso(date) &&
        date >= start &&
        date <= days.at(-1).date &&
        amount(value) &&
        value > 0 &&
        ["Subscription", "Redemption", "Reserve"].includes(type) &&
        ["Once", "Daily", "Weekly", "Monthly"].includes(repeat),
      "Check event type, recurrence, positive USD and start within the horizon.",
    );
    const first = (Date.parse(date) - Date.parse(start)) / 86400000;
    for (let i = first; i < days.length; i++) {
      const d = days[i];
      if (repeat === "Once" && i > first) break;
      if (repeat === "Weekly" && (i - first) % 7) continue;
      if (repeat === "Monthly") {
        const dt = new Date(d.date),
          last = new Date(dt);
        last.setUTCMonth(dt.getUTCMonth() + 1, 0);
        if (dt.getUTCDate() !== Math.min(+date.slice(-2), last.getUTCDate()))
          continue;
      }
      if (type === "Reserve") d.floor = Math.max(d.floor, value);
      else if (type === "Subscription")
        d.inflow += value * (1 - f.haircut / 100);
      else d.outflow += value * (1 + f.buffer / 100);
    }
  }
  let noTrade = f.cash,
    total = principal + f.cash;
  const settlements = days.map(() => []),
    business = days.flatMap((d, i) => (d.open ? [i] : []));
  for (const [i, d] of days.entries()) {
    total += d.inflow + d.outflow;
    check(total <= 1e13, "Reduce gross USD flows for numerical stability.");
    noTrade += d.inflow - d.outflow;
    d.noTrade = noTrade;
    d.gap = Math.max(0, d.floor - noTrade);
    const j = d.trade ? business[business.indexOf(i) + f.lag] : undefined;
    d.settles = days[j]?.date ?? null;
    if (j !== undefined) settlements[j].push(i);
  }
  // No late sales. A common lag preserves the sleeve's proportions in transit.
  const rows = [],
    objective = [];
  days.forEach((d, i) => {
    objective.push("x" + i, "- 0.001 b" + i, "- 0.001 s" + i);
    rows.push(
      "x" +
        i +
        " - b" +
        i +
        " + s" +
        i +
        (i ? " - x" + (i - 1) : "") +
        " = " +
        (i ? 0 : principal),
      "k" +
        i +
        " + b" +
        i +
        settlements[i].map((j) => " - s" + j).join("") +
        (i ? " - k" + (i - 1) : "") +
        " = " +
        ((i ? 0 : f.cash) + d.inflow - d.outflow),
      "k" + i + " >= " + d.floor,
    );
    if (!d.trade) rows.push("b" + i + " = 0");
    if (!d.settles) rows.push("s" + i + " = 0");
  });
  const lp =
    "Maximize\n " +
    objective.join(" + ").replaceAll("+ -", "-") +
    "\nSubject To\n " +
    rows.join("\n ") +
    "\nEnd";
  return h.withModel({ format: "lp", data: lp }, (m) => {
    m.options.set("time_limit", 8);
    m.run();
    const status = m.getModelStatus();
    if (status === 8) return { status: "Infeasible", days };
    check(status === 7, "Forecast stopped with HiGHS status " + status);
    const values = {};
    m.getSolution().colValue.forEach((v, i) => (values[m.getColName(i)] = v));
    let cash = f.cash,
      invested = principal,
      pending = 0,
      score = 0;
    const due = new Map(),
      near = (a, b) => Math.abs(a - b) <= 0.01;
    for (const [i, d] of days.entries()) {
      const buy = values["b" + i],
        sell = values["s" + i];
      check(
        buy >= -1e-6 &&
          sell >= -1e-6 &&
          Math.min(buy, sell) <= 1e-6 &&
          (d.trade || buy <= 1e-6) &&
          (d.settles || sell <= 1e-6) &&
          sell <= invested + 1e-6,
        "Invalid forecast trade.",
      );
      if (d.settles) due.set(d.settles, (due.get(d.settles) || 0) + sell);
      const receipt = due.get(d.date) || 0;
      invested += buy - sell;
      pending += sell - receipt;
      cash += d.inflow - d.outflow + receipt - buy;
      check(
        near(cash, values["k" + i]) &&
          near(invested, values["x" + i]) &&
          cash >= d.floor - 1e-6 &&
          invested >= -1e-6 &&
          pending >= -1e-6 &&
          near(cash + pending + invested, principal + d.noTrade),
        "Forecast balance check failed on " + d.date,
      );
      Object.assign(d, { buy, sell, receipt, cash, pending, invested });
      score += invested - 0.001 * (buy + sell);
    }
    check(
      near(pending, 0) &&
        Math.abs(score - m.getObjectiveValue()) <=
          0.01 + 1e-12 * Math.abs(score),
      "Forecast objective or terminal check failed.",
    );
    return { status: "Optimal", days, score };
  });
}
