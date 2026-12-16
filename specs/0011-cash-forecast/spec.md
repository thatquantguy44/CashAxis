# 0011 · Optional cash forecasting and multi-period liquidity · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Cash managers can opt into a prospective liquidity overlay on the optimized fund basket. Preserve the snapshot recommendation and its exports. No historical performance study or executable orders.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Switch a session forecast on and off, edit stressed recurring flows, calendar and floors, solve for dated basket sizes and export a separate audit record. |

## Data and interfaces

Use the optimal snapshot on its as-of date, additional USD cash, calendar days, ISO closures, common business-day lag and valuation-day cutoff. Positive subscriptions and redemptions are external flows. Reserve events raise the standing minimum for their date.

## Behavior and design

Maximize invested dollar-days with a small turnover charge. Fix relative weights to preserve portfolio policy across LP, MIP and QP. Friday T+1 sales can cover Monday USD 100 against USD 20 cash by selling 80. A missed cutoff prevents settlement.

Calendar days include day one. Use 1–366 days, 0–30 business days of sale lag, a binary missed cutoff for day one, and up to 200 once, daily, weekly or anchored monthly events. Month ends clamp to the last available date. Combine reserves by maximum. Reduce subscriptions and increase withdrawals by independent 0–100 percent stresses. Count flows on their stated dates, including closures. The desk supplies all holidays. No rate accrual or transaction fees.

## Controls and failure modes

Reject invalid inputs and trading overlays. Validate cash, invested and pending balances to one cent. Report no-trade gaps separately even on infeasibility. Offline only.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Run forecast.test.mjs for Friday funding and missed cutoff. Browser checks activation, export and reset. |

## Rollout and open decisions

Off by default. Desk owns calendar assumptions. Fund-level time-varying mix, execution, persistent forecasts and backtests deferred.

### Independent design challenge

The design review identified premature settlement credit, reserve double counting and stale exports as primary risks. A sale with no in-horizon settlement is excluded. Reconcile pending proceeds, invested principal and cash to initial wealth plus net external flows on every date. Clear results on input edits or departure from the tab. Only the last run against the current snapshot is exportable. A zero invested sleeve represents full liquidation and has no active fund weights.
