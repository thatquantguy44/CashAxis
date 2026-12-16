# 0004 · Holdings, turnover and transaction costs · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Validate the portfolio before adding trade variables. Reconcile model outputs independently of auxiliary variables.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01, T02, T03, T04 depend on the shared solver interface | Analytical examples and failure tests | Verified in Node |
| M2 | T05 requires M1 and terminal integration | Browser workflow and exports | Passed in Chromium |

## Dependencies and risks

A stale snapshot changes recommended trades. The analyst must verify inventory and its date. A miscalibrated cost weight can dominate scoring. Compare with zero penalty and inspect absolute USD costs before accepting results.

## Release and future scope

Start with synthetic positions. Stop on a capital mismatch, future input or invalid target. Evaluate separate rates per fund and transaction lots in a later specification.
