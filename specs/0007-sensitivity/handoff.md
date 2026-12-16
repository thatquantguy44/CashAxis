# 0007 · Sensitivity, shadow prices and explainability · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Verified on spec0005-0007. Maintainer to review for merge. No open implementation blockers.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Model owner maintains the offline terminal and Node API.

## Reproduction and verification

Run npm test, npm run build and python scripts/qa_research.py with CHROMIUM_PATH set. Compare the daily derivative against -1/30 and omit MIP prices.

## Evidence and limitations

research.test.mjs and scripts/qa_research.py. Local prices can be nonunique at a kink. Re-solve for material moves. No execution or forecasts.

## Recovery and decisions

Revert the branch change and rebuild dist/index.html. Suppress duals outside continuous LP. Show infeasible perturbations explicitly. Finite differences may cross basis changes.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Explain local prices, finite changes and unavailable duals.
