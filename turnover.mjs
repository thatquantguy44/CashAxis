import { resolveGroup } from "./groups.mjs";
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
    exactRaise = false,
    withdrawalDays = 0,
    saleGroup,
    saleFunds,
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
    [liquidateAll, allowBuyback, lockOthers, exactRaise].every(
      (v) => typeof v === "boolean",
    ),
    "Invalid sale controls.",
  );
  const eligible = new Set(rows.map((r) => r.fund)),
    byId = new Map();
  const validDay = (day) => Number.isInteger(day) && day >= 0 && day <= 365;
  check(validDay(withdrawalDays), "Withdrawal settlement must be 0–365 days.");
  check(
    !exactRaise || flowUsd < 0,
    "Exact cash raising requires a negative flow.",
  );
  check(
    saleGroup === undefined || saleFunds === undefined,
    "Select a sale group or individual funds, not both.",
  );
  const permitted =
    saleGroup === undefined ? saleFunds : resolveGroup(c.groups, saleGroup);
  check(
    permitted === undefined ||
      (Array.isArray(permitted) &&
        permitted.length &&
        permitted.every((x) => eligible.has(x)) &&
        new Set(permitted).size === permitted.length),
    "Select unique, eligible sale funds.",
  );
  const sellers = new Set(permitted ?? eligible);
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
    byId.set(fund, { currentUsd: amount, nav, forcedUsd, settings: entry });
  }
  const current = sum(holdings, "amount");
  check(
    Number.isFinite(current) &&
      Math.abs(current + flowUsd - A) <= Math.min(0.005, A * 1e-10),
    "Current holdings plus signed cash flow must equal target USD capital.",
  );
  const plan = rows.map(({ fund }) => {
    const {
      currentUsd = 0,
      nav = 1,
      forcedUsd = 0,
      settings = {},
    } = byId.get(fund) ?? {};
    const {
      locked = false,
      buyDays = 0,
      sellDays = 0,
      buyBps: buyRate = buyBps,
      sellBps: sellRate = sellBps,
      minTradeUsd = 0,
      minPositionUsd = 0,
      incrementUsd = 0,
      shareDecimals,
    } = settings;
    check(
      typeof locked === "boolean" &&
        validDay(buyDays) &&
        validDay(sellDays) &&
        [buyRate, sellRate, minTradeUsd, minPositionUsd, incrementUsd].every(
          nonnegative,
        ),
      "Invalid trading terms • " + fund,
    );
    check(
      shareDecimals === undefined ||
        (Number.isInteger(shareDecimals) &&
          shareDecimals >= 0 &&
          shareDecimals <= 8 &&
          incrementUsd === 0),
      "Choose a USD increment or 0–8 share decimals • " + fund,
    );
    const step =
      shareDecimals === undefined ? incrementUsd : nav / 10 ** shareDecimals;
    // An unreasonably large integer range can cause false infeasibility
    // in presolve. Refuse that formulation instead of rounding instructions.
    check(
      (shareDecimals === undefined && !step) ||
        (step > 0 && Math.max(A, currentUsd) / step <= 1e10),
      "Use a coarser increment or fewer share decimals (maximum 10 billion lots per fund relative to target capital or opening value) • " +
        fund,
    );
    const fixed =
      lockOthers ||
      liquidateAll ||
      locked ||
      !sellers.has(fund) ||
      forcedUsd === currentUsd;
    const noBuy =
      exactRaise || locked || (forcedUsd > 0 && !liquidateAll && !allowBuyback);
    check(
      !forcedUsd || (!locked && sellers.has(fund)),
      "Infeasible • directed sale conflicts with lock or sale scope • " + fund,
    );
    check(
      c.mode === "MIP" ||
        !(
          step ||
          minTradeUsd ||
          minPositionUsd ||
          (!fixed && !noBuy && sellDays < buyDays)
        ),
      "Use MIP for trade minimums, increments or flexible sales settling before purchases • " +
        fund,
    );
    return {
      fund,
      currentUsd,
      nav,
      forcedUsd,
      fixed,
      noBuy,
      locked,
      buyDays,
      sellDays,
      buyBps: buyRate,
      sellBps: sellRate,
      minTradeUsd,
      minPositionUsd,
      step,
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
  const binary = [],
    general = [];
  const days = [
    ...new Set([
      0,
      flowUsd < 0 ? withdrawalDays : 0,
      ...plan.flatMap((t) => [t.buyDays, t.sellDays]),
    ]),
  ].sort((a, b) => a - b);
  const flowAt = (d) =>
    d === (flowUsd < 0 ? withdrawalDays : 0) ? flowUsd : 0;
  // Eliminate redundant leg variables in fixed-sale continuous solves. Trade
  // cost is affine in x, including when buy rates differ across the universe.
  const compact = (lockOthers || liquidateAll) && c.mode !== "MIP";
  // Exact withdrawals never buy, so settled sales equal opening less target.
  // Remove both auxiliary legs (including zero-bound buys) to avoid a
  // degenerate QP basis. Only proceeds available by the outflow may be sold.
  const cashOnly = exactRaise && c.mode !== "MIP";
  if (cashOnly) {
    let constant = 0;
    plan.forEach(({ currentUsd, forcedUsd, sellBps, fixed, sellDays }, i) => {
      const late = sellDays > withdrawalDays;
      check(
        !late || !forcedUsd,
        "Infeasible • sale settles after withdrawal • " + plan[i].fund,
      );
      constraints.push(
        " x" +
          i +
          (fixed || late ? " = " : " <= ") +
          (currentUsd - forcedUsd) / A,
      );
      const coefficient = costWeight * (sellBps / 10000);
      check(Number.isFinite(coefficient), "Trading penalty is out of range.");
      constant += coefficient * (currentUsd / A);
      if (coefficient > 0) cost.push(" - " + coefficient + " x" + i);
    });
    check(Number.isFinite(constant), "Trading penalty is out of range.");
    if (constant) cost.push(" + " + constant);
  } else if (compact) {
    let constant = 0;
    plan.forEach(({ currentUsd, forcedUsd, noBuy, buyBps, sellBps }, i) => {
      const remaining = (currentUsd - forcedUsd) / A;
      if (noBuy || remaining > 0)
        constraints.push(" x" + i + (noBuy ? " = " : " >= ") + remaining);
      constant +=
        costWeight *
        ((forcedUsd / A) * (sellBps / 10000) - remaining * (buyBps / 10000));
      const coefficient = costWeight * (buyBps / 10000);
      check(Number.isFinite(coefficient), "Trading penalty is out of range.");
      if (coefficient > 0) cost.push(" + " + coefficient + " x" + i);
    });
    check(Number.isFinite(constant), "Trading penalty is out of range.");
    if (constant)
      cost.push((constant < 0 ? " - " : " + ") + Math.abs(constant));
  } else {
    const legs = [];
    plan.forEach(
      (
        {
          currentUsd,
          forcedUsd,
          fixed,
          noBuy,
          buyBps,
          sellBps,
          minTradeUsd,
          minPositionUsd,
          step,
          sellDays,
          buyDays,
        },
        i,
      ) => {
        const buy = "tb" + i,
          sell = "ts" + i,
          maxSale = (fixed ? forcedUsd : currentUsd) / A;
        constraints.push(
          " x" + i + " - " + buy + " + " + sell + " = " + currentUsd / A,
        );
        // HiGHS' continuous QP can become degenerate with a fixed buy
        // column. For a directed sale with proceeds settling no earlier
        // than purchases, the equivalent net bound is safe: removing an
        // auxiliary round trip never decreases settled cash or adds cost.
        const projected =
          c.mode === "QP" &&
          noBuy &&
          !fixed &&
          !exactRaise &&
          sellDays >= buyDays;
        if (projected)
          constraints.push(" x" + i + " <= " + (currentUsd - forcedUsd) / A);
        bounds.push(
          " 0 <= " + buy + " <= " + (noBuy && !projected ? 0 : 1),
          " " + forcedUsd / A + " <= " + sell + " <= " + maxSale,
        );
        if (minPositionUsd)
          constraints.push(
            " x" + i + " - " + minPositionUsd / A + " y" + i + " >= 0",
          );
        // Discretionary round trips could fake a minimum ticket or create
        // settlement cash. Buying permits only the explicitly requested sale.
        if (!fixed && !noBuy && (minTradeUsd || step || sellDays < buyDays)) {
          const side = "direction" + i;
          binary.push(side);
          constraints.push(
            " " + buy + " - " + side + " <= 0",
            " " +
              sell +
              " + " +
              (currentUsd - forcedUsd) / A +
              " " +
              side +
              " <= " +
              maxSale,
          );
        }
        for (const [name, bps, max] of [
          [buy, buyBps, noBuy ? 0 : 1],
          [sell, sellBps, maxSale],
        ]) {
          const coefficient = costWeight * (bps / 10000);
          check(
            Number.isFinite(coefficient),
            "Trading penalty is out of range.",
          );
          if (coefficient > 0) cost.push(" + " + coefficient + " " + name);
          if (!max) continue;
          if (step > A * max + tolerance || minTradeUsd > A * max + tolerance) {
            constraints.push(" " + name + " = 0");
            continue;
          }
          if (minTradeUsd) {
            const active = "used" + name;
            binary.push(active);
            constraints.push(
              " " + name + " - " + max + " " + active + " <= 0",
              " " + name + " - " + minTradeUsd / A + " " + active + " >= 0",
            );
          }
          if (step) {
            const lots = "lots" + name;
            general.push(lots);
            constraints.push(
              " " + A / step + " " + name + " - " + lots + " = 0",
            );
          }
        }
        legs.push(flowUsd >= 0 ? sell : buy);
      },
    );
    constraints.push(
      " turnover: " + legs.join(" + ") + " <= " + maxTurnoverPct / 100,
    );
  }
  // At every intermediate close, purchases and withdrawals can only consume
  // settled proceeds. The final close follows from the budget identity.
  for (const day of cashOnly ? [] : days.slice(0, -1)) {
    let cash = flowUsd < 0 && day < withdrawalDays ? 0 : flowUsd / A;
    const terms = [];
    plan.forEach((t, i) => {
      if (t.buyDays <= day) {
        terms.push(" + " + (compact ? "x" : "tb") + i);
        if (compact) cash += (t.currentUsd - t.forcedUsd) / A;
      }
      if (t.sellDays <= day) {
        if (compact) cash += t.forcedUsd / A;
        else terms.push(" - ts" + i);
      }
    });
    if (terms.length)
      constraints.push(
        " settlement" + day + ":" + terms.join("") + " <= " + cash,
      );
    else
      check(
        cash >= -tolerance / A,
        "Infeasible • insufficient settled proceeds on day " + day,
      );
  }
  function evaluate() {
    // Reconstruct the minimum feasible gross legs even if zero fees leave them tied.
    const details = plan.map(
      (
        {
          fund,
          currentUsd,
          nav,
          forcedUsd,
          noBuy,
          fixed,
          locked,
          sellDays,
          buyDays,
          buyBps,
          sellBps,
          minTradeUsd,
          minPositionUsd,
          step,
        },
        i,
      ) => {
        const targetUsd = A * rows[i].weight,
          tradeUsd = targetUsd - currentUsd;
        const soldUsd = Math.max(forcedUsd, -tradeUsd),
          boughtUsd = Math.max(0, tradeUsd + soldUsd);
        check(
          Number.isFinite(targetUsd) &&
            targetUsd >= 0 &&
            soldUsd <= currentUsd + tolerance &&
            (!fixed || soldUsd <= forcedUsd + tolerance) &&
            (!noBuy || boughtUsd <= tolerance),
          "Trade restriction failed for " + fund,
        );
        check(
          targetUsd <= tolerance || targetUsd + tolerance >= minPositionUsd,
          "Minimum position check failed • " + fund,
        );
        for (const amount of [soldUsd, boughtUsd]) {
          check(
            amount <= tolerance || amount + tolerance >= minTradeUsd,
            "Minimum trade check failed • " + fund,
          );
          if (step)
            check(
              Math.abs(amount / step - Math.round(amount / step)) <= 1e-5,
              "Trade increment precision check failed • " + fund,
            );
        }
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
          locked,
          buyDays,
          sellDays,
          buyBps,
          sellBps,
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
    let balanceUsd = 0;
    const settlements = days.map((day) => {
      const buysUsd = sum(
        details.filter((d) => d.buyDays === day),
        "boughtUsd",
      );
      const salesUsd = sum(
        details.filter((d) => d.sellDays === day),
        "soldUsd",
      );
      balanceUsd += salesUsd - buysUsd + flowAt(day);
      check(balanceUsd >= -tolerance, "Settlement check failed on day " + day);
      return {
        day,
        buysUsd,
        salesUsd,
        flowUsd: flowAt(day),
        balanceUsd: Math.abs(balanceUsd) <= tolerance ? 0 : balanceUsd,
      };
    });
    return {
      details,
      penalty,
      turnoverPct,
      costUsd,
      buyUsd,
      sellUsd,
      flowUsd,
      settlements,
    };
  }
  return { constraints, bounds, cost, evaluate, binary, general };
}
