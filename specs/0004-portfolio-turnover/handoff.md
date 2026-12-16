# 0004 · Holdings, turnover and transaction costs · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Baseline 98e285d. The quant engineer completed T01–T05 with synthetic inputs. Recheck the joint mandate and turnover scenarios after any solver formulation change.

## Environment and ownership

Use Node 24 and npm ci. The quant engineer owns [turnover.mjs](../../turnover.mjs). The engine integrates linear terms and calls evaluate before sorting the solution.

## Reproduction and verification

Run `node --test turnover.test.mjs` from the root. The two-fund fixture starts at USD 100 in F1. Check a 25% cap permits USD 25 in F2, and that a USD 20 subscription can enter F2 under a zero cap.

## Evidence and limitations

On December 15, 2026 the 14 tests in [turnover.test.mjs](../../turnover.test.mjs) and 11 tests in [combined.test.mjs](../../combined.test.mjs) passed with Node 24 and HiGHS. The USD 25 switch cost USD 0.075 in all three modes. A USD 100 liquidation and full reinvestment cost USD 0.30 and counted both gross legs. Selling 10.25 shares at USD 2 and withdrawing USD 20.50 consumed zero turnover. The independent checks rejected a fabricated breach of both the turnover cap and the sales lock. Synthetic amounts are unrounded. A cost-weight choice depends on the units and scale of the composite score.

On December 15, 2026 the [combined browser test](../../scripts/qa_trading.py) passed in offline Chromium 158.0.8127.0 on Linux. Run `npm run build` then `npm run qa:portfolio` with the Python Playwright setup in the [README](../../README.md). The test used five synthetic positions, verified a fractional sale, withdrawal, all three reinvestment modes, report downloads and a conditional hard and soft mandate. The QP regression test also covers a one-cent sale on a USD 100 million book. These checks do not authorize execution or establish suitability for live accounts.

## Recovery and decisions

For a failed capital check, reconcile the holdings and cash flow to the target amount. Compare to a separate greenfield scenario by omitting rebalance. Retain the original scenario for review.
