# CashAxis White Paper

**Review edition 03 · CashAxis model 0009–0012 · Technical validation 2026-12-16**

Model revision [780e9a263d366ce1fc04c20370b645302f7d29f3](https://github.com/thatquantguy44/CashAxis/tree/780e9a263d366ce1fc04c20370b645302f7d29f3)

Offline HTML SHA-256 `86a0ddaab5744a872bab11d17ab827b5dcac0578a515535659720d2b9d46ee9e`

[Claims ledger](claims.csv) · [Publication index](README.md)

How much yield does one additional point of daily liquidity cost? The answer depends on the objective, active constraints and starting portfolio. This paper derives the allocation problem and shows when that question has a local numerical answer.

**Scope.** Institutional portfolio construction and decision support. All examples are synthetic. No historical performance study, trade execution or regulatory determination is included.

## Information available at the decision date

**W01 · Reconstruct the panel before measuring performance characteristics.** Index funds by $i$, observation dates by $t$ and revisions by $r$. Let $a_{itr}$ be the UTC availability day. Given decision day $T$, select

$$r^*_{it}(T)=\max\{r:a_{itr}\leq T\}.$$

When the set is empty, the observation is missing. The current universe contains only funds with a released observation dated $T$. A fund last seen yesterday cannot inherit an allocation solely because its previous row exists. Reconcile expected membership independently.

The input key is date, stable share-class identifier and nonnegative integer revision. Availability defaults to observation day and revision to zero. A duplicated key or release before observation fails validation. The cutoff includes the entire UTC date, so an intraday decision needs a separately screened dataset.

### A correction is information

Suppose a day-one yield of 3 is corrected to 99 on day three. On day two the feature uses 3. Reconstructing day one from the day-three vintage can use 99. These answer different questions. The chart uses the chosen vintage and target mix, so its trajectory cannot establish what a historical strategy earned.

### Units and completeness

Yield is seven-day net yield in percentage points, daily and weekly liquidity are percentages, and weighted average maturity (WAM) is in days. The common calendar is the union of released observation dates. Missing dates across all funds do not count as sessions. Numeric values must be finite. Liquidity must satisfy $0\leq d_i\leq l_i\leq100$.

## From observations to signed scores

**W02 · Transform first, compare peers second.** Over the last $n$ panel sessions ending at $T$, let $u_j$ equal a selected fund field minus an optional same-row benchmark in matching units. Snapshot uses one session. Other operators require at least two valid observations for every current fund. A shortfall stops the solve. A full window is the default. A smaller explicit minimum admits gaps within the window. The window still requires $n$ panel dates. Let $m$ be the valid count.

| Operator | Statistic on the valid observations |
|---|---|
| Snapshot, Mean | Latest value, or arithmetic mean |
| Change, Deterioration | Last minus first, or positive part of first minus last |
| Minimum, Maximum | Smallest or largest valid level |
| Volatility, Stability | Population standard deviation of levels, or its negative |
| Persistence | Percentage of consecutive valid transitions that do not decline |
| Percentile | 100 times the share below the last level plus half the tied share |
| Rolling Z | Latest deviation from the fund mean divided by population dispersion |

For EWMA with half-life $h>0$ and panel ages $a_j$ measured from the cutoff session, normalized weights are

$$\omega_j=\frac{2^{-a_j/h}}{\sum_{k=1}^{m}2^{-a_k/h}},\qquad f_i=\sum_{j=1}^{m}\omega_j u_j.$$

A missing session retains its distance in the exponent. This is a finite, normalized window. For levels 1 and 3, half-life one and consecutive sessions, the result is $7/3$. The rolling Z is 1, midrank percentile 75 and stability −1.

For feature $k$ let $z_{ik}$ be its transformed value, optionally standardized across the current funds. Either standardization returns zero when population dispersion is at most $10^{-12}$. With direction $s_k\in\{-1,1\}$ and positive importance $b_k$,

$$q_i=\frac{\sum_k s_k b_k z_{ik}}{\sum_k b_k}.$$

A time-series Z followed by a peer Z measures relative surprise. Raw levels retain their units. Multiplying a raw field by 100 can materially change the allocation even with unchanged importance weights.

## Feasible portfolios and mandate penalties

**W03 · The constraints operate on current snapshots.** Let $x_i$ be each target fraction, $c$ the percentage cap, $D,L$ the two liquidity floors and $M$ the WAM ceiling. The base feasible region is

$$\mathbf{1}^\top x=1,\quad 0\le x_i\le c/100,\quad d^\top x\ge D,\quad l^\top x\ge L,\quad m^\top x\le M.$$

Here $m$ denotes the WAM vector. A necessary capacity condition is $Nc/100\ge1$ for $N$ eligible funds. Satisfying capacity alone gives no guarantee of joint feasibility.

### Scope and slack

For rule $j$, define $a_{ji}$ as the snapshot coefficient for selected funds that meet the optional filter and zero otherwise. A group-weight rule uses coefficient 100 for a match. An ordinary scoped metric measures contribution to the whole portfolio. For instance, weight 20% in a group yielding 4 contributes 0.8 yield points. The conditional group yield remains 4.

Write $\sigma_j=1$ for a floor and $-1$ for a ceiling. A hard rule requires $\sigma_j(a_j^\top x-b_j)\ge0$. A soft rule adds nonnegative slack $v_j$ so that

$$\sigma_j(a_j^\top x-b_j)+v_j\ge0.$$

At optimum a positive penalty makes $v_j$ the shortfall in native units. A group at 25% against a soft 20% ceiling with price 0.01 incurs 0.05 score points. Scaling an auxiliary solver variable leaves this economic penalty unchanged.

### Three formulations

Maximize $q^\top x-\sum_j p_jv_j-P_{trade}-\lambda x^\top x$. LP sets $\lambda=0$. MIP also sets it to zero and adds binaries $y_i$ with $f y_i/100\le x_i\le c y_i/100$ and $\sum_i y_i\le K$. QP uses continuous weights and positive $\lambda$. Its concentration term measures squared weights. There is no covariance estimate or combined integer-quadratic mode.

## Holdings, flows and transaction costs

**W04 · Use gross legs when liquidation matters.** Let opening dollars be $H_i$, signed external flow $F$, final capital $A=\sum_iH_i+F>0$, and gross purchases and sales $B_i,S_i$. Ignoring costs in the funding identity gives

$$A x_i=H_i+B_i-S_i,\qquad \sum_i(B_i-S_i)=F.$$

A requested share sale of $s_i$ at supplied NAV $p_i$ sets a directed amount $s_i p_i$. Dollar, percentage and whole-position instructions map to the same quantity. A directed sale sets a minimum. Locking other sales fixes sales to the directed amounts. With repurchases disabled for a directed position, its final value cannot exceed the unsold balance. Full liquidation permits reinvestment, including in previously held funds.

### Turnover and cost have different denominators and meanings

With aggregate legs $B,S$, buy and sell basis-point rates $b,s$ and preference $\gamma$, the engine reports

$$U=100\frac{\min(B,S)}{A},\qquad C=\frac{bB+sS}{10000},\qquad P_{trade}=\gamma C/A.$$

A pure withdrawal can have zero turnover while still incurring sell costs. Since flow fixes the difference between the legs, the smaller leg is sales for inflows and purchases for outflows. This allows a linear turnover limit. When sales are fixed the cost can be constant and cannot affect ranking.

### A round trip

Five positions of 100 shares at NAV 2 give 1,000 dollars. Liquidating and reinvesting the entire book with no external flow creates 1,000 dollars on each leg. At 10 bp buying and 20 bp selling, total cost is 3 dollars and turnover is 100%. The target book still sums to 1,000 dollars. A separate funding decision is required for those costs. Identical opening and closing weights can conceal the round trip.

## A sampled set of efficient choices

**W05 · State what the solver maximizes.** Define $Y(x)$ as portfolio seven-day net yield. A gross-yield sweep requires LP or MIP. It replaces the factor score with raw yield, drops soft mandates and zeroes the transaction cost weight. It retains hard policy and directed sales. Gross refers to objective penalties. Input yields still reflect fund expenses. Penalized sweeps retain penalties in the new objective units, including concentration for QP.

For daily liquidity, solve at each grid floor $\epsilon$,

$$\max_{x\in\mathcal F}Y(x)\quad\text{subject to}\quad d^\top x\ge\epsilon.$$

Here $\mathcal F$ includes the original hard constraints. Weekly liquidity works similarly. WAM, largest fund percentage and turnover use upper limits. Looser-than-policy grid points are flagged. The interface samples 2–41 limits and stops starting new solves after its time budget. Failed or skipped points provide no weights.

### Efficiency is relative to the achieved sample

Orient the second metric $g$ so that higher is better. A point dominates another when neither coordinate is worse and one improves beyond numerical tolerance. The comparison uses achieved $Y,g$ even when the optimizer used penalties. Duplicate outcomes may survive. Between adjacent efficient points of increasing $g$ the displayed marginal sacrifice is

$$100\frac{Y_{\mathrm{prev}}-Y_{\mathrm{next}}}{|g_{\mathrm{next}}-g_{\mathrm{prev}}|}.$$

In the demo the floor moves from 40 to 42.5 and yield falls from 4.181338% to 4.163955%. The cost is about 0.6953 bp per point of additional liquidity. This secant can span a change in binding constraints.

### Lexicographic choice with tolerance

First find the gross LP or MIP optimum $Y^*$. Given a concession of $b$ basis points, impose $Y(x)\ge Y^*-b/100$ and maximize daily or weekly liquidity or minimize WAM. Zero budget preserves primary optimality within solver tolerance. A positive budget explicitly permits a trade-off.

## What a shadow price measures

**W06 · Prices are local derivatives of the optimized objective.** HiGHS minimizes the negative objective. For a row with native right-hand side $b$ and minimization dual $\pi$, a locally stable LP basis implies

$$V(b+\delta)-V(b)\approx-\pi\delta.$$

Increasing a liquidity floor tightens policy. Increasing a cap relaxes it. The common fund cap moves every upper bound by one hundredth per percentage point, so sum the applicable upper-bound marginal benefits and divide by 100. A turnover row written in fractions needs the same unit conversion. A missing dual may indicate an eliminated or absent constraint.

### Derive a price without a solver

Consider two funds with yields 1 and 2, daily liquidity 60 and 30, weekly liquidity 80 and WAM 20. Use raw yield, cap 100%, no trading and no tighter limits. For second-fund fraction $x$, maximize $1+x$ subject to $60-30x\ge D$. For $30<D<60$,

$$x^*=(60-D)/30,\quad V(D)=1+(60-D)/30,\quad V'(D)=-1/30.$$

At 45 the yield is 1.5%. Raising the floor by one point sacrifices 3.3333 bp. At 30 the left derivative is zero and the right derivative is negative. A single price cannot describe both directions. Above 60 there is no feasible allocation.

### Interpret the actual instance

The pinned composite LP earns a **synthetic** 4.1558% quoted yield with 43.376% daily liquidity and objective 0.438481. A floor change from 40 to 41 leaves that solution feasible and optimal. The price is zero. Composite score units do not convert directly to yield basis points. MIP and QP display finite re-solves only. Compare moves in net score, yield and weights separately.

Source anchors and replay instructions are indexed under W01–W08 in the accompanying claims ledger.

## Group policy and conflict isolation

**W07 · Separate the scoring population from the investable set.** Let $P$ denote the published universe, $A$ the approved set (default $P$) and $R$ the restricted set. Set $x_i=0$ outside $A\setminus R$. A restriction overrides approval. The peer normalization still includes published excluded funds. An excluded holding may need a sale to reach zero. Locking that position can make the policy infeasible.

A group's membership is the union of its direct identifiers and its children's resolved sets. A parent counts each name once. A child and its parent can both constrain the same weight. Within a rule, intersect that group with any explicit names and qualifying observations. Fund metadata is user supplied. The system does not infer underlying exposures.

### Infeasible policy

For each adjustable hard limit $b_j$ define a loose endpoint $e_j$. Move toward it by fraction $t$ using $b_j(t)=b_j+t(e_j-b_j)$, rounding holding-count limits down. Eligibility, soft preferences, settlement and trading instructions remain fixed. If the loosened model still fails, relaxing these controls cannot supply a demonstrated repair.

A deletion pass retains one irreducible conflict among tested limits. Other conflicts can coexist. For each isolated edit that restores feasibility, bisection brackets the smallest move along that axis. When no single edit works, search the common fraction toward all endpoints. This minimizes the largest normalized move along that policy path, subject to numerical precision. It does not minimize total dollars or the number of changed limits.

### Economic interpretation

Compare the loose endpoint with the feasible boundary portfolio. On a valid baseline compare each loose endpoint with the baseline instead. A reported yield cost of 50 bp for the two-fund 45% daily floor follows from a loose yield of 2% and a constrained yield of 1.5%. A shared joint cost is counted once. Results retain the active configuration until an operator makes an edit.

## Cash sources, integer tickets and settlement

**W08 · Optimize funding subject to a deadline.** For an exact withdrawal $W>0$, $A=\sum_i H_i-W$ must remain positive. Purchases are zero and gross sales sum to $W$. A fund outside the selected source set cannot sell. A locked fund can neither sell nor buy. Under an exact withdrawal, sales settling after the deadline cannot fund the cash need.

For sale and purchase offsets $s_i,b_i$ and signed flows $F_d$, the funding constraint at each event day $t$ is

$$\sum_{s_i\le t}S_i-\sum_{b_i\le t}B_i+\sum_{d\le t}F_d\ge0.$$

Offsets are calendar days supplied by the operator, with same-day netting. Deposits arrive on day zero. The terminal balance follows from the budget identity. Costs are external. With fund-specific buy and sell rates in bp, the score deduction is

$$P_{trade}=\frac{\gamma}{10000 A}\sum_i (r_i^B B_i+r_i^S S_i).$$

### Ticket feasibility

MIP is required for minimum tickets, minimum positions, dollar increments and share precision. For a nonnegative gross leg $z_i$ with minimum $m_i$, upper bound $U_i$ and activation binary $a_i$, impose $m_i a_i\le z_i\le U_i a_i$. A configured step adds $z_i=k_i\Delta_i$ with nonnegative integer $k_i$. Use a USD increment or $\Delta_i=\mathrm{NAV}_i/10^{d_i}$ for $d_i$ trade-share decimals. Nonzero positions must also respect any specified dollar minimum. The MIP blocks unsupported discretionary round trips that could simulate funding or satisfy a ticket minimum.

### Replay

The scenario run ID fingerprints the effective dated observations and model configuration. Re-solving an identical input requires the same model build for a controlled comparison. Compare the HTML checksum separately. Account names, mandate labels and version numbers organize the records and do not authenticate them.

## Optimize liquidity over a fixed basket

**W09 · Conditional timing LP.** Freeze the optimal snapshot weights $w$ and treat the target as settled. For each calendar date $t$, choose nonnegative basket purchases $b_t$ and sales $s_t$. End-of-day principal $x_t$ gives fund exposure $w_i x_t$. Start with $x_0=A$ and incremental cash $k_0=C$. With no active sleeve at zero, normalized weight tests apply only for $x_t>0$.

$$\max\sum_{t=1}^T [x_t-0.001(b_t+s_t)]$$

This objective measures dollar-days with a turnover deduction in day units. It assumes a positive value of deployment and estimates no interest. The same continuous timing problem follows LP, MIP or convex QP selection.

Let $u_t,v_t$ be subscriptions and redemptions, $h,g$ fractional stresses and $\tau(j)$ the common sale settlement date. Then

$$x_t=x_{t-1}+b_t-s_t,\quad x_t\geq 0,$$

$$k_t=k_{t-1}+(1-h)u_t-(1+g)v_t+\sum_{\tau(j)=t}s_j-b_t\geq R_t.$$

$R_t$ is the maximum applicable floor. Closures prohibit trades and settlement. A missed cutoff prohibits first-day orders. Exclude sales settling beyond $T$. Pending proceeds equal $\sum_{j\leq t<\tau(j)}s_j$ and earn no deployment credit.

A same-day offset reduces the objective through turnover. With positive lag it also ties up cash. Removing the common amount preserves invested principal and weakly improves interim liquidity. This justifies the post-solve rejection of material simultaneous legs.
