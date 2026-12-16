# 0010 · Advanced mandates and constraint diagnostics · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Platform teams need explicit exposure and eligibility rules plus a diagnostic path when the portfolio is infeasible.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Constrain overlapping groups with conditional minimums, maximums and eligibility. |
| R02 | Diagnose interacting limits and evaluate policy changes. |

## Data and interfaces

Named groups cover fund families, issuers, sponsors, categories and nested sets of fund identifiers. A rule can combine membership with a snapshot filter. Weights are percentages, metric limits retain native units.

## Behavior and design

Resolve descendants once per fund, intersect eligibility and apply hard or penalized group limits. Two overlapping groups may both count a fund, but a parent never counts a member twice. Use separate feasibility solves to explain conflicts and estimate the relaxation and objective consequences.

## Controls and failure modes

Reject cycles, unknown members and invalid rules. Do not apply diagnostic changes to live policy. Label approximations and unresolved failures.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Prove hierarchy membership and excluded weights and reject cyclic groups. |
| AC02 | R02 | Diagnose a conflicting synthetic portfolio and verify the reported repair separately without mutating inputs. |

## Rollout and open decisions

Offline terminal and Node research API. Economic comparisons require a feasible reference. Diagnostic results do not authorize a waiver.
