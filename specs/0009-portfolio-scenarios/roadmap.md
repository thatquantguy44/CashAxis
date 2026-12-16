# 0009 · Portfolio and scenario management · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Portfolio leads need comparable, replayable alternatives without a server. Retain separate versions for multiple accounts, mandate names and scenarios. Support local persistence only on request. Test model, UI and cross-feature behavior.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01 then T02 on the portfolio engine | scenarios.test.mjs and scripts/qa_workflows.py | Complete |

## Dependencies and risks

Never serialize future vintages. Reject invalid imports and preserve the live portfolio. A run identifier is for matching, not authentication. Model owner investigates differences against synthetic fixtures.

## Release and future scope

Local browser availability and storage capacity vary. Keep portable copies in an approved private location. Revert the integrated change on regression.
