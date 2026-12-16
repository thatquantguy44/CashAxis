# 0005 · Historical features and point-in-time data · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Let analysts replay a fund universe and transform any numeric metric before composite scoring.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Select released revisions and export replay inputs. |
| R02 | Expose rolling features and gap controls. |

## Data and interfaces

CSV date and fund identify the observation. Optional available_at is an ISO day or UTC timestamp with seconds. Default to observation day. revision defaults to zero. Use an inclusive UTC day cutoff. All metric values must be finite.

## Behavior and design

Select the highest released revision per key. Use observed sessions, strict complete windows by default, optional minimum coverage. Subtract a same-session benchmark before calculating features. Apply peer z-scoring last. For [1,3], population volatility is 1 and final historical z is 1.

## Controls and failure modes

Reject duplicate versions, early publication and missing current observations. Never fill missing history from later rows.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | A correction released on day three must leave day two unchanged. |
| AC02 | R02 | Check a two-point z-score of 1 and reject insufficient history. |

## Rollout and open decisions

Research terminal only. Model owner reviews synthetic acceptance results before merge. Daily replay only. The input provider owns publication accuracy and calendar completeness.
