# 0008 · White Paper, Business Guide, How-To User Guide and Model Validation and Governance Report · Tasks

[Specification](spec.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Delivery state

Present CashAxis as an institutional support platform. Write for cash managers, platform teams, and validators. Four Markdown drafts and matching PDFs are ready for review. See [technical findings](evidence/publication-review.md).

## Work breakdown

### M1 · Source inventory

- [x] T01 [P1] · Model owner inventories claims, pins inputs and records the reference run in claims.csv. AC01

### M2 · Parallel writing

- [x] T02 [P1] · Quant author after T01 writes graduate-level mathematical derivations for White-Paper.md, checks E01–E03 with synthetic examples and excludes historical empirical research and backtests. AC02
- [x] T03 [P1] · Portfolio lead after T01 writes business interpretations for Business-Guide.md and decision examples. AC03
- [x] T04 [P1] · Product author after T01 writes step-by-step instructions for How-To.md and records E04 walkthrough evidence. AC04

- [x] T06 [P1] · Validation author after T01 prepares the standalone Model Validation and Governance Report with independent evidence. AC06
- [x] T07 [P1] · Engineering integrates publication impact checks and renders versioned PDFs from the four drafts. AC07

### M3 · Independent validation

- [ ] T05 [P1] · Release reviewers complete the unaided operator walkthrough and record model, validation and portfolio owner decisions on the four drafts. AC05

## Acceptance traceability

| Requirement | Acceptance | Tasks | Evidence or remaining check |
| --- | --- | --- | --- |
| R01 | AC01 | T01 | docs/model/claims.csv and ledger review |
| R02 | AC02 | T02 | White-Paper.md and analytical checks |
| R03 | AC03 | T03 | Business-Guide.md B02 and B03 |
| R04 | AC04 | T04 | How-To.md U01–U11 and eight screenshots. Independent operator sign-off in T05. |
| R05 | AC05 | T05 | Technical review complete. Release approval outstanding. |
| R06 | AC06 | T06 | Replication and validation report |
| R07 | AC07 | T07 | Lifecycle tests and PDF review |

## Definition of done

All four documents pass independent replay and claim audit. Owners resolve discrepancies before merge and record the exact release commit.
