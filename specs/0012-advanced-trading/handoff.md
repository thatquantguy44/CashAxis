# 0012 · Trading and cash raising · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Verified on spec0009-0010-0012. Maintainer to review for merge. See Spec 0008 for publication sign-off.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Engineering owns implementation and technical validation.

## Reproduction and verification

Run npm test, npm run build and CHROMIUM_PATH=/path/to/chromium npm run qa:portfolio. Verify a feasible discrete ticket, cost arithmetic and a rejected invalid combination.

## Evidence and limitations

trading.test.mjs and scripts/qa_workflows.py. Research simulation only. Settlement and liquidity inputs require operator verification. No order submission or calendar forecasting.

## Recovery and decisions

Retain input evidence and revert the integrated change on regression. Reject impossible instructions, unfunded settlements, unsupported integer requests and missing inputs. Validate actual legs and limits after the solve.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Edition 02 documents cash optimization, discrete trading, settlement, grouping and scenario replay. See [technical review](evidence/technical-review.md).
