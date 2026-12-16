# 0008 · White Paper, Business Guide, How-To User Guide and Model Validation and Governance Report · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

The confirmed target audiences for the four publications are **cash managers, platform teams, and validators**.

Position CashAxis as an **institutional support platform** for portfolio construction and decision support. CashAxis does not execute trades or certify regulatory compliance. Use this positioning consistently across all four publications.

Publish four separately usable Markdown documents under docs/model/ with a shared evidence ledger. The first editions are available in the [publication index](../../docs/model/README.md). The reference is the [tested build](https://github.com/thatquantguy44/CashAxis/tree/f604978a8e4e7f20f9c85b1d5af76f0ea330c1ea) and its [synthetic browser capture](evidence/instance.json). The publications, validation cases and workflow changes preserve that application build. No live data, performance claims, trading authorization or regulatory certification.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Each quantitative, operational and UI claim has a stable claim ID, document and section, claim text, type, immutable commit path and symbol or control, input or test, expected result with units and tolerance, observed evidence, owner and review date. |
| R02 | White-Paper.md uses graduate-level mathematical rigor and enables an independent validator to derive the transformation order, solver formulations and local prices and reproduce the cases below. |
| R03 | Business-Guide.md provides business-oriented interpretation and enables a cash manager to compare allocations, challenge assumptions and record proceed, revise or escalate decisions. |
| R04 | How-To.md provides step-by-step procedural instructions for cash managers and platform teams from offline startup to validated export and recovery with exact visible labels. |
| R05 | Independent readers challenge claims against code and the pinned application before release. Recheck on model, UI, dependency, fixture or artifact changes. |
| R06 | Model-Validation-and-Governance.md independently assesses replication, numerical stability, boundary conditions, model risk, known limitations and change management. |
| R07 | Every publication identifies its model version, Git commit, application checksum and validation date. Assess publication impact on every spec and runtime change. |

## Data and interfaces

The ledger lives in docs/model/claims.csv. Derivations require source and numerical evidence. UI statements require a control and observed browser result. Label discretionary policy as a recommendation with an owner. Cite external definitions separately with primary sources, versions and access dates. Treat disagreements between source, tests and observed behavior as release blockers. Historical specs explain intent only.

| Evidence | Authoritative anchors at the reference commit | Reader check |
| --- | --- | --- |
| E01 | engine.mjs prepare, asOf, feature, score and research.test.mjs | Replay a delayed revision, gap and benchmark. Explain panel dates, availability, missing sessions, peer dispersion and signs. |
| E02 | engine.mjs solve, mandates.mjs mandates, turnover.mjs turnover and combined.test.mjs | Reconcile hard limits, soft slack, capital, gross sales, repurchases and score deductions. |
| E03 | research.mjs sweep, classify, lexicographic, sensitivity and explain, plus research.test.mjs | Compare achieved points, yield budgets, slopes and local units. |
| E04 | app.jsx App and report, Research.jsx, MandatePanel.jsx, TradePanel.jsx and scripts/qa_*.py | Replay the packaged HTML offline. Compare actual controls, errors, exports and observed weights. |

## Behavior and design

### White Paper

Defer empirical research on historical market data and investment backtests to a future edition. Validate the mathematics and implementation with analytical cases and reproducible synthetic examples. Use synthetic time series to illustrate rolling features and point-in-time controls. These examples establish no evidence of investment performance.

1. Define the universe, availability cutoff, panel and field dictionary. Derive rolling, EWMA, percentile, persistence and spread features with missingness and constant-series cases.
2. Show weighted score, objective sign, bounds, mandates, cash-flow equations, turnover denominator, trade penalty, MIP links and QP concentration. Highlight net yield and possible duplicate fee preference.
3. Derive the sampled frontier, dominance, two-pass floor, LP price scaling and finite perturbations. Contrast simple analytical cases with the actual demo. Include tolerances, failure states, unsupported MIQP, sampling limitations and reproducibility appendix.

### Business Guide

1. Assign input checks to the analyst, mandate sign-off to the portfolio lead and exceptions to independent risk review as a proposed process. Separate hard policy from preferences.
2. Compare the opening, equal, baseline and scenario portfolios where available. Explain cash withdrawal versus reinvestment, liquidity headroom, concentration, yield concessions, turnover and cost. Require escalation for incomplete universes, infeasibility or unapproved breaches.
3. Provide a decision record with cutoff, source, scenario, assumptions, changes, unmodeled risks, reviewer and attached exports. Explain why simulated yields do not establish realized returns.

### How-To User Guide

1. Open the checksum-verified HTML offline, load the demo, import a dated CSV, choose As of, set direction and scale, use a benchmark and rolling window, repair a gap and verify Attribution.
2. Set Mandates, compare LP, MIP and QP, enter Trading holdings and NAV, exercise a partial dollar and share sale, withdrawal and full reinvestment. Check gross legs before interpreting net weights.
3. Use Frontier, select a point, compare two passes and run Sensitivity. Distinguish baseline HTML, JSON and CSV from Research JSON and Frontier CSV. Recover from oversales, infeasible limits and missing data. Include annotated screenshots, expected output and reset instructions for each walkthrough.

For steps 1–3 store annotated, synthetic-only PNGs with alt text at docs/model/assets/01-attribution.png (gap repaired with the panel in scripts/qa_ui.py), docs/model/assets/02-trading.png (full reinvestment fixture in scripts/qa_trading.py) and docs/model/assets/03-frontier.png (first point of the shared example). Record fixture, viewport, revision and checksum in the ledger for each.

### Model Validation and Governance Report

A validator derives synthetic reference results independently, compares observed values to stated tolerances, tests sensitivity and boundary failures, and records unresolved limitations. Include evidence owners, change triggers, escalation and release decisions. Distinguish technical replication from institutional approval. Exclude historical performance research.

### Shared example

Open the pinned HTML in a fresh offline browser. Keep Synthetic, 2026-12-15, LP and USD 100 million. The default composite produces 4.1558% yield and 43.376% daily liquidity. The Gross yield option maximizes the supplied seven-day net yield, omitting soft rules and setting trade cost weight to zero. Fund fees stay embedded. Run Frontier with gross yield at a 40% daily floor. The first point yields 4.18133758%. The objective changed. This difference is not realized alpha. In Sensitivity raise the baseline daily liquidity floor from 40% to 41% and re-solve. Slack of 3.376 percentage points explains the zero score change. Use the binding two-fund fixture separately for a nonzero price.

## Controls and failure modes

Use synthetic exports only. Pin the delivered HTML SHA-256 and commit alongside each example. Compare unrounded values within 0.000001 in native units, exact labels and statuses, and show rounding explicitly. Compare feasibility and objective for nonunique solutions. Fail publication on missing evidence, changed checksum, contradictory instructions or unsupported assurances. Never substitute a projected roadmap feature for a shipped control.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Audit all claims in both directions. No orphan claims, inaccessible anchors or unclassified policy statements. |
| AC02 | R02 | Independent reviewer checks notation, assumptions and derivations at graduate level, reproduces the demo and derives yield 1.5% and slope −1/30 yield percentage points per percentage point of daily liquidity at 45% in the two-fund raw-yield LP (research.test.mjs, LP sensitivity and objective bridge). Reconcile MIP and QP objectives and verify that neither displays duals. Confirm that all data examples are labeled synthetic and that the paper contains no historical empirical findings or backtests. |
| AC03 | R03 | Cash manager explains in business terms the two yields, zero local change and the infeasible solver status at the 65% daily floor under these synthetic LP constraints. Record one escalation and one accepted simulation. |
| AC04 | R04 | A fresh reader follows the numbered instructions and completes each workflow offline without verbal help, reproduces the shared example and baseline JSON replay in Node per handoff and recovers from each failure. |
| AC05 | R05 | Independently review all four drafts and the ledger. Detect a deliberately stale label and altered number in a disposable copy. Resolve material findings before release. |
| AC06 | R06 | Compare independent LP, MIP and QP solutions, stability checks and infeasible cases with the reference engine. Record residual risks and revalidation triggers. |
| AC07 | R07 | Verify publication metadata, Markdown and PDF parity, screenshot provenance and staged impact checks. |

## Rollout and open decisions

Release the four reviewed documents and ledger together in the model PR for review. The model owner signs technical evidence, the portfolio lead approves decision language and an operator validates usability. The validation lead records an independent assessment. Markdown is canonical. Ship professionally typeset PDF editions and embedded application screenshots. External distribution requires a separate decision.
