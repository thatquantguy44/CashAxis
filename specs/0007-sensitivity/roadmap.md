# 0007 · Sensitivity, shadow prices and explainability · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Show analysts which constraints and factor contributions explain the allocation and the cost of tightening policy. Validate the model before connecting React.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01 then T02 on the portfolio engine | research.test.mjs and scripts/qa_research.py | Complete |

## Dependencies and risks

Suppress duals outside continuous LP. Show infeasible perturbations explicitly. Finite differences may cross basis changes. Model owner investigates any mismatch against deterministic fixtures.

## Release and future scope

Local prices can be nonunique at a kink. Re-solve for material moves. No execution or forecasts. Revert the integrated change on regression.
