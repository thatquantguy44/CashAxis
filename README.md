# CashAxis | Money market fund allocation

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

## Data contract

One row per date and fund. Date means available for use by that day's decision cutoff, YYYY-MM-DD. Fund is a stable share-class identifier. Required numeric fields are yield (net seven-day yield in percentage points), daily and weekly (liquid assets in percentage points), and wam (weighted average maturity in days). Optional fields include expense (percentage points), wal (days), aum (USD billions), flow (percent) and custom numeric metrics. Headers use letters, digits and underscores starting with a letter. Use decimals without percent signs or grouping. Example 0.12 means 12 bp for expense. All cells required. Use point-in-time vintages and a consistent calendar. A fund absent on the as-of date is outside the universe. Missing observations inside required windows stop the solve. A date missing across all funds is not counted.

## Objective and controls

Compute each feature over the last N panel dates ending at the cutoff. Change is last minus first. Volatility is the population standard deviation of levels. Standardize across the selected universe after aggregation, using zero for dispersion at or below 1e-12. Raw factors retain their scales. Multiply by direction (+1 or -1) and positive weight divided by total weight. Sum to obtain each fund's score. Net yield already reflects expenses. Giving fees a separate weight adds an explicit cost preference.

Maximize score dot weights over nonnegative fully invested allocations with a per-fund cap, weighted liquidity floors and a weighted maturity ceiling. Constraints always use snapshots. MIP links each position to a binary selection bounded by minimum and cap, and limits count. QP subtracts lambda times sum of squares, a concentration penalty, independent of return covariance. No MIQP. The displayed LP file uses equivalent minimization. Only optimal status passes, followed by budget, bounds, mandate and objective checks. Solver time limit is 8 seconds. Small portfolios are intended as solves are synchronous.

The historical mix uses fixed selected weights. No realized return simulation, transaction costs, eligibility or redemption modeling, or regulatory determination. Equal weight is unconstrained. Dollar targets are indicative and displayed rounded. Input values and limits are illustrative.

## Specifications

Start with the [specification standard](specs/README.md). The initial build has a [specification](specs/0001-initial-build/spec.md), [tasks](specs/0001-initial-build/tasks.md), [roadmap](specs/0001-initial-build/roadmap.md) and [handoff](specs/0001-initial-build/handoff.md). Generate a new package with `npm run spec:new -- 0003-example-change "Example change"`. Replace the prompts, then run `npm run spec:check`.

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
