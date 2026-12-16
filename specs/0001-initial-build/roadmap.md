# 0001 · CashAxis initial build · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Deliver a reproducible research decision for one date. Establish the scoring and constraint semantics before judging allocation quality. Run browser, export and offline checks in parallel once the candidate exists. Progress is measured by exit criteria, with no assumed delivery dates.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01, T02 · Validate data and derive signals | Duplicate rows fail, future outliers do not leak and signed factor math reconciles | Implemented |
| M2 | T03, T04 · Requires M1 | Analytical LP, MIP and QP cases pass, infeasible inputs produce no solution | Implemented |
| M3 | T05, T06 · Requires M2 | One build connects the three modes to the terminal, reports and fixed-weight history | Implemented |
| M4 | T07, T08, T09, T10 · Requires M3 | All ten acceptance criteria have evidence and a research release decision is recorded | [Passed for synthetic research](evidence/T10.md) |

## Dependencies and risks

| Dependency or risk | Detection | Response |
| --- | --- | --- |
| Incorrect point-in-time feed | Compare a historical snapshot against its original publication | Quarantine revised data until vintage semantics are documented |
| Raw scaling or double weighting costs | Review signed contributions and rerun without expense | Analyst decides on units and economic intent before accepting the mix |
| Infeasible mandate | Check capacity, weighted floors, maturity and minimum holding jointly | Preserve limits and explain conflict. Analyst changes the scenario. |
| Ties or solver drift | Compare objective and constraints against analytical cases | Investigate discrepancies before revising fixtures or pins |
| Browser stall or blocked WebAssembly | Record startup and solve behavior on target workstation | Hold rollout for that environment and retain prior working build |

## Release and future scope

Start with synthetic examples. Progress to analyst testing on approved local data after M4. Keep the pinned source revision and offline artifact together. Stop rollout on any leakage, invalid allocation, unreconciled export or unexpected transmission.

Future candidates in suggested order follow. Each requires a separate numbered package and explicit scope before implementation.

1. Current positions and turnover. Define the holdings snapshot, cash movements, trade costs and baseline before calculating trade deltas.
2. Sponsor exposure and redemption scenarios. Obtain share-class mappings, settlement conventions and stress assumptions before aggregating concentration or available cash.
3. Yield and liquidity frontier. Hold the universe and as-of data fixed, sweep one limit and identify infeasible points.
4. Walk-forward evaluation. Require timestamped vintages, rebalance rules and realized cash flows before reporting performance.
