# 0005 · Historical features and point-in-time data · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Verified on spec0005-0007. Maintainer to review for merge. No open implementation blockers.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Model owner maintains the offline terminal and Node API.

## Reproduction and verification

Run npm test, npm run build and python scripts/qa_research.py with CHROMIUM_PATH set. A correction released on day three must leave day two unchanged.

## Evidence and limitations

research.test.mjs and scripts/qa_research.py. Daily replay only. The input provider owns publication accuracy and calendar completeness.

## Recovery and decisions

Revert the branch change and rebuild dist/index.html. Reject duplicate versions, early publication and missing current observations. Never fill missing history from later rows.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Explain as-of membership, revisions and rolling transformations.
