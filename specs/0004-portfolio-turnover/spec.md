# 0004 · Holdings, turnover and transaction costs · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

A cash manager wants a feasible target that accounts for current USD positions, subscriptions or redemptions and the cost of switching. Extend the allocation engine at 98e285d without changing the default greenfield solve. Exclude execution, lots, settlement, minimum tickets, position-level fees and external cash balances.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Accept an optional dated holdings snapshot and signed external flow. Reconcile invested capital before solving. |
| R02 | Cap one-way turnover after excluding external flow in LP, MIP and QP. |
| R03 | Charge asymmetric proportional buy and sell costs in score units. Report each signed trade and USD cost plus totals. |
| R04 | Enforce preselected sales and optional locks while permitting full reinvestment. |
| R05 | Expose holdings import, fractional sale tickets, pro rata redemptions and reinvestment in Trading. Show separate gross legs and per-fund shares in downloads. |

## Data and interfaces

Supply config.rebalance with date (YYYY-MM-DD no later than the decision date), holdings (array of unique eligible fund and nonnegative amount pairs in USD), flowUsd (positive contribution or negative withdrawal), maxTurnoverPct (nonnegative percentage points), buyBps and sellBps (nonnegative basis points) and costWeight (nonnegative score penalty per unit of cost divided by target capital). Use finite numbers. An absent snapshot or null disables this extension. Missing eligible funds start at zero. A cash-only start uses an empty array and a positive flow. The analyst confirms that the snapshot remains valid through the decision date.

Each holding may specify a positive nav in USD per share (default 1) and saleUnit. Use none (default), all, usd, shares or percent. A sized sale needs a positive saleSize no larger than the position in that unit. Fractional shares are allowed. For a non-unit NAV on a new fund, supply a zero-dollar holding and NAV.

Optional booleans default to false in the engine. The terminal explicitly sets lockOthers true for new books to protect the requested quantities. liquidateAll overrides individual sale instructions, sells every original position and permits repurchase across the eligible universe. Otherwise a directed sale excludes repurchases of that fund unless allowBuyback is true. lockOthers prevents any additional sales beyond instructions, including sales of an unsold remainder. Buys in other funds remain available. A zero flow reinvests proceeds. A negative flow withdraws cash. The ending balance still must match target capital.

## Behavior and design

Let A be positive post-flow capital, h current dollars divided by A, and x the optimized weight. Add nonnegative buy and sell fractions b and s and impose x − b + s = h per fund. Bound sales below by directed sales and above by original holdings, or fix them at directed sales when locked. For a directed sale without buyback, cap target value at the remaining position. If sales are locked or the entire portfolio sells, eliminate the auxiliary variables. Set each target at or above its unsold remainder, using equality for a restricted name. In this case aggregate fees are constant and the turnover test runs before optimization. This avoids a degenerate QP basis for small directed sales. With net inflow cap aggregate sales, otherwise cap aggregate purchases. This caps the smaller side, equivalent to (gross trades − absolute external flow) / (2A). The formulation uses continuous variables even in MIP.

Minimize additional costWeight × Σ(b × buyBps + s × sellBps) / 10,000 alongside the existing minimization objective. Costs are paid externally. Recompute signed trade dollars as A × x − current dollars, reconstruct sales as the larger of directed dollars and negative net trade, purchases as net trade plus sales, and turnover as the smaller gross side divided by target capital. Apply the respective rates to purchases and sales. This avoids reporting offsetting auxiliary trades when costs have zero objective weight.

Example with USD 100 invested in F1, no flow, 25% turnover and F2 optimal before costs. The largest switch is USD 25. At 10 bp on buys and 20 bp on sales this costs USD 0.075. A weight of 100 subtracts 0.075 points from the portfolio score.

## Controls and failure modes

Reject duplicate, unknown, future or unbalanced positions. Recheck trade balance and sale locks within max(1e−8, min(0.001, A × 1e−8)) dollars and turnover within 0.0001 percentage points. Failed checks invalidate the solution. Only synthetic fixtures belong in the repository. Protect exports containing positions. A binding mandate may conflict with turnover limits. Escalate for analyst review before changing either.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Reject a future date, duplicate fund, unknown fund and unbalanced snapshot. With no rebalance config the existing solve remains unchanged. |
| AC02 | R02 | USD 100 initially in F1, raw yields 1 and 2, fund cap 100%, turnover cap 25%. All modes with QP λ 0.1 allocate USD 25 to F2. At 0% turnover allow a pure contribution or withdrawal and reject a forced switch. |
| AC03 | R03 | Reconcile the USD 0.075 example. A prohibitive cost suppresses switching. A zero cost weight reports costs without penalizing the optimizer. |
| AC04 | R04 | At NAV 2 a sale of 10 shares forces USD 20. Lock the remaining position, forbid buyback and verify a USD 20 purchase elsewhere. With full liquidation and zero flow the optimizer must report USD 100 sales and USD 100 purchases, including any repurchases. |
| AC05 | R05 | Five equal USD 200 positions at NAV 2. A USD 20.50 sale, 10.25 shares and 10.25% each leave 89.75 shares. Withdraw USD 100 pro rata with zero turnover. Liquidate and reinvest USD 1,000 at 10 and 20 bp, charging USD 3 across both legs. |

## Rollout and open decisions

Keep the extension opt-in for research. The analyst sets rates and conversion to score units for each scenario. Financing charges, yield horizon calibration and trading authority remain separate decisions.
