# 0008 · White Paper, Business Guide, How-To User Guide and Model Validation and Governance Report · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

CashAxis is an institutional support platform. The confirmed audiences are cash managers, platform teams, and validators. The White Paper requires graduate-level mathematical rigor, the Business Guide focuses on business interpretation, and the User Guide gives step-by-step instructions. The first White Paper defers historical empirical research and backtesting. Four updated [review editions](../../docs/model/README.md) are ready. T05 remains open for an unaided operator walkthrough and accountable owner review before release.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Model owner maintains source references. The portfolio lead and product author own business and operator examples.

## Reproduction and verification

For the current second edition use the [integrated review](../0012-advanced-trading/evidence/technical-review.md) and [replay](../0012-advanced-trading/evidence/replay.md). The original first-edition instructions below use a separate checkout. GitHub access to CashAxis is required.

```sh
git clone https://github.com/thatquantguy44/CashAxis.git CashAxis-reference
cd CashAxis-reference
git checkout --detach f604978a8e4e7f20f9c85b1d5af76f0ea330c1ea
sha256sum dist/index.html
npm ci
npm test
CHROMIUM_PATH=/path/to/chromium npm run qa:portfolio
```

Compare the original HTML checksum to [instance.json](evidence/instance.json) before any rebuild. The offline interface accepts CSV. To reproduce a header JSON download use the Node replay in scripts/qa_exports.py. Pass the exported observations to prepare and the exported config to solve with initialized HiGHS. Compare objective and weights by fund within 0.000001. The capture lacks observations and cannot substitute for a baseline export.

In a fresh offline session choose Frontier, Run frontier and Research JSON. Then choose Sensitivity, Re-solve and Research JSON again. Compare as follows.

| Browser source | Capture field |
| --- | --- |
| First export base.config, base.objective, base.metrics | config, objective, metrics |
| First export base.rows with weight above zero | positions by fund and weight, treating omitted funds as zero |
| First export opts and points excluding nested result | grid and points by limit |
| Second export check | check |

[Node cross-check](evidence/replay.md) independently reconciles these results using the synthetic generator. See the [independent review](evidence/implementation_readiness_report.md).

## Evidence and limitations

The reference passed 68 Node tests and five offline suites. The capture is an extract from two demo exports. It contains no private positions. The [technical review](evidence/publication-review.md) covers the drafts and evidence ledger. Formal release decisions remain open.

## Recovery and decisions

If the checksum or results differ, retrieve the pinned HTML and rerun. The model owner resolves drift before rebaselining. Hold publication on unexplained differences.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Establish the four versioned publications and require review with future engineering changes.
