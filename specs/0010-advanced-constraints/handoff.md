# 0010 · Advanced mandates and constraint diagnostics · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

Verified on spec0009-0010-0012. Maintainer to review for merge. See Spec 0008 for publication sign-off.

## Environment and ownership

Node 24, npm ci, Python Playwright and Chromium. Engineering owns implementation and technical validation.

## Reproduction and verification

Run npm test, npm run build and CHROMIUM_PATH=/path/to/chromium npm run qa:portfolio. Prove hierarchy membership and excluded weights and reject cyclic groups.

## Evidence and limitations

groups.test.mjs and diagnostics.test.mjs and scripts/qa_workflows.py. Economic comparisons require a feasible reference. Diagnostic results do not authorize a waiver.

## Recovery and decisions

Retain input evidence and revert the integrated change on regression. Reject cycles, unknown members and invalid rules. Do not apply diagnostic changes to live policy. Label approximations and unresolved failures.

Publication impact — White Paper, Business Guide, User Guide, Validation Report — Document membership, eligibility, diagnostic relaxations and their limits.
