# CashAxis | Money market fund allocation

[Read the four publications, download PDF editions and inspect their evidence](docs/model/README.md)

A React terminal for snapshot and rolling fund allocation with HiGHS LP, MIP and convex QP. The model in engine.mjs also runs independently in Node.

## Current work

Read the [master handoff](HANDOFF.md) for ranked priorities, blockers and active spec context. Install the local hook once per clone with `npm run hooks:install`. See [handoff maintenance](specs/README.md#master-handoff) for manual updates and custom hooks.

## Setup

Use Node 24 and Git. For a new checkout run

```sh
git clone --recurse-submodules https://github.com/thatquantguy44/CashAxis.git
cd CashAxis
npm run hooks:install
npm run verify:pins
npm ci
npm test
npm run build
```

Open dist/index.html directly in a modern desktop browser with WebAssembly enabled. The build embeds all runtime dependencies.

For an existing clone run `git submodule update --init --recursive`. See [AGENTS.md](AGENTS.md) for the pinned engineering workflows. The two submodules are optional for running the optimizer.

## Workflow

1. Start with the synthetic panel or open Data guide for an example CSV. Import replaces the in-memory dataset and restores the model defaults. Adjust the 30% fund cap for universes under four funds. Calculations run in the browser. Reloading clears imports and edits.
2. Choose the observation date. For yield alone remove the other factors. For stability add yield again, choose Volatility, lower, and a trailing count. For raw values click Z-score. Adjust relative weights and limits. Inspect attribution and diagnostics before using any export.
3. HTML captures the allocation decision. CSV weights are fractions. JSON includes the config, full history through the cutoff, transformations, objective, constraints and solver input. Protect exports like their underlying inputs.

## Trading and mandates

Open **Trading** to enter USD positions or fractional shares, use the current solution as a starting book, or import a holdings CSV. Use the exact fund IDs in the selected universe. A template is available in the tab. Choose one header, either `date,fund,shares,nav` or `date,fund,amount,nav`. All rows share a single date no later than the selected decision date. Amounts are USD. One dollar is the illustrative NAV for new and omitted positions. Enter the correct NAV before entering shares. Editing NAV preserves USD value and changes the implied shares.

| Decision | Controls |
| --- | --- |
| Sell an exact amount | In the fund row select USD, Shares, % held or All. Leave Only sell specified amounts enabled and Allow buybacks off. Multiple rows can have instructions. |
| Raise cash | Select Withdraw planned sales to set net flow to the current negative sale total. This is a one-time setting. Refresh it after changing quantities. For a custom withdrawal enter negative net flow directly. |
| Withdraw across all positions | Set a pro rata USD amount or percentage and click Apply across holdings. This replaces row instructions, locks the remaining holdings and sets the withdrawal. |
| Allocate the proceeds | Select Reinvest proceeds for zero flow. Uncheck Only sell specified amounts to let the optimizer make additional sales. Enable Allow buybacks to permit purchases in directed names. |
| Rebuild the whole portfolio | Select Sell all & reinvest. This suspends row instructions, resets flow to zero and allows every eligible fund to be repurchased. Keep the turnover ceiling at least 100% for a full zero-flow reset. |

For example, 10.25 shares at a $2 NAV generate $20.50 gross proceeds. With zero flow this amount is available to invest. A $20.50 withdrawal reduces target capital by the same amount. Target capital must remain positive. The optimizer produces indicative trades only. Execution costs are paid outside the portfolio. Review gross buys, sells, costs and ending shares in Projected trades or download Trade CSV. JSON includes the full holdings and trade assumptions. Keep it private.

Open **Mandates** to add a named hard limit or a soft limit with a score penalty. Select a portfolio metric or group exposure. Expand Scope to choose funds and optionally filter by snapshot data. A selected metric uses the group's contribution to the full portfolio. To cap combined holdings in two names at 20%, select Group exposure %, set the comparison to ≤ and the limit to 20, then select both names. An empty name list includes all funds. The penalty for breaching a soft 20% limit by five percentage points at 0.01 is 0.05 score units.

The net objective subtracts any concentration, mandate and trade penalties from the composite. Turnover is the smaller of gross buys and gross sales divided by target capital. A cash flow alone uses zero turnover. A full liquidation followed by immediate repurchase counts both legs in fees. See [Spec 0003](specs/0003-constraint-engine/spec.md) and [Spec 0004](specs/0004-portfolio-turnover/spec.md).

## Data contract

One row per observation date, fund and revision. Dates use YYYY-MM-DD. Fund is a stable share-class identifier. Required numeric fields are yield (net seven-day yield in percentage points), daily and weekly (liquid assets in percentage points), and wam (weighted average maturity in days). Optional fields include expense (percentage points), wal (days), aum (USD billions), flow (percent) and custom numeric metrics. Headers use letters, digits and underscores starting with a letter. Use decimals without percent signs or grouping. Example 0.12 means 12 bp for expense. All cells required. Use point-in-time vintages and a consistent calendar. A fund absent on the as-of date is outside the universe. Missing observations inside required windows stop the solve. A date missing across all funds is not counted.

## Objective and controls

Compute each feature over the last N panel dates ending at the cutoff. Change is last minus first. Volatility is the population standard deviation of levels. Standardize across the selected universe after aggregation, using zero for dispersion at or below 1e-12. Raw factors retain their scales. Multiply by direction (+1 or -1) and positive weight divided by total weight. Sum to obtain each fund's score. Net yield already reflects expenses. Giving fees a separate weight adds an explicit cost preference.

Maximize score dot weights over nonnegative fully invested allocations with a per-fund cap, weighted liquidity floors and a weighted maturity ceiling. Constraints always use snapshots. MIP links each position to a binary selection bounded by minimum and cap, and limits count. QP subtracts lambda times sum of squares, a concentration penalty, independent of return covariance. No MIQP. The displayed LP file uses equivalent minimization. Only optimal status passes, followed by budget, bounds, mandate and objective checks. Solver time limit is 8 seconds. Small portfolios are intended as solves are synchronous.

The historical mix uses fixed selected weights. No realized return simulation, automatic eligibility or redemption modeling, or regulatory determination. Equal weight is unconstrained. Dollar targets are indicative and displayed rounded. Input values and limits are illustrative.

## Specifications

Start with the [specification standard](specs/README.md). The initial build has a [specification](specs/0001-initial-build/spec.md), [tasks](specs/0001-initial-build/tasks.md), [roadmap](specs/0001-initial-build/roadmap.md) and [handoff](specs/0001-initial-build/handoff.md). Generate a new package with `npm run spec:new -- 0005-example-change "Example change"`. Replace the prompts, then run `npm run spec:check`.

## Spec 0001 browser acceptance

After building, run the UI, export and offline tests concurrently with `npm run qa:spec0001`. These checks use synthetic data and require Python with Playwright plus Chromium. They do not add browser dependencies to the optimizer.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install playwright==1.62.0
python -m playwright install chromium
export CHROMIUM_PATH="$(python -c 'from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    print(p.chromium.executable_path)')"
npm run qa:spec0001
```

For an existing Chromium installation, point CHROMIUM_PATH at its executable instead. The browser contexts run offline. See [T09](specs/0001-initial-build/evidence/T09.md) for the additional Linux network isolation used in the release check.

Run `npm run qa:portfolio` with the same environment for all four concurrent browser checks including the combined Trading and Mandates workflow.

## Research workflow

- **History** — Import optional available_at (UTC day or timestamp ending in Z with seconds) and revision (nonnegative integer). Defaults are observation day and revision zero. At the selected UTC close the highest released revision wins for each fund-day. Supply a unique revision per correction. Only funds published for the selected date enter scoring. Verify membership independently. A delayed fund can drop out. Earlier chart values reflect the selected vintage and current target mix. This is not a historical strategy return. JSON contains winning observations through the cutoff.
- **Factors** — Subtract a matching-unit benchmark column before transformation. Use Change for momentum. EWMA weights sessions by 2 raised to negative age divided by half-life. Rolling Z standardizes within a fund. Percentile is the midrank percentage. Persistence is the percentage of successive valid values that did not fall. Deterioration measures a positive first-to-last drop. Stability equals negative volatility. Choose direction explicitly. Lower the minimum observation count to skip gaps within a full panel window. Ages still use panel dates. Point to a contribution for its sample count.
- **Frontier** — Use a 2–41 point grid within active hard policy. Gross LP/MIP replaces the composite with raw yield, omits soft rules and sets cost weight to zero. Penalized yield keeps penalties, including QP concentration. Recalibrate these to yield points. Daily and weekly liquidity improve upward. WAM, maximum fund weight and turnover improve downward. Turnover requires Trading. Efficiency compares achieved yield and the chosen metric within the sample. Tied outcomes can repeat. Two passes maximize gross yield then optimize daily, weekly or WAM with a permitted yield loss in bp. The baseline stays intact. Stop between solves. New grid solves stop after 15 seconds.
- **Sensitivity** — LP prices are local changes in maximized net score per unit increase in a limit. The common cap aggregates bound values. Turnover and cap use percentage points. A missing price can signal a fixed trade plan or redundant row. Compare to a signed re-solve, particularly at corners. MIP and QP use re-solves only. The driver table reconciles portfolio contributions less penalties.
- **Exports** — Header exports always refer to the baseline. Research JSON includes the inputs, baseline, scenario configuration, diagnostics and solved weights. Frontier CSV summarizes the grid. All are local and may include confidential positions.

Run npm test and npm run build, then CHROMIUM_PATH=/path/to/chromium npm run qa:portfolio with Python Playwright installed.

## Operating portfolios

- **Scenarios** captures named versions for each account and mandate. Compare two saved solutions against the live book. Load a version to replace inputs, or apply settings to preserve live positions, date and cash flow. The device option stores unencrypted inputs in browser storage. Default session records disappear on reload. Export portable JSON before closing the app. Run IDs fingerprint effective observations and configuration, not identity or permission.
- **Mandates** accepts nested groups, approved lists and restrictions. Exclusion sets final weight to zero. Check opening positions and locks for conflicts. **Diagnostics → Analyze limits** isolates one conflicting set and estimates changes by re-solving. It never modifies active limits.
- **Trading** accepts fund-level rates, locks, trade sizes and settlement offsets. Select a sale universe and apply **Optimize cash raise** to finance the requested withdrawal. Exact withdrawals prohibit purchases. Check projected trades and settlement balances. Discrete tickets and share precision use MIP. One fund may use either a dollar step or a share step. The ratio of the larger of opening fund amount and target capital to step size must be at most ten billion. This protects numerical resolution. Costs are funded separately.
- Reproduce the combined example with `node --test workflows.test.mjs` and `CHROMIUM_PATH=/path/to/chromium python scripts/qa_workflows.py`. See the [publication index](docs/model/README.md) for operating instructions.

## Optional cash forecast

Open **Forecast** and check **Enable forecast**. Enter additional cash and a daily reserve, add dated withdrawals, subscriptions or reserve peaks, then select **Run forecast**. Review the gap without trades and the proposed settlement ladder separately. Save **Forecast JSON** before leaving the tab. Uncheck to pause and keep inputs, or use **Clear forecast** to discard them. New data, loading a scenario or reloading the page resets the planner. Snapshot exports and saved scenarios stay independent.

The [0011 planner](specs/0011-cash-forecast/spec.md) assumes a settled target basket with fixed relative weights. Trading must be disabled. From Node use `forecast(h, optimalSnapshot, {...forecastDefaults, enabled:true})` in engine.mjs.
