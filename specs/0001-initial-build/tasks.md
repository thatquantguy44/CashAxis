# 0001 · CashAxis initial build · Tasks

[Specification](spec.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Delivery state

The baseline is implemented at `6efe306`. Checked items have code or test evidence. Unchecked items require recorded results before research acceptance. Roles indicate responsibility, not assigned individuals. Dependencies refer to tasks in this file.

## Work breakdown

### M1 · Data and scoring

- [x] T01 · Data engineer · No dependency · Implement CSV parsing, schema validation, unique fund/date keys and synthetic panel. See `prepare`, `demo` and `upload`. Duplicate and missing-value tests pass. See T07 for browser evidence.
- [x] T02 · Quant engineer · After T01 · Implement snapshot and complete trailing windows, signed raw and standardized contributions. Verify AC02 and AC03 using window math, no lookahead, missing window, expense direction, constant z-score and negative direction tests.

### M2 · Allocation

- [x] T03 · Quant engineer · After T02 · Formulate the LP, enforce date-specific limits, bound capital and check termination. AC04 and the solver portion of AC07 have analytical and infeasibility tests.
- [x] T04 · Quant engineer · After T03 · Implement binary position linkage, holding ceiling and convex concentration term. Verify AC05 and AC06 against the two MIP tests and QP interior optimum test.

### M3 · Analyst workflow

- [x] T05 · Frontend engineer · After T04 · Connect controls, inputs, proposal, attribution, history, diagnostics and failed-solve state in `app.jsx`. All three solver modes reached Optimal in the initial browser smoke check. T07 covers AC07 and AC08.
- [x] T06 · Frontend engineer · After T05 · Implement local exports, embedded solver and distributable HTML in `report` and `build.mjs`. Rebuilding reproduces the tracked HTML. T08 and T09 cover AC09 and AC10.

### M4 · Research acceptance

- [x] T07 [P1] · QA analyst · After T05 · Run AC01, AC07 and AC08 with the example CSV and two-fund fixture. Record date, configuration, expected and observed weights, benchmark, rejected import state and disabled exports in handoff. Include a missing historical constituent.
- [x] T08 [P1] · Model validator · After T06 · Run AC09 in LP, MIP and QP. Parse CSV and JSON, reconcile weights to 1e−6, compare HTML dollars to nearest dollar and reproduce objectives from exported inputs. Check a fund name with commas and HTML characters. Store synthetic evidence only.
- [x] T09 [P1] · Release engineer · After T06 · Complete AC10 from a recursive clone with the network disconnected after installation. Record browser version, artifact hash, all three outcomes and network log finding.
- [ ] T10 [P1] · Research lead · After T07–T09 · Review AC01–AC10 evidence and unresolved exceptions. Record disposition, reviewer, date and exact candidate commit in handoff. If a check fails, reopen the responsible task and repeat dependent checks.

## Acceptance traceability

| Requirement | Acceptance | Tasks | Evidence or remaining check |
| --- | --- | --- | --- |
| R01 | AC01 | T01, T07 | [Import retention passed](evidence/T07.md) |
| R02, R03 | AC02, AC03 | T02 | [Feature tests](../../test.mjs) |
| R04 | AC04 | T03 | LP binding floor |
| R05 | AC05, AC06 | T04 | MIP and QP analytical cases |
| R06 | AC07 | T03, T05, T07 | [Invalid inputs and clearing passed](evidence/T07.md) |
| R07 | AC08 | T05, T07 | [Series and score reconciliation passed](evidence/T07.md) |
| R08 | AC09 | T06, T08 | [All exports passed](evidence/T08.md) |
| R09 | AC10 | T06, T09, T10 | [Disconnected checks passed](evidence/T09.md) |

## Definition of done

T10 closes only when every acceptance row has reproducible evidence, exceptions have an explicit disposition, documentation matches the candidate and the rollback procedure is usable. A green automated test run alone leaves M4 open.
