# 0001 · CashAxis initial build · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

A treasury analyst has a cash balance and a screened list of money market fund share classes. Which weights best express the analyst's preferences while meeting their investment limits? A reviewer must be able to reproduce the proposed weights, explain each score and identify binding constraints.

This records the research build at [6efe306](https://github.com/thatquantguy44/CashAxis/commit/6efe30665b66234a2e8c937431565246dde17f3a). The implementation exists. Release acceptance is open in [tasks](tasks.md). All defaults are synthetic examples. The analyst supplies eligibility and data vintages. The model allocates among funds. It does not construct the underlying holdings of a fund.

In scope are a local CSV panel or synthetic data, one decision date per solve, configurable scoring, three solver modes, analytical views and export. Excluded are live feeds, persistent accounts, order routing, transaction lots, taxes, counterparty look-through, compliance certification, realized backtests, MIQP and covariance estimation.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Load the demo or validate an entire CSV before replacing the current dataset. A rejected import identifies the problem and retains the prior dataset. |
| R02 | Select an available date. Include only funds present that day. Support one or more factors, including multiple transforms of one field. |
| R03 | Configure weight, preferred direction, raw or standardized scale, statistic and observation count per factor. Show the transformed input and signed contribution. |
| R04 | Solve a fully invested long-only LP with snapshot limits. Report dollar targets and fractional weights. |
| R05 | MIP adds a holding count ceiling and minimum size if selected. QP adds a tunable penalty on concentration. |
| R06 | Validate inputs, solver termination and returned allocations. A failed solve clears the proposal and disables exports. |
| R07 | Recompute on edit and show allocation, attribution, diagnostics, history and an equal-weight benchmark. |
| R08 | Generate HTML, CSV and versioned JSON locally for the current successful solve. |
| R09 | Support independent Node execution and a self-contained browser build. Keep user data out of the repository and network. |

## Data and interfaces

[example.csv](../../example.csv) contains 12 synthetic funds over 130 weekday observations. UTF-8 CSV has a header and one row per unique date and fund. Metrics use plain decimal numbers. Pass percentages in percentage points, so 4.25 means 4.25% and 0.12 expense means 12 bp.

| Field | Required contract | Interpretation |
| --- | --- | --- |
| date | Real calendar date YYYY-MM-DD | First available decision date in the supplied panel |
| fund | Nonempty, trimmed, case-sensitive ID | Stable share class, not an aggregated sponsor |
| yield | Finite, may be negative | Net seven-day yield in percentage points |
| daily, weekly | 0 ≤ daily ≤ weekly ≤ 100 | Liquid asset percentages |
| wam | Nonnegative | Weighted average maturity in days |
| expense, wal, aum, flow | Optional columns, complete when supplied | Nonnegative fee percentage, life in days, USD billions and net flow percentage respectively |
| Additional metrics | Finite numeric values, names matching `^[a-zA-Z][a-zA-Z0-9_]*$` | Provider defines units and meaning |

Validate the whole file, including dates after the selected date. The CSV reader skips blank and delimiter-only rows. A missing metric on a populated row, duplicate key, duplicate header or parser error invalidates import. The current numeric conversion accepts finite JavaScript numbers including 0x10 as 16. Supply plain decimals to avoid ambiguity. The engine checks nonnegative expense but leaves the economics of other optional fields to the provider. No publication timestamps or revision archive exist. An unchanged historical date can still contain subsequently revised data if the supplier backfills it.

The browser invokes `prepare(rows)` → `solve(highs, data, config)` → `score(data, config)` inside the solve. The same functions are exported by [engine.mjs](../../engine.mjs). The configuration has date, mode, amount, cap, daily, weekly, wam, count, floor, penalty and factors. Each factor has key, weight, dir, z, op and window. A successful import selects the latest date and restores defaults, dropping unavailable default factors. Reload clears edits.

## Behavior and design

### Scoring

Defaults use LP, USD 100 million, 30% per fund, daily and weekly floors of 40% and 55% and a WAM ceiling of 45 days. The snapshot blend is 55 yield, 30 daily liquidity and 15 expense, all standardized. New expense, WAM and WAL factors prefer lower values. Other fields default to higher. Users may invert any direction. Net yield already incorporates fees, so weighting expense adds a separate preference.

For each factor j and fund i, compute vᵢⱼ at the selected date. Snapshot uses that date only. Other operators use the final N distinct panel dates through the cutoff, N an integer from 2 through available history, default 20. A missing date across the entire panel does not count. A missing fund on any required date blocks scoring. Never forward-fill. Mean, minimum and maximum use levels. Change is last minus first. Volatility is population standard deviation of levels without annualization.

1. Compute population mean and standard deviation across the as-of universe **after** transforming each series. For a standardized factor use (v − mean) / SD or zero when SD ≤ 1e−12. Raw factors retain their units.
2. Let aⱼ be a positive finite weight and dⱼ be +1 for higher or −1 for lower. Contribution equals dⱼ × aⱼ × transformed value / Σa. Sum contributions for score sᵢ. A constant standardized field still consumes relative weight. Mixing raw dollars and percentages can dominate the result.
3. Optimize over the entire universe. Equal weight uses 1/n per fund regardless of constraints. Its yield difference in bp equals 100 × (target yield − equal yield) in percentage points.

### Portfolio program

Let xᵢ be fund weights, u = cap/100 and A positive USD capital. Target dollars equal A × xᵢ. Solve Σx = 1, 0 ≤ xᵢ ≤ u, Σdailyᵢxᵢ ≥ daily floor, Σweeklyᵢxᵢ ≥ weekly floor and Σwamᵢxᵢ ≤ WAM ceiling. Limits always use current snapshots even when rolling statistics enter the score.

| Mode | Maximize | Additional rules |
| --- | --- | --- |
| LP | Σsᵢxᵢ | None |
| MIP | Σsᵢxᵢ | Binary yᵢ, (floor/100)yᵢ ≤ xᵢ ≤ uyᵢ and Σy ≤ count. Defaults are 10% and four positions. |
| QP | Σsᵢxᵢ − λΣxᵢ² | λ positive, default 2. The Hessian in minimization form is 2λI. |

HiGHS receives equivalent minimization text using indexed variable names. A common score rescaling changes the relative strength of λ. HHI equals Σxᵢ². It measures weight concentration. Multiple optimal allocations can exist, so compare feasibility and objective before expecting a specific vector.

### Terminal and reports

[app.jsx](../../app.jsx) renders a black and amber terminal with a model side panel. Allocation shows the snapshot indicators and all candidate funds. Attribution displays the score decomposition. Diagnostics shows constraint slack, weighted metrics versus equal weight and solver input. History displays individual fields or the fixed target mix over 20, 60 or 120 observations with 5, 10, 20 or 60 observation averages. Missing constituent history creates gaps. No simulated rebalancing occurs.

| Output | Required content |
| --- | --- |
| HTML | Data source, date, solver, decision, snapshot comparison, positions, limits and drivers |
| CSV | Date, fund, target_fraction, target_usd, composite and stat_ fields |
| JSON | cashaxis/1, source, observations through cutoff, config, solver, status, count, metrics, checks, composite, HHI, objective, scored rows and LP text |

## Controls and failure modes

Reject nonpositive capital, invalid percentages, negative WAM limits, nonpositive λ in QP or an MIP count outside the positive integers or an MIP floor outside (0, cap]. If min(universe size, applicable count) × cap < 100%, direct the analyst to revise limits. Passing this check cannot guarantee feasibility. Never change limits automatically.

Use an eight-second solver limit and zero relative MIP gap. Accept only optimal termination. Recheck budget, bounds, holding floor and count, snapshot slack and objective. Weight checks use 1e−6 tolerance. Values below 1e−9 are zeroed and count uses weights above 1e−6. Accept objective error at most 1e−6 × (1 + |objective|). Presentation rounds dollars and percentages. Reconcile using unrounded JSON.

The browser solves synchronously, so large panels or hard integer problems can stall interaction. Exports may contain sensitive source observations. Treat files according to the underlying data permissions. Weighted fund liquidity cannot establish investor redemption availability.

## Acceptance criteria

Use the two-fund fixture in [test.mjs](../../test.mjs). F1 and F2 have yields 1 and 2, daily liquidity 60 and 30, weekly liquidity 80 each, WAM 20 each and expenses 0.1 and 0.2. Unless overridden use raw higher yield alone, cap 100%, daily floor zero and other defaults. Compare weights to 1e−6.

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Import the example, then duplicate one row. Reject the second file and retain the first source. Verify a delimiter-only line is skipped and 0x10 is parsed as 16. Then blank a required metric and confirm retention. |
| AC02 | R02, R03 | On levels 2 and 4 obtain mean 3, change 2, SD 1, minimum 2 and maximum 4. Adding a valid future outlier leaves earlier scores unchanged. Removing required fund history fails. |
| AC03 | R03 | Standardized lower expense and higher yield with weights 3 and 1 give F1 +0.5 and F2 −0.5. Constant WAM z-scores contribute zero. |
| AC04 | R04 | With daily floor 40%, F2 weight is 2/3 because 60 − 30x₂ ≥ 40. Daily slack is zero. |
| AC05 | R05 | Keep that floor. MIP count one selects F1. With count two and minimum 40%, F2 reaches 60%. |
| AC06 | R05 | With daily floor zero and λ = 2, the derivative 5 − 8x₂ vanishes at F2 weight 0.625. |
| AC07 | R06 | Raise daily floor to 70% after a valid fixture solve. Show infeasible, clear weights and disable all exports. In MIP reject floor 0, floor above cap and count 1.5 individually. |
| AC08 | R07 | Use the dated panel in [handoff](handoff.md). Change date, direction and mode. Reconcile displayed score to contributions, inspect binding limits and verify a fixed-weight series by hand. |
| AC09 | R08 | Export at a nonfinal date. Reconcile all targets, check JSON excludes later data and reproduce its objective from config and observations. |
| AC10 | R09 | Run tests and build from a clean install. Open the generated page offline, solve all three modes and confirm no external data requests. |

## Rollout and open decisions

Release the research build for analyst use only after the evidence in [tasks](tasks.md) is complete. Keep the current synthetic demo as the reference. No production mandate, data vendor, performance target for large universes or trading approval is implied. Revisit those decisions in separately numbered specs. See [handoff](handoff.md) for recovery.
