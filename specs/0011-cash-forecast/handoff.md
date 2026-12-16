# 0011 · Optional cash forecasting and multi-period liquidity · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Engineering owns M1 T01 on spec0011 from main 99dcde3. Refresh edition evidence after model verification.

## Environment and ownership

Node 24, npm ci and offline Chromium. Engineering owns engine.mjs and Forecast.jsx.

## Reproduction and verification

Run npm test, npm run build and npm run qa:portfolio. Compare the Friday case in forecast.test.mjs.

## Evidence and limitations

Synthetic research only. Common terms and fixed basket. Independent review pending.

## Recovery and decisions

Disable Forecast to return to the baseline. Check reserve dates and holiday delays before revising a failed plan.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Engineering to document fixed basket timing and refresh synthetic evidence including the full date field.
