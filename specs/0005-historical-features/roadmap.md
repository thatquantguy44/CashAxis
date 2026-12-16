# 0005 · Historical features and point-in-time data · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Let analysts replay a fund universe and transform any numeric metric before composite scoring. Validate the model before connecting React.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01 then T02 on the portfolio engine | research.test.mjs and scripts/qa_research.py | Complete |

## Dependencies and risks

Reject duplicate versions, early publication and missing current observations. Never fill missing history from later rows. Model owner investigates any mismatch against deterministic fixtures.

## Release and future scope

Daily replay only. The input provider owns publication accuracy and calendar completeness. Revert the integrated change on regression.
