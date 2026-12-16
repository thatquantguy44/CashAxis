# 0003 · Constraint engine and portfolio mandates · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

M1 and M2 passed on the shared branch based on 98e285d. For future rule changes, the quant engineer should rerun the dedicated tests and the combined turnover cases.

## Environment and ownership

Node 24 and npm with the existing pinned HiGHS solver. The compiler receives rows in original solver order. Run evaluation after weights are assigned and before sorting.

## Reproduction and verification

Run `npm ci` and `node --test mandates.test.mjs`. Compare raw yields 1 and 2 under a 40% high-fund cap and a soft version at 0.005 per point.

## Evidence and limitations

On December 15, 2026, Node 24 ran `node --test mandates.test.mjs combined.test.mjs`. All 19 cases passed. At the hard ceiling, B held 40% in all modes. With the 0.005 soft price, B reached 100% in LP and MIP and 56.25% in QP with λ = 2. Raising the price to 0.02 restored 40% in LP and MIP. Hard conflicts and failed membership were rejected. A selected field measures portfolio contribution. A selected exposure measures percentage points.

On December 15, 2026 the [combined browser test](../../scripts/qa_trading.py) passed in offline Chromium 158.0.8127.0 on Linux. Run `npm run build` then `npm run qa:portfolio` with the Python Playwright setup in the [README](../../README.md). The test used five synthetic positions, verified a fractional sale, withdrawal, all three reinvestment modes, report downloads and a conditional hard and soft mandate. The QP regression test also covers a one-cent sale on a USD 100 million book. These checks do not authorize execution or establish suitability for live accounts.

## Recovery and decisions

For a synthetic baseline replay set rules to an empty array. Preserve the original scenario. Review any mandate change with its owner before using new results.
