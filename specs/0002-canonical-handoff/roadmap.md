# 0002 · Canonical handoff · Roadmap

[Specification](spec.md) · [Tasks](tasks.md) · [Handoff](handoff.md)

## Outcome and sequencing

Make priority changes visible at commit time and independently detectable in CI.

## Milestones

| ID | Work and dependencies | Exit evidence | State |
| --- | --- | --- | --- |
| M1 | T01, T02, T03 in order | Isolated Git tests and clean regeneration | Complete |

## Dependencies and risks

Node 24 and Git are sufficient. Existing hooks may conflict. Preserve the existing path and document how maintainers can chain the command.

## Release and future scope

Ship the hook, CLI, agent contract and CI together. Remote reminders and issue synchronization are outside this change.
