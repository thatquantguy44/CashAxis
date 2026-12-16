# 0012 · Trading and cash raising · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Cash managers specify a cash need and eligible sources or direct gross trades, then inspect a proposed post-flow allocation.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Model fund costs, trade sizes, increments, share precision and locks. |
| R02 | Raise cash from a permitted subset and check settlement funding. |

## Data and interfaces

Use opening USD positions, NAV, signed flow, selected names, fund-specific fees in bp and dated or relative settlement controls. Ticket sizes and share precision require discrete optimization where active.

## Behavior and design

Combine locks and directed sales with fund-level rules and settlement funding. For a pure USD 100 withdrawal from USD 1,000, the final invested balance is USD 900. Gross sales less purchases must equal USD 100. External fees remain separate.

## Controls and failure modes

Reject impossible instructions, unfunded settlements, unsupported integer requests and missing inputs. Validate actual legs and limits after the solve.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Verify a feasible discrete ticket, cost arithmetic and a rejected invalid combination. |
| AC02 | R02 | Reconcile cash and remaining holdings after a withdrawal and reject an unavailable funding source. |

## Rollout and open decisions

Offline terminal and Node research API. Research simulation only. Settlement and liquidity inputs require operator verification. No order submission or calendar forecasting.
