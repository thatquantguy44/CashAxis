# CashAxis · Master handoff

Generated from [spec records](specs/README.md). Edit the source tasks and handoffs. Run `npm run handoff:sync` to refresh.

## Next action

**P1** [0001/T07](specs/0001-initial-build/tasks.md) · QA analyst · After T05 · Run AC01, AC07 and AC08 with the example CSV and two-fund fixture. Record date, configuration, expected and observed weights, benchmark, rejected import state and disabled exports in handoff. Include a missing historical constituent.

## Open priorities

- **P1** [0001/T07](specs/0001-initial-build/tasks.md) · QA analyst · After T05 · Run AC01, AC07 and AC08 with the example CSV and two-fund fixture. Record date, configuration, expected and observed weights, benchmark, rejected import state and disabled exports in handoff. Include a missing historical constituent.
- **P1** [0001/T08](specs/0001-initial-build/tasks.md) · Model validator · After T06 · Run AC09 in LP, MIP and QP. Parse CSV and JSON, reconcile weights to 1e−6, compare HTML dollars to nearest dollar and reproduce objectives from exported inputs. Check a fund name with commas and HTML characters. Store synthetic evidence only.
- **P1** [0001/T09](specs/0001-initial-build/tasks.md) · Release engineer · After T06 · Complete AC10 from a recursive clone with the network disconnected after installation. Record browser version, artifact hash, all three outcomes and network log finding.

## Blocked

- **P1** [0001/T10](specs/0001-initial-build/tasks.md) · Research lead · After T07–T09 · Review AC01–AC10 evidence and unresolved exceptions. Record disposition, reviewer, date and exact candidate commit in handoff. If a check fails, reopen the responsible task and repeat dependent checks.

## Active handoffs

### [0001 · CashAxis initial build](specs/0001-initial-build/spec.md)

The research implementation is on [main at 6efe306](https://github.com/thatquantguy44/CashAxis/tree/6efe30665b66234a2e8c937431565246dde17f3a). M1–M3 are implemented. M4 is open. Start T07 with the [two-fund fixture](specs/0001-initial-build/handoff.md#reproduction-and-verification). T08 and T09 can run alongside it. No production use or analyst acceptance has been recorded.

[Handoff](specs/0001-initial-build/handoff.md) · [Tasks](specs/0001-initial-build/tasks.md) · [Roadmap](specs/0001-initial-build/roadmap.md)

## Completed packages

- [0002 · Canonical handoff](specs/0002-canonical-handoff/spec.md) · [Handoff](specs/0002-canonical-handoff/handoff.md)

Source fingerprint `844ada2c85cdf442` · See [commit history](https://github.com/thatquantguy44/CashAxis/commits/main/HANDOFF.md) for changes.
