# 0009 · Portfolio and scenario management · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Verified on spec0009-0010-0012. Maintainer to review for merge. See Spec 0008 for publication sign-off.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Engineering owns implementation and technical validation.

## Reproduction and verification

Run npm test, npm run build and CHROMIUM_PATH=/path/to/chromium npm run qa:portfolio. Save two distinct configurations and confirm the first is unchanged.

## Evidence and limitations

scenarios.test.mjs and scripts/qa_workflows.py. Local browser availability and storage capacity vary. Keep portable copies in an approved private location.

## Recovery and decisions

Retain input evidence and revert the integrated change on regression. Never serialize future vintages. Reject invalid imports and preserve the live portfolio. A run identifier is for matching, not authentication.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Describe local storage, versioning, replay and comparisons.
