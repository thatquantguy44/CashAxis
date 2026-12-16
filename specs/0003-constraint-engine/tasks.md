# 0003 · Constraint engine and portfolio mandates · Tasks

[Specification](spec.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Delivery state

Eight dedicated tests and eleven combined tests passed against the shared solver. See [handoff](handoff.md).

## Work breakdown

### M1 · Compile and evaluate

- [x] T01 [P1] · Quant engineer · Compile filtered hard limits and verify membership. AC01.
- [x] T02 [P1] · Quant engineer · After T01, add penalty variables and diagnostics. AC02.
- [x] T03 [P1] · Validator · After T02, exercise all modes and failure fixtures. AC03.

### M2 · Browser integration

- [x] T04 · QA engineer · After M1, Verify the conditional rule editor and exported mandate effects. AC04.

## Acceptance traceability

| Requirement | Acceptance | Tasks | Evidence or remaining check |
| --- | --- | --- | --- |
| R01 | AC01 | T01 | Hard and filtered rules |
| R02 | AC02 | T02 | Soft objective cases |
| R03 | AC03 | T03 | Invalid inputs and empty defaults |
| R04 | AC04 | T04 | [Offline browser check](../../scripts/qa_trading.py) |

## Definition of done

A validator runs the dedicated tests against the integrated solver and checks the reported values against the analytical fixtures.
