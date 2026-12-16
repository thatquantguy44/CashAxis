// The LP uses fractions of final capital. The analyst's ledger uses USD and shares.
function check(ok, message) {
  if (!ok) throw Error(message);
}
const nonnegative = (v) => Number.isFinite(v) && v >= 0;
const sum = (a, key) => a.reduce((s, r) => s + r[key], 0);

function directedSale(position, nav, all) {
  const { fund, amount, saleUnit = "none", saleSize } = position;
  if (all || saleUnit === "all") return amount;
  if (saleUnit === "none") return 0;
  check(
    nonnegative(saleSize) && saleSize > 0,
    "Enter a positive sale size for " + fund,
  );
  let dollars;
  switch (saleUnit) {
    case "shares":
      dollars = saleSize * nav;
      break;
    case "percent":
      check(saleSize <= 100, "Sale percentage exceeds 100 for " + fund);
      dollars = amount * (saleSize / 100);
      break;
    case "usd":
      dollars = saleSize;
      break;
    default:
      throw Error("Invalid sale unit for " + fund);
  }
  check(
    dollars > 0 && dollars <= amount * (1 + 1e-12),
    "Sale exceeds current holdings or has zero value for " + fund,
  );
  return Math.min(dollars, amount);
}

export function turnover(rows, c) {
  const constraints = [],
    bounds = [],
    cost = [];
  const p = c.rebalance;
  if (p == null) return { constraints, bounds, cost, evaluate: () => null };
  const {
    date,
    holdings,
    flowUsd,
    maxTurnoverPct,
    buyBps,
    sellBps,
    costWeight,
    liquidateAll = false,
    allowBuyback = false,
    lockOthers = false,
  } = p;
  const A = c.amount;
  check(
    typeof date === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date) &&
      date <= c.date,
    "Select a valid holdings date on or before the decision date.",
  );
  check(
    Array.isArray(holdings) &&
      Number.isFinite(flowUsd) &&
      nonnegative(A) &&
      A > 0,
    "Enter holdings, signed USD flow and positive target capital.",
  );
  check(
    [maxTurnoverPct, buyBps, sellBps, costWeight].every(nonnegative),
    "Enter nonnegative turnover %, trading rates and cost weight.",
  );
  check(
    [liquidateAll, allowBuyback, lockOthers].every(
      (v) => typeof v === "boolean",
    ),
    "Invalid sale controls.",
  );
  const eligible = new Set(rows.map((r) => r.fund)),
    byId = new Map();
  for (const entry of holdings) {
    const { fund, amount, nav = 1 } = entry ?? {};
    check(eligible.has(fund), "Unknown holding on decision date: " + fund);
    check(!byId.has(fund), "Duplicate holding: " + fund);
    check(
      nonnegative(amount) &&
        nonnegative(nav) &&
        nav > 0 &&
        Number.isFinite(A / nav) &&
        Number.isFinite(amount / nav),
      "Invalid USD holding or NAV for " + fund,
    );
    const forcedUsd = directedSale(entry, nav, liquidateAll);
    byId.set(fund, { currentUsd: amount, nav, forcedUsd });
  }
  const current = sum(holdings, "amount");
  check(
    Number.isFinite(current) &&
      Math.abs(current + flowUsd - A) <= Math.min(0.005, A * 1e-10),
    "Current holdings plus signed cash flow must equal target USD capital.",
  );
  const plan = rows.map(({ fund }) => {
    const h = byId.get(fund) ?? { currentUsd: 0, nav: 1, forcedUsd: 0 };
    return {
      ...h,
      fund,
      noBuy: h.forcedUsd > 0 && !liquidateAll && !allowBuyback,
    };
  });
  const forced = sum(plan, "forcedUsd");
  const tolerance = Math.max(1e-8, Math.min(0.001, A * 1e-8));
  check(
    forced + Math.min(flowUsd, 0) <= A * (maxTurnoverPct / 100) + tolerance,
    "Infeasible • directed sales exceed the turnover cap after flow.",
  );
  check(
    !lockOthers || forced + flowUsd >= -tolerance,
    "Infeasible • locked positions prevent the required withdrawal.",
  );
  // With fixed gross sales, purchases and total cost are constants. Eliminate
  // both sets of auxiliary legs instead of solving a redundant QP.
  if (lockOthers || liquidateAll) {
    const fixedPenalty =
      (costWeight / A) *
      (forced * (sellBps / 10000) +
        Math.max(0, forced + flowUsd) * (buyBps / 10000));
    check(Number.isFinite(fixedPenalty), "Trading penalty is out of range.");
    if (fixedPenalty > 0) cost.push(" + " + fixedPenalty);
    plan.forEach(({ currentUsd, forcedUsd, noBuy }, i) => {
      const remaining = (currentUsd - forcedUsd) / A;
      if (noBuy || remaining > 0)
        constraints.push(" x" + i + (noBuy ? " = " : " >= ") + remaining);
    });
  } else {
    const legs = [];
    plan.forEach(({ currentUsd, forcedUsd, noBuy }, i) => {
      const buy = "tb" + i,
        sell = "ts" + i;
      constraints.push(
        " x" + i + " - " + buy + " + " + sell + " = " + currentUsd / A,
      );
      // A cap on the final position excludes net repurchases. Avoid fixing an
      // auxiliary buy variable at zero, which can make the QP basis degenerate.
      if (noBuy)
        constraints.push(" x" + i + " <= " + (currentUsd - forcedUsd) / A);
      bounds.push(
        " 0 <= " + buy + " <= 1",
        " " + forcedUsd / A + " <= " + sell + " <= " + currentUsd / A,
      );
      for (const [name, bps] of [
        [buy, buyBps],
        [sell, sellBps],
      ]) {
        const coefficient = costWeight * (bps / 10000);
        check(Number.isFinite(coefficient), "Trading penalty is out of range.");
        if (coefficient > 0) cost.push(" + " + coefficient + " " + name);
      }
      legs.push(flowUsd >= 0 ? sell : buy);
    });
    // Sales are the smaller leg on inflows. Purchases are smaller on withdrawals.
    constraints.push(
      " turnover: " + legs.join(" + ") + " <= " + maxTurnoverPct / 100,
    );
  }
  function evaluate() {
    // Reconstruct the minimum feasible gross legs even if zero fees leave them tied.
    const details = plan.map(
      ({ fund, currentUsd, nav, forcedUsd, noBuy }, i) => {
        const targetUsd = A * rows[i].weight,
          tradeUsd = targetUsd - currentUsd;
        const soldUsd = Math.max(forcedUsd, -tradeUsd),
          boughtUsd = Math.max(0, tradeUsd + soldUsd);
        check(
          Number.isFinite(targetUsd) &&
            targetUsd >= 0 &&
            soldUsd <= currentUsd + tolerance &&
            (!lockOthers || soldUsd <= forcedUsd + tolerance) &&
            (!noBuy || boughtUsd <= tolerance),
          "Trade restriction failed for " + fund,
        );
        const costUsd =
          boughtUsd * (buyBps / 10000) + soldUsd * (sellBps / 10000);
        return {
          fund,
          currentUsd,
          targetUsd,
          tradeUsd,
          costUsd,
          soldUsd,
          boughtUsd,
          forcedUsd,
          nav,
          soldShares: soldUsd / nav,
          boughtShares: boughtUsd / nav,
          targetShares: targetUsd / nav,
        };
      },
    );
    const buyUsd = sum(details, "boughtUsd"),
      sellUsd = sum(details, "soldUsd"),
      costUsd = sum(details, "costUsd");
    const turnoverPct = 100 * (Math.min(buyUsd, sellUsd) / A),
      penalty = costWeight * (costUsd / A);
    check(
      Math.abs(buyUsd - sellUsd - flowUsd) <= tolerance &&
        turnoverPct <= maxTurnoverPct + 1e-4 &&
        Number.isFinite(penalty),
      "Trade cash balance, turnover cap or cost check failed.",
    );
    return { details, penalty, turnoverPct, costUsd, buyUsd, sellUsd, flowUsd };
  }
  return { constraints, bounds, cost, evaluate };
}
