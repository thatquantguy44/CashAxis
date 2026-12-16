# 0003 · Constraint engine and portfolio mandates · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Compile rules before solving and verify them after allocation. Development can proceed alongside turnover using separate variable names.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01, T02, T03 require the initial solver | Rule tests pass in all modes | Passed |
| M2 | T04 requires M1 and terminal integration | Browser workflow and exports | Passed in Chromium |

## Dependencies and risks

The quant engineer reconciles objective deductions. Analysts check selection changes on each cutoff. Investigate combined infeasibility by isolating rules on synthetic data.

## Release and future scope

Stop on a failed hard limit or inconsistent deduction. Keep taxonomies and joint conflict analysis outside this release.
