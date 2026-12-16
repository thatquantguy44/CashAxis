# 0002 · Canonical handoff · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

An incoming contributor needs one current starting point across the repository. Generate root HANDOFF.md from tracked spec records. Preserve human control of priority, blockers and next actions. No external service, market data or solver changes.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Rank open tasks by explicit priority, then spec and task. Separate blocked items and omit completed items. |
| R02 | Include current context and links per open package and recognize closed packages. |
| R03 | Refresh the master from staged records during commit without staging source edits or discarding manual edits. |
| R04 | Give agents a repeatable setup and check the result in tests and CI even without local hooks. |

## Data and interfaces

Use the four-document contract. After an unchecked task ID, optionally put [P0] through [P3] and then [blocked]. Default P2. Authors describe owner, dependencies and blocker in task text. The handoff's current-state section supplies human context. Use inline links relative to the spec directory.

## Behavior and design

Produce deterministic Markdown without a wall clock or self-referential commit SHA. Use the first unblocked item as the next action. Include a fingerprint of the input records so evidence-only changes also refresh the master. Git history preserves earlier versions.

## Controls and failure modes

Validate the package contract before rendering. Reject malformed priority tags, stale generated output in check mode and conflicting manual master edits in the hook. Leave existing custom hooks in place. Never execute staged scripts as part of reading the index.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01, R02 | Mix ranked, blocked and checked tasks across packages. Confirm queue order, context links, closure and an empty queue. |
| AC02 | R03 | Stage one edit and leave another unstaged. Commit only the first and verify matching generated content. Protect a manual master change. |
| AC03 | R04 | Check a stale file and expect failure. Refresh twice and require identical bytes. Confirm installation respects existing hooks. |

## Rollout and open decisions

Install per clone. Run validation on pull requests and main pushes. Repository administrators decide whether to require the status check for merges.
