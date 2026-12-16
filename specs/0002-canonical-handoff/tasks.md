# 0002 · Canonical handoff · Tasks

[Specification](spec.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Delivery state

Repository tooling. T01–T03 implemented. See the isolated Git tests in [handoff.test.mjs](../../scripts/handoff.test.mjs).

## Work breakdown

### M1 · Generate and protect the master

- [x] T01 [P1] · Maintainer · Generate ranked work and linked context from spec records. AC01.
- [x] T02 [P1] · Maintainer · After T01, install the staged-only pre-commit hook and protect edits. AC02.
- [x] T03 [P1] · Maintainer · After T02, wire tests, CI and agent instructions. AC03.

## Acceptance traceability

| Requirement | Acceptance | Tasks | Evidence or remaining check |
| --- | --- | --- | --- |
| R01, R02 | AC01 | T01 | Renderer tests |
| R03 | AC02 | T02 | Isolated commit tests |
| R04 | AC03 | T03 | Installation and drift tests |

## Definition of done

All three acceptance cases pass locally and the read-only check is part of GitHub Actions.
