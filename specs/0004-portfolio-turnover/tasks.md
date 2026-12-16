# 0004 · Holdings, turnover and transaction costs · Tasks

[Specification](spec.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Delivery state

The opt-in model passed its 14 tests and 11 cross-feature tests on the combined branch.

## Work breakdown

### M1 · Snapshot, allocation and costs

- [x] T01 [P1] · Quant engineer · Check dated holdings, identifiers and signed capital flow. AC01.
- [x] T02 [P1] · Quant engineer · After T01 add turnover constraints and trade validation. AC02.
- [x] T03 [P1] · Quant engineer · After T02 verify asymmetric costs and objective reconciliation. AC03.
- [x] T04 [P1] · Quant engineer · After T03 reconcile sales, lock restrictions, share counts and gross repurchases. AC04.

### M2 · Browser integration

- [x] T05 · QA engineer · After M1, Validate holdings imports, portfolio withdrawals, trade tickets, costs and reports. AC05.

## Acceptance traceability

| Requirement | Acceptance | Tasks | Evidence or remaining check |
| --- | --- | --- | --- |
| R01 | AC01 | T01 | Input validation in [tests](../../turnover.test.mjs) |
| R02 | AC02 | T02 | All-mode cap and flow fixtures |
| R03 | AC03 | T03 | Cost arithmetic and switching cases |
| R04 | AC04 | T04 | NAV, size, lock and reinvestment cases |
| R05 | AC05 | T05 | [Offline browser check](../../scripts/qa_trading.py) |

## Definition of done

Model acceptance requires passing all fixtures with the integrated solver. Escalate objective drift or unreconciled trades to the quant engineer.
