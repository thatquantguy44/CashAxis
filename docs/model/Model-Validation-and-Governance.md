# Model Validation and Governance Report

**Review edition 03 · CashAxis model 0009–0012 · Technical validation 2026-12-16**

Model revision [780e9a263d366ce1fc04c20370b645302f7d29f3](https://github.com/thatquantguy44/CashAxis/tree/780e9a263d366ce1fc04c20370b645302f7d29f3)

Offline HTML SHA-256 `86a0ddaab5744a872bab11d17ab827b5dcac0578a515535659720d2b9d46ee9e`

[Claims ledger](claims.csv) · [Publication index](README.md)

**Technical assessment for review.** The reference implementation reproduced the analytical solutions below. This report separates the checks performed from the decisions an institution must make before relying on a model.

The scope covers synthetic cases, the pinned offline build and its Node engine. Formal independent institutional approval, empirical performance validation, execution readiness and compliance certification remain outside this assessment.

## Validation boundary and evidence

**V01 · Decision under review.** CashAxis proposes money market fund target weights under portfolio limits. When holdings are supplied it also calculates indicative trades and transaction costs. The key risk is an apparently precise recommendation from incomplete data, inappropriate constraints or a misinterpreted objective.

| Question | Evidence | What it establishes |
|---|---|---|
| Are small optima correct? | Closed-form examples and validation-cases.test.mjs | Agreement on deterministic LP, MIP and QP cases |
| Does the shipped application agree with the source? | Browser capture and Node replay | Agreement for a pinned synthetic run |
| Are instructions respected? | Trading and combined tests | Cash reconciliation, restrictions and failures on fixtures |
| Is the interface reproducible? | Six offline browser suites | Tested controls and exports in Chromium |

### Independence of the checks

The analytical reference below is derived from the constraints without calling HiGHS. Tests compare those constants to solver output. The browser and Node share engine code. Agreement between them checks packaging and replay but cannot independently validate their shared assumptions. No second production solver or formally appointed model-risk function has certified this implementation.

### Reference configuration

Use the Synthetic 2026-12-15 demo with USD 100 million, 30% position cap, 40% daily and 55% weekly floors and 45-day WAM ceiling. Peer-standardized factors use weights 55, 30 and 15 for yield, daily liquidity and expense respectively. Lower expense is preferred. No trading overlay is active.

The capture records objective 0.4384810182, yield 4.1558%, daily liquidity 43.376%, weekly liquidity 65.946% and WAM 39.1 days. The three 30% names and one 10% name sum to 100%. A separate replay checks all weights by identifier.

## Independent replication of the objective

**V02 · Analytical fixture.** Use two synthetic funds F1 and F2 with yields 1% and 2%, daily liquidity 60% and 30%, weekly liquidity 80% each and WAM 20 days each. Use the raw higher-yield factor, a 100% cap and no transaction or mandate penalties. Let $x$ be the F2 fraction. Then the objective before concentration cost is $1+x$ and daily liquidity is $60-30x$.

### LP

At a floor of 40%, $x\le2/3$. Yield increases in $x$, so the maximum is $5/3$. A 45% floor moves the maximizer to $1/2$. The slope is $-1/30$ yield points per daily point in the interior. This result also tests the sign of a local price.

### MIP

Keep the 40% floor. Permit at most one holding with a 10% minimum if held. Full investment leaves only the two endpoints. F2 alone violates the floor. F1 alone gives objective 1. A marginal LP price cannot describe this discrete switch.

### QP

Set the daily floor to zero and the concentration penalty to 2. The objective becomes

$$J(x)=1+x-2[(1-x)^2+x^2]=-1+5x-4x^2.$$

The derivative vanishes at $5/8$ and the second derivative is $-8$. This feasible interior point is the unique maximum. Its gross yield is 1.625%, while the penalized objective is $9/16$.

| Mode | Expected F2 fraction | Expected net objective | Observed within 0.000001 |
|---|---:|---:|---|
| LP | 0.666667 | 1.666667 | Pass |
| MIP | 0 | 1 | Pass |
| QP | 0.625 | 0.5625 | Pass |

The tests use unrounded constants. MIP and QP return no LP price vector.

## Numerical stability and boundaries

**V03 · Perturb inputs systematically.** The analytical two-fund LP was repeated with both fund orders and capital amounts of USD 100 and USD 100 million. With no trading overlay, changing capital should scale dollars without changing weights.

| Perturbation | Expected behavior | Result |
|---|---|---|
| Daily floor 30 | All F2 at the corner | Pass |
| Daily floor 40 | F2 at two thirds | Pass |
| Daily floor 40.001 | F2 at 0.66663333 | Pass |
| Daily floor 60 | All F1 | Pass |
| Daily floor 60.001 | Infeasible | Pass |
| Equal yields and peer Z | Zero score, feasible budget in both orders | Pass |

The first five cases cover four order-and-capital combinations. Tests compare weights and objective to absolute tolerance $10^{-6}$ in the feasible untied cases. For equal yields the tests check feasibility and objective without forcing a specific optimizer tie-break. An unchanged objective can mask a changed portfolio.

### Local derivatives and conditioning

For the 45% floor, the predicted objective change for a one-point increase agrees with the re-solve. Separate tests verify the common cap, turnover and named mandate price scaling. At the kink at 30, tightening and relaxing yield different slopes. Use finite movements in both directions for material policy decisions.

Dispersion at or below $10^{-12}$ gives zero after normalization. Small differences just above that threshold may produce economically large rankings. Review input precision before using peer scores. The tests cover constant series and modest perturbations. They do not bound conditioning for arbitrary scales, large universes or very small penalty coefficients.

### Solver exit

The engine requires optimal status, runs budget and bound checks, and compares reconstructed and solver objectives. Its eight-second per-solve limit can stop difficult cases. Treat a failed, skipped or incomplete point as missing evidence. Preserve the status and inputs before investigating.

## Model risk inventory

**V04 · Proposed controls.** Priorities below express review judgment. They are not measured probabilities. The institution should name individual owners and document its own thresholds.

| Risk | Detection and response | Proposed owner |
|---|---|---|
| High · missing or stale funds | Reconcile decision-day membership, timestamps, NAVs and revisions. Block unexplained omissions. | Data owner |
| High · mandate translation | Independently reconstruct hard constraints and scoped coefficients. Investigate every soft breach. | Portfolio lead |
| High · cash mismatch | Match signed flow, funding of costs and gross legs. Confirm settlement outside the model. | Operations |
| High · objective substitution | Recheck dropped preferences in gross sweeps. Recalibrate retained penalties for the new score scale. | Model owner |
| Medium · numerical instability | Repeat in reversed order, vary units and compare objective and slack. Separate ties from errors. | Validator |
| Medium · incomplete frontier | Check failed limits and grid coverage. Refine the relevant interval before action. | Analyst |

### Known limitations

The concentration penalty reflects squared position weights and cannot capture overlap in underlying issuers. Weighted liquidity percentages do not guarantee investor-level redemption proceeds. Availability is evaluated at UTC day resolution. A correct calculation can use the wrong input if publication timestamps or NAVs are wrong.

The research view samples an attainable set. A point marked efficient is compared only with other solved points along the selected axis. The synthetic 65% daily floor produced infeasibility under the reference constraints. It establishes no general market-wide liquidity bound.

No evidence here supports expected outperformance, stressed market capacity or suitability for a particular account. No trade routing, external policy certification or settlement verification is part of the test.

## Change control and disposition

**V05 · Recommended release process.** Distinguish changes to the financial model from changes to its packaging. Both can invalidate a publication.

1. **Identify the change.** Record affected formulas, field semantics, dependencies, controls, exports and publications in the spec handoff. Assign an owner. Document a reason for a no-impact assessment.
2. **Freeze the evidence.** Preserve source commit, model version, dependency lock, HTML hash, synthetic inputs and prior results. Reproduce the old version before interpreting a difference.
3. **Challenge the result.** Recompute the analytical fixture and the changed boundary case. Replay the app. Investigate differences in weights, score, binding constraints, gross trades and failure behavior. Explain any change in tolerance.
4. **Update the publications.** Review the claims ledger, regenerate affected figures and PDF editions and validate the printed values against unrounded data. Obtain a fresh reader's review.
5. **Decide and record.** Retain the issue, severity, evidence, owner, due date and resolution. Require documented technical and business decisions before institutional release. If a material discrepancy survives, hold the affected release and restore the last reviewed build and matching documents.

### Evidence to retain

Use the branch tip for the complete test suite and the browser checks described in the publication index. Compare the checksum before rebuilding. Re-run the capture check in the Spec 0012 evidence folder. Store real account evidence only in an approved private location.

**Disposition.** The cases support continued synthetic evaluation. Operational deployment, external distribution and independent institutional sign-off remain undecided. The owner should reopen validation on a material data, solver, objective, constraint, user-interface or export change. The claims ledger maps V01–V06 to the evidence and proposed controls.

## Validate a saved funding plan

**V06 · Integrated synthetic challenge.** The browser test combines a 55% family cap on F2 with a locked USD 200 position in that fund. The other USD 200 position, F1, has a USD 10 sale step and costs 20 bp. The USD 20 withdrawal leaves F2 at 52.631579% of the remaining USD 380. Selling ten shares at NAV 2 incurs USD 0.04 externally. The end-of-day balance must return to zero.

| Challenge | Required observation |
|---|---|
| Sale on day two, withdrawal on day zero | No feasible export |
| Move withdrawal to day two | Sales fund the outflow and leave no residual cash |
| Request USD 21 instead of 20 | Reject the indivisible ticket |
| Save a USD 30 alternative | Compare the two versions and recover the USD 20 record after reload |
| Alter a saved name without recomputing its checksum | Reject import and keep the previous record |

### Numerical scale

The large-book regression exercises a USD 1,000.01 withdrawal from USD 100 million in QP and a cent-increment MIP. Continuous exact withdrawals eliminate redundant buy variables. For integer lot models the solver retains its default integrality tolerance and the engine checks actual reconstructed trades. The regression also rejects USD 1,000.015 when only cents are permitted.

The ratio of the larger of final capital and the opening fund value to the trade step cannot exceed ten billion. This guard limits extreme coefficient scaling. It does not certify every portfolio inside that boundary.

### Residual risks

Diagnostic searches are limited to 256 solver requests and a 15-second inter-solve budget by default. Inspect any incomplete result. A scenario fingerprint can detect an accidental mismatch but cannot establish authenticity. Calendar offsets, approved lists and group membership remain operator inputs. Retain the versioned build and independent policy checks alongside exported decisions.

## Challenge settlement timing and isolation

**V07 · Independent arithmetic.** Start on Friday, January 2, 2026 with USD 100 invested, USD 20 cash and a Monday USD 100 payment. At T+1 exactly USD 80 must be sold Friday to maximize invested days. The remaining USD 20 stays invested. Cash and pending proceeds are USD 20 and USD 80 through Sunday, then both fall to zero Monday. An extra day of lag, Monday holiday or missed Friday cutoff prevents funding. This is a synthetic test calendar.

### Acceptance checks

- Reconstruct each closing balance. Cash plus pending plus invested must equal opening wealth plus cumulative stressed net inflows within USD 0.01. A reserve changes the constraint only. Terminal pending must be zero within the same tolerance.
- Check monthly anchors across February and weekly floors. Reject malformed dates, out-of-horizon event starts and an active rebalance. Withhold the planned path on infeasibility.
- Compare snapshot JSON before activation, during a failed plan and after deactivation. Exercise LP, MIP and QP snapshots. The additional solve is continuous in all cases.

### Residual risk

This timing abstraction assumes divisible pro rata orders, immediate purchase debits, common settlement, static weights and end-of-day netting. It omits intraday sequencing, fund-specific gates, changing returns, transaction costs and outstanding orders. The desk owns the calendar. Revalidate clock conventions, objective units, conservation and toggle isolation after any change. Independent release approval remains pending.
