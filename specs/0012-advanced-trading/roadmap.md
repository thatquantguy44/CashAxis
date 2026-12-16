# 0012 · Trading and cash raising · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Cash managers specify a cash need and eligible sources or direct gross trades, then inspect a proposed post-flow allocation. Test model, UI and cross-feature behavior.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01 then T02 on the portfolio engine | trading.test.mjs and scripts/qa_workflows.py | Complete |

## Dependencies and risks

Reject impossible instructions, unfunded settlements, unsupported integer requests and missing inputs. Validate actual legs and limits after the solve. Model owner investigates differences against synthetic fixtures.

## Release and future scope

Research simulation only. Settlement and liquidity inputs require operator verification. No order submission or calendar forecasting. Revert the integrated change on regression.
