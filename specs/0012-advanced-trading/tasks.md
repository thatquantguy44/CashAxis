# 0012 · Trading and cash raising · Tasks

[Specification](spec.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Delivery state

Verified on spec0009-0010-0012 · trading.test.mjs and scripts/qa_workflows.py

## Work breakdown

### M1 · Model and terminal

- [x] T01 [P1] · Engineering · 0003–0007 · Model fund costs, trade sizes, increments, share precision and locks · trading.test.mjs and scripts/qa_workflows.py · AC01
- [x] T02 [P1] · Engineering · T01 · Raise cash from a permitted subset and check settlement funding · trading.test.mjs and scripts/qa_workflows.py · AC02

## Acceptance traceability

| Requirement | Acceptance | Tasks | Evidence or remaining check |
| --- | --- | --- | --- |
| R01 | AC01 | T01 | trading.test.mjs and scripts/qa_workflows.py |
| R02 | AC02 | T02 | trading.test.mjs and scripts/qa_workflows.py |

## Definition of done

Model owner verifies numerical cases, offline controls, exports and regression suite. Record limitations in handoff.

Explain gross instructions, cash optimization, discrete trading and settlement controls. Refresh the four publications, claim ledger, images and PDFs.
