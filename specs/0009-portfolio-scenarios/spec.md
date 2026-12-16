# 0009 · Portfolio and scenario management · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Portfolio leads need comparable, replayable alternatives without a server. Retain separate versions for multiple accounts, mandate names and scenarios. Support local persistence only on request.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Version, duplicate and compare account scenarios. |
| R02 | Restore and reuse validated settings offline. |

## Data and interfaces

Use prepared fund data, configuration, account, mandate and name. Run identity covers effective inputs. A portable JSON record is distinct from an allocation report.

## Behavior and design

Capture dated observations, rerun imported configurations and compare A, B and the current allocation. Copy settings separately from a full restore. A higher daily floor can change weights while leaving the original version intact.

## Controls and failure modes

Never serialize future vintages. Reject invalid imports and preserve the live portfolio. A run identifier is for matching, not authentication.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | Save two distinct configurations and confirm the first is unchanged. |
| AC02 | R02 | Round-trip a saved configuration with consistent run identity and reject malformed input. |

## Rollout and open decisions

Offline terminal and Node research API. Local browser availability and storage capacity vary. Keep portable copies in an approved private location.
