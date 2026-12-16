# 0001 · CashAxis initial build · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

M4 is complete for synthetic research evaluation. Codex reviewed AC01–AC10 on December 15, 2026 against [candidate c461340](https://github.com/thatquantguy44/CashAxis/commit/c461340ef4a6abe9ed3cb954e0a5f1d17823f490). See the [T10 decision](evidence/T10.md). The research lead can review the evidence before expanding the evaluation to other environments or data. No human approval or production release is recorded.

## Environment and ownership

Use Node 24, npm, Git and a desktop browser with WebAssembly. No keys, backend or live feed are required. Follow [AGENTS.md](../../AGENTS.md) and the checked-out submodule revisions. The quant engineer owns [model math](../../engine.mjs) and [test fixtures](../../test.mjs). The frontend engineer owns [interface and reports](../../app.jsx), [styles](../../style.css) and [packaging](../../build.mjs). The validator owns independent replay. Release roles and dependencies are in [tasks](tasks.md).

## Reproduction and verification

From a clean checkout of the documentation revision or later, run

```sh
git submodule update --init --recursive
npm ci
npm run verify:pins
npm run spec:check
npm test
npm run build
git diff --exit-code -- dist/index.html
git hash-object dist/index.html
```

Run `npm run qa:spec0001` to execute the three browser checks in parallel after building. Use Python 3.12 with Playwright 1.62.0 and set CHROMIUM_PATH to the Chromium executable. Set PYTHON to select a specific interpreter. For the network isolation procedure see [T09](evidence/T09.md).

Open `dist/index.html`. Use Data guide to download the example. For T07, save the following as a temporary CSV and import it.

```csv
date,fund,yield,daily,weekly,wam,expense
2026-01-02,F1,1,60,80,20,0.1
2026-01-02,F2,2,30,80,20,0.2
```

The initial 30% cap is intentionally infeasible for two funds. Set cap to 100%, remove daily and expense from the score, select raw higher yield and retain the daily limit of 40%. Expect 33.33% F1 and 66.67% F2. Select MIP and set count to one. Expect 100% F1. Select QP, set daily floor to zero and λ to 2. Expect 62.50% F2. Raise the daily floor to 70% to trigger AC07.

For AC08 and AC09 import this second panel. Set the same raw higher yield LP, cap 100% and daily floor 40%. Select January 2. F2 remains at 2/3. The fixed target yield series is 4/3 then 5/3 percentage points. January 2 equal weight yields 1.5%, so the advantage is 16.67 bp. Reversing direction selects F1 alone. Restore higher yield before export. The January 3 outlier must be absent from the chart and JSON.

```csv
date,fund,yield,daily,weekly,wam,expense
2026-01-01,F1,0,60,80,20,0.1
2026-01-01,F2,2,30,80,20,0.2
2026-01-02,F1,1,60,80,20,0.1
2026-01-02,F2,2,30,80,20,0.2
2026-01-03,F1,1,60,80,20,0.1
2026-01-03,F2,100,30,80,20,0.2
```

For a history gap, remove F2 on January 1. The January 2 snapshot remains usable. A two-observation mean must fail for the incomplete window. For T08 also choose a nonfinal date in the example. Save all formats. In Node load the JSON as run, initialize HiGHS and call `solve(h, prepare(run.observations), run.config)`. Compare the recomputed objective with the export. Independently sum weight times score and subtract λ times HHI only for QP. Match by fund ID rather than row number. Delete working copies containing restricted data according to local policy.

## Evidence and limitations

| Check | Result at baseline |
| --- | --- |
| Model suite | 14 tests passed including incomplete history, no lookahead, infeasibility and analytical weights |
| Browser smoke | LP and QP rendered. MIP with rolling mean yield reached Optimal. |
| Build | Generated HTML Git blob `fdab84a1b2dbbe59c429b46cec3afb3d3d600f4c` |
| Dependencies | Both gitlinks and four referenced skill files verified |
| [T07](evidence/T07.md) | Import retention, infeasibility, attribution and historical views passed including the missing constituent case. |
| [T08](evidence/T08.md) | 18 downloads matched. Six solver replays reproduced the objectives exactly. |
| [T09](evidence/T09.md) | The recursive build reproduced the artifact. All three modes solved without external requests. |
| [T10](evidence/T10.md) | All ten criteria passed in the candidate rerun with 27 Node tests and three concurrent browser checks. No outstanding technical exceptions on the tested configuration. |

The history view applies fixed target weights. The input date is trusted and cannot establish publication provenance. Small weights can round to zero. The engine has no execution interface. The JSON export includes the underlying data through the selected date.

## Recovery and decisions

For an invalid import, confirm the prior source label and correct the CSV. For infeasibility, check capacity and floors before editing the mandate. For build drift, record Node and npm versions and compare the lockfile. Reproduce the original implementation in an isolated worktree with `git worktree add --detach ../CashAxis-baseline 6efe30665b66234a2e8c937431565246dde17f3a`. Use its tracked HTML for comparison. The original commit predates spec tooling. Restore a known accepted artifact if one exists, otherwise suspend use. Never reset shared history to recover a build.

Open decisions for the research lead include accepted input vendors, target browser and supported universe size. No benchmark or response-time guarantee has been approved.
