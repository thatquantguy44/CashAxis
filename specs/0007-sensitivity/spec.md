# 0007 · Sensitivity, shadow prices and explainability · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Show analysts which constraints and factor contributions explain the allocation and the cost of tightening policy.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Identify binding rules and LP shadow values. |
| R02 | Explain net objective and re-solve changes. |

## Data and interfaces

Use the selected solve, native rule units and net objective score. Return LP derivatives and re-solved scenario deltas separately.

## Behavior and design

Negate HiGHS minimization duals for maximized net score. For a liquidity floor of 45 and yield of 1.5 in the two-fund case, raising the floor by 1 costs 1/30 yield points.

## Controls and failure modes

Suppress duals outside continuous LP. Show infeasible perturbations explicitly. Finite differences may cross basis changes.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Compare the daily derivative against -1/30 and omit MIP prices. |
| AC02 | R02 | Reconcile contribution totals and reject an impossible tightening. |

## Rollout and open decisions

Research terminal only. Model owner reviews synthetic acceptance results before merge. Local prices can be nonunique at a kink. Re-solve for material moves. No execution or forecasts.
