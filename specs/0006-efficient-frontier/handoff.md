# 0006 · Multi-objective optimization and efficient frontier · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Verified on spec0005-0007. Maintainer to review for merge. No open implementation blockers.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Model owner maintains the offline terminal and Node API.

## Reproduction and verification

Run npm test, npm run build and python scripts/qa_research.py with CHROMIUM_PATH set. Verify the 45 floor yields 1.5 and an impossible floor has no allocation.

## Evidence and limitations

research.test.mjs and scripts/qa_research.py. Sampled frontier only. Discrete solutions can jump between grid points.

## Recovery and decisions

Revert the branch change and rebuild dist/index.html. Separate gross yield comparisons from penalized objectives. Do not join failed scenarios or loosen existing controls.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Document gross and penalized objectives, sampled efficiency and two-pass selection.
