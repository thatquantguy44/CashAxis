# 0006 · Multi-objective optimization and efficient frontier · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Compare yield against daily or weekly liquidity, WAM, maximum position and turnover under the current portfolio constraints.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Sweep and compare achieved alternatives. |
| R02 | Implement two-pass selection and interactive comparison. |

## Data and interfaces

Use percentage points, WAM days and a bounded grid of limits. Opening weights use pre-flow holdings. Return each solved allocation or a diagnostic.

## Behavior and design

Tighten one constraint per run, retain the other hard limits and flag nondominated achieved results. For two funds yielding 2 and 1 with daily liquidity 30 and 60, a floor of 45 gives 1.5. Allow a second solve to maximize liquidity within a yield budget.

## Controls and failure modes

Separate gross yield comparisons from penalized objectives. Do not join failed scenarios or loosen existing controls.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Verify the 45 floor yields 1.5 and an impossible floor has no allocation. |
| AC02 | R02 | A 10 bp yield concession from 2 permits 33 daily liquidity. |

## Rollout and open decisions

Research terminal only. Model owner reviews synthetic acceptance results before merge. Sampled frontier only. Discrete solutions can jump between grid points.
