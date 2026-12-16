# 0010 · Advanced mandates and constraint diagnostics · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Platform teams need explicit exposure and eligibility rules plus a diagnostic path when the portfolio is infeasible. Test model, UI and cross-feature behavior.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01 then T02 on the portfolio engine | groups.test.mjs and diagnostics.test.mjs and scripts/qa_workflows.py | Complete |

## Dependencies and risks

Reject cycles, unknown members and invalid rules. Do not apply diagnostic changes to live policy. Label approximations and unresolved failures. Model owner investigates differences against synthetic fixtures.

## Release and future scope

Economic comparisons require a feasible reference. Diagnostic results do not authorize a waiver. Revert the integrated change on regression.
