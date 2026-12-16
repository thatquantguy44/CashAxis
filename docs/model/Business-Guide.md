# CashAxis Business Guide

**Review edition 03 · CashAxis model 0009–0012 · Technical validation 2026-12-16**

Model revision [780e9a263d366ce1fc04c20370b645302f7d29f3](https://github.com/thatquantguy44/CashAxis/tree/780e9a263d366ce1fc04c20370b645302f7d29f3)

Offline HTML SHA-256 `86a0ddaab5744a872bab11d17ab827b5dcac0578a515535659720d2b9d46ee9e`

[Claims ledger](claims.csv) · [Publication index](README.md)

A cash manager needs more liquidity. Should the desk accept less quoted yield, change the mix of funds or leave the portfolio alone? Use the same cash requirement and policy constraints to compare alternatives before deciding.

**Audience.** Cash managers, platform teams and validators. CashAxis supports institutional portfolio decisions. It cannot execute a trade or establish regulatory compliance. All examples are synthetic. Suggested approval steps are operating recommendations.

## Start with the cash decision

**B01 · Define the need before choosing a solver.** A target allocation answers where cash might sit after a decision. A trade plan also needs the starting positions and cash moving into or out of the book. An equal-weight comparison answers neither question on its own.

| Question | Start with | What to examine |
|---|---|---|
| Where should new cash go? | Allocation with the correct final capital | Concentration, yield, liquidity and maturity |
| How can we release cash? | Trading with opening holdings and a withdrawal | Gross sales, residual capital and purchases |
| What does tighter policy cost? | Sensitivity with one signed change | Objective change, yield change and feasibility |
| Which allocations deserve discussion? | Frontier under the same hard limits | Achieved trade-offs, costs and omitted preferences |

### Proposed division of responsibility

The analyst verifies the observation date, completeness, share-class identifiers, NAVs and cash-flow sign. The cash manager states the funding requirement and which limits are mandatory. The platform team records the build, source and exports. A validator challenges questionable inputs, unexpected jumps and unsupported interpretations.

Before running a scenario, write down what would disqualify it. Examples include a missing expected fund, inability to meet a withdrawal or a policy breach. Treat every mandatory condition as a hard rule. A soft rule explicitly allows a breach in exchange for a score penalty.

## Read the baseline before comparing alternatives

**B02 · Synthetic decision record, 15 December 2026.** The default LP allocates USD 100 million. The composite gives 55 parts to higher yield, 30 to higher daily liquidity and 15 to lower expense. Each metric is standardized across funds. These are scoring preferences. They are neither target allocations nor a breakdown of expected returns.

| Measure | Equal weight | Composite allocation |
|---|---:|---:|
| Seven-day net yield | 4.0401% | 4.1558% |
| Daily liquidity | 45.8983% | 43.3760% |
| Weekly liquidity | 66.7758% | 65.9460% |
| Weighted average maturity | 32.33 days | 39.10 days |

The target has about 11.57 bp more quoted yield than equal weight and 2.52 percentage points less daily liquidity. Its maturity is about 6.77 days longer. Equal weight is a reference across current funds. It has no special standing under the mandate and is distinct from actual holdings.

### Where the money sits

Linden Prime, Delta Federal and Falcon Prime each receive USD 30 million. Kestrel Government receives USD 10 million. Three names reach the 30% cap. With that cap, three positions could hold only 90%, so at least four are necessary. Four positions do not establish issuer diversification or independence of underlying assets.

**Decision example · accept for further analysis.** The proposed mix clears the configured 40% daily and 55% weekly floors and 45-day maturity ceiling. Retain the scenario for review. No opening book was loaded. Do not infer trades, realized returns or available same-day cash from these weights.

## Decide how much liquidity is worth

**B03 · Hold the objective constant within each comparison.** The first gross-yield point maximizes reported net yield without soft-rule or transaction-cost penalties. It can remove preferences that mattered to the composite. Verify the mandate before comparing the numbers.

| Daily floor | Gross-objective yield | Interpretation |
|---|---:|---|
| 40% | 4.18134% | Highest sampled yield |
| 42.5% | 4.16396% | About 1.74 bp below the first point |
| 45% | 4.14356% | About 3.78 bp below the first point |
| 55% | 4.03871% | About 14.26 bp below the first point |
| 65% | Infeasible | No portfolio returned under these limits |

The 40% point offers about 2.55 bp more than the composite baseline but holds 3.376 percentage points less daily liquidity. That comparison changes the objective. Moving from the 40% to 45% rows keeps the yield objective and changes only the floor. Use the latter comparison to discuss the cost of the tighter requirement.

### When an extra point costs nothing

On the composite baseline the portfolio already has 43.376% daily liquidity. A 41% floor remains feasible without any change. A zero price today cannot justify a larger commitment beyond that headroom. Re-solve the actual proposed move.

**Decision example · escalate.** The synthetic LP returns no solution at 65%. Retain the failure evidence and identify which policy owner can consider a different limit or approved universe. Do not present the 60% solution as satisfying a 65% requirement.

## Compare trading paths and costs

**B04 · Start with cash remaining after the decision.** Consider a synthetic book with five positions, each worth USD 200. A manager wants to sell 10.25 shares of the first position at a supplied NAV of USD 2. The gross sale is USD 20.50. What happens next determines the target book.

| Instruction | Sales | Purchases | Final capital |
|---|---:|---:|---:|
| Withdraw proceeds, other sales locked | 20.50 | 0.00 | 979.50 |
| Reinvest proceeds, other sales locked | 20.50 | 20.50 | 1,000.00 |
| Liquidate all and reinvest | 1,000.00 | 1,000.00 | 1,000.00 |

Amounts are USD. The examples assume feasible limits. Check that repurchases match the instruction. A fund may have both a gross sale and a gross purchase under full reinvestment. A net trade close to zero can conceal turnover and expense.

### Costs that survive a zero turnover reading

Turnover uses the smaller of gross sales and purchases divided by final capital. A pure withdrawal has no purchases, so this measure is zero even if cash leaves the portfolio. At 20 bp on sales and 10 bp on purchases, liquidating and reinvesting USD 1,000 produces USD 3 of indicative cost. The model reports that cost separately. Arrange funding outside the target allocation.

The optimizer uses supplied NAVs for share conversions. Check actual share precision, redemption terms, settlement dates and cutoff times outside CashAxis. Stop if a position cannot be matched or an instruction exceeds the holding.

## Challenge the recommendation

**B05 · Use the formulation that matches the decision.** LP is the starting point for divisible positions. MIP adds a maximum holding count and minimum size if held. QP penalizes concentration by squared weights. Raising that penalty can reduce concentration while sacrificing other preferences. It does not estimate the covariance of fund returns.

### Review questions

1. Did the eligible universe change? A delayed observation can remove a fund and alter every peer score. Compare membership first.
2. Does a higher score reflect a better decision? A raw yield, a standardized liquidity measure and a penalty need different interpretations. Rewarding low expenses separately from net yield creates a further fee preference.
3. Was a mandatory restriction entered as soft? Check each reported breach against the original policy. A solver can be optimal while a soft preference is exceeded.
4. Did the desk request an incremental sale or full reinvestment? Verify signed cash flow, gross legs, permitted repurchases and final capital.
5. Are the comparisons like for like? Identify whether a number describes an opening book, an unconstrained reference, a composite target or a selected scenario.

### Proposed decision ticket

Record the decision date, build checksum, data owner, expected and actual universe, opening capital, external flow and final capital. Attach the exact configuration, mandatory limits, breaches, alternative considered and reason for selection. State remaining operational checks, reviewer, disposition and date.

Keep baseline JSON and the relevant Research JSON together. Add the trade export when positions were supplied. Treat the files as confidential when they contain real holdings. Escalate unexplained differences to the validator before operational use.

Evidence for B01–B07 is indexed in the claims ledger. All decisions here are illustrative.

## Fund a withdrawal and compare the alternatives

**B06 · Synthetic decision exercise.** A cash manager holds USD 200 in each of F1 and F2. F2 is locked and its family may hold at most 55% of the remaining book. F1 trades in USD 10 steps, charges 20 bp on sales and pays proceeds two days after the decision. Both funds are otherwise eligible. Use MIP with a 100% fund cap and no further binding limits. The desk requests USD 20 on day two.

| Decision item | USD 20 withdrawal | USD 30 withdrawal |
|---|---:|---:|
| Capital remaining | 380 | 370 |
| F2 exposure | 52.63% | 54.05% |
| F1 shares sold at NAV 2 | 10 | 15 |
| Estimated external cost | USD 0.04 | USD 0.06 |

Both instructions can settle on day two. A day-zero request cannot use these proceeds. A USD 21 request fails the increment. A USD 40 sale leaves F2 at 55.56% of the USD 360 balance, exceeding the cap. The available position alone overstates the cash that can be raised.

### Decision record

Retain the USD 20 case as a candidate conditional on confirmation of settlement and external costs. Escalate the USD 40 case. Before asking for a limit exception, identify other approved sources and check whether any restriction or lock prevents their use. A diagnostic proposal estimates what would need to change. It confers no authority.

### Preserve the alternatives

Save the alternatives under the same account, mandate and scenario name. Label the chosen baseline explicitly in Compare A. The last save becomes A, so confirm the order before interpreting B minus A. Match cutoff, holdings, units, model checksum and policy assumptions. If an input differs, name that difference in the decision record. Use a scenario export for restoration and keep the allocation and settlement reports as supporting evidence.

Store sensitive records only on an approved device. Local storage is unencrypted, and account labels provide no access separation. Prefer session-only use when the workstation is shared.

## Decide when cash must be raised

**B07 · Start from settled positions.** The forecast assumes the desk already holds the recommended allocation. Confirm that assumption and enter only cash held outside the basket. A pending rebalance must be reconciled separately. Fund daily liquidity percentages and spendable desk cash measure different things.

Suppose USD 100 is due tomorrow and there is USD 20 available today. With a one-business-day settlement lag and two consecutive dealing days, the desk needs to redeem USD 80 today. A missed cutoff leaves a USD 80 funding gap tomorrow even if the fund reports ample liquidity.

### Read the two paths

- **No trade** tracks cash without fund orders. **Gap** measures the deficit relative to the required closing balance. A recurring deficit can reflect the same unpaid need. Do not add daily gaps together.
- **Pending** tracks principal already sold. Of sale proceeds, only **Received** is spendable. **Cash** shows the planned closing balance after payments and purchases.
- **Infeasible** means no permitted timing covers all floors. Escalate the first no-trade gap for investigation. Check another funding source or a documented change to payment timing before rerunning.

Repeat with a haircut on expected receipts and a buffer on payments. A reserve raises the required balance on the specified date. A payment reduces cash permanently. Verify common settlement terms, holidays and intraday payment timing with operations before relying on a result.
