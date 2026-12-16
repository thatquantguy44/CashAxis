# 0006 · Multi-objective optimization and efficient frontier · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Compare yield against daily or weekly liquidity, WAM, maximum position and turnover under the current portfolio constraints. Validate the model before connecting React.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01 then T02 on the portfolio engine | research.test.mjs and scripts/qa_research.py | Complete |

## Dependencies and risks

Separate gross yield comparisons from penalized objectives. Do not join failed scenarios or loosen existing controls. Model owner investigates any mismatch against deterministic fixtures.

## Release and future scope

Sampled frontier only. Discrete solutions can jump between grid points. Revert the integrated change on regression.
