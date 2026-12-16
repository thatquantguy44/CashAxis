# 0011 · Optional cash forecasting and multi-period liquidity · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

M1 complete on spec0011 at model 780e9a2. Release reviewers own the next action under Spec 0008 publication sign-off.

## Environment and ownership

Node 24, npm ci and offline Chromium. Engineering owns engine.mjs and Forecast.jsx.

## Reproduction and verification

Run npm test, npm run build and npm run qa:portfolio. Compare the Friday case in forecast.test.mjs.

## Evidence and limitations

Synthetic research only. Common terms and fixed basket. See [technical review](evidence/technical-review.md) and [replay](evidence/replay.md). Human sign-off pending.

## Recovery and decisions

Disable Forecast to return to the baseline. Check reserve dates and holiday delays before revising a failed plan.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Edition 03 documents the fixed basket LP and timing limits with a new synthetic capture and replay.
