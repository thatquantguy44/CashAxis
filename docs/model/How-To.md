# CashAxis How-To User Guide

**Review edition 03 · CashAxis model 0009–0012 · Technical validation 2026-12-16**

Model revision [780e9a263d366ce1fc04c20370b645302f7d29f3](https://github.com/thatquantguy44/CashAxis/tree/780e9a263d366ce1fc04c20370b645302f7d29f3)

Offline HTML SHA-256 `86a0ddaab5744a872bab11d17ab827b5dcac0578a515535659720d2b9d46ee9e`

[Claims ledger](claims.csv) · [Publication index](README.md)

Run the offline application, inspect an allocation, simulate sales and compare alternatives. Each exercise provides a check you can reproduce before using your own data.

**Practice files.** Use the synthetic panel.csv, gap.csv and holdings.csv in docs/model/assets. Keep the original files. CashAxis supports decisions and cannot transmit orders or certify compliance.

## Verify and open the application

**U01 · Start with an unchanged build.** Obtain dist/index.html from the model revision in the edition details. Save the file locally. Use the actual file rather than the repository page displaying its source.

1. From the repository root run `sha256sum dist/index.html` on Linux or `shasum -a 256 dist/index.html` on macOS. On Windows use `Get-FileHash dist/index.html -Algorithm SHA256`. Compare the full value with the cover, ignoring case. Stop on a mismatch.
2. Open the saved HTML in a browser. The reference run used Chromium 158.0.8127.0 offline. Confirm **Synthetic**, **As of** 2026-12-15 and **LP · Linear**.
3. Read **Allocation**. The USD 100 million target allocates 30% each to Linden Prime, Delta Federal and Falcon Prime and 10% to Kestrel Government. Yield rounds to 4.16%. The JSON value is 4.1558.
4. Open **Diagnostics** to review constraints. Select **Attribution** to inspect the input and signed contribution for each factor. Hover over a contribution for its observation count.

### Reset between exercises

Save needed exports first. **Data guide → Load demo** restores the synthetic inputs and default model. Importing a new fund CSV also resets the model. Changing the decision date with holdings active asks to clear holdings and instructions. Cancel if you still need to preserve them.

### Prepare a fund file

Use date, fund, yield, daily, weekly and wam. Use ISO dates, stable fund identifiers, percentage points and maturity days. Enter 4.25 for 4.25%. Additional measurements must be numeric. Optional available_at is a UTC date or timestamp with seconds ending in Z. Use a unique nonnegative revision for each version of the same fund-day. Check the published roster after changing dates.

## Repair an incomplete history

**U02 · Two funds and a missing observation.** Use the header **Import CSV** for fund data. A two-name example initially fails the 30% cap because two positions can hold only 60%.

1. Import **gap.csv**. Set **As of** to 2026-01-02 and **Fund cap %** to 100. Remove the last two factors with ×. Keep **7-day net yield %**,  higher direction and switch **Z-score** to **Raw**.
2. Select **Mean** in the factor statistic menu. Set **Trailing observations** to 2. Confirm the incomplete window for F2 on 2026-01-01. The later January 3 value cannot fill it.
3. Import **panel.csv**, which contains the missing row. Repeat the date, cap, factor and window settings. Open **Attribution**. The two means are 0.5 and 2.0. Check the highlighted table.

![Two-session means after repairing the panel. The outline marks the attribution table.](assets/01-attribution.png)

For a longer panel, lower **Minimum observations** only if policy permits gaps. Clear the override to restore full coverage. For **EWMA**, set **Half-life · sessions**. To calculate a spread select a matching-unit column in **Subtract benchmark**. Select **None** to clear it.

## Compare solver modes and set mandates

**U03 · Keep the repaired two-fund panel and January 2 date.** Change the statistic back to **Snapshot**. Verify one higher-is-better raw yield factor, 100% cap and 40% minimum daily liquidity. The remaining defaults permit both funds.

1. In **LP · Linear**, check F2 at 66.67%. Select **Diagnostics**. Daily liquidity should be binding at 40%. Toggle **Higher** to **Lower** and check that F1 takes the entire allocation. Restore **Higher**.
2. Select **MIP · Integer** and set **Max holdings** to 1. F2 alone falls short of the daily floor. Expect F1 at 100%. Keep **Min if held %** positive and within the cap.
3. Select **QP · Quadratic**. Set **Min daily %** to 0 and **Concentration penalty λ** to 2. Expect F2 at 62.50%. Raise the daily floor to 70 for an infeasible test. Neither fund can reach it. Restore 0 before continuing.

### Add a group limit

1. Restore the demo. Open **Mandates → Add rule**. Give the rule a unique name. Choose **Group exposure %** under **Measure**, select the less-than-or-equal comparison and enter **Limit** 10.
2. Expand **Scope** and select only **Linden Prime**. Leave **Enforcement** at **Hard**. Check that the allocation respects the 10% maximum. A blank selection covers all funds.
3. To test a preference, change enforcement to **Soft** and enter 0.00001 in **Points per unit**. Review any breach and its score deduction. Never change a mandatory policy to soft just to clear a failure.
4. Choose **Add filter**, select **7-day net yield %** and set an unreachable threshold of 999 with the greater-than-or-equal comparison. Expect no matches. Correct the threshold or restore the demo.

## Sell shares, withdraw cash or reinvest

**U04 · Restore the demo first.** Select **Trading → Import holdings CSV** and use holdings.csv. Five funds hold 100 shares each at a USD 2 NAV. Confirm USD 1,000 opening value. Keep **Only sell specified amounts** checked and buybacks off.

1. Under **Per fund**, use Alder Treasury’s **Sell by → Shares** and enter 10.25 under **Size**. Leave **Enter position in** unchanged. Changing the sale unit resets Size. Verify USD 20.50 sold and 89.75 under **Projected trades → Target shares**. **USD** 20.50 or **% held** 10.25 produces the same sale here.
2. With USD selected, enter 201. The sale exceeds USD 200. Correct to 20.50. Choose **Withdraw planned sales** to bring purchases to zero or **Reinvest proceeds** to restore purchases of USD 20.50.
3. Choose **Sell all & reinvest**. Set **Buy cost bp** to 10 and **Sell cost bp** to 20. Expect USD 1,000 each way and USD 3 cost. Check the outlined summary.

![Full liquidation with both gross legs and costs in the highlighted summary.](assets/02-trading.png)

A **Turnover cap %** of 99 blocks this round trip. Restore 100. Download **Trade CSV** and compare gross sales with gross purchases. **Reset trading** removes the trading setup. Supply actual NAVs before interpreting share counts.

## Explore the frontier

**U05 · Start a fresh demo.** Header exports describe the baseline. Research exports capture the alternatives.

1. Select **Frontier**. Keep **Trade-off** at daily liquidity, **From** 40, **To** 65, **Points** 11 and **Objective** at **Gross yield**. Select **Run frontier**.
2. Select a circle or a limit in the table to inspect its weights. The first point yields 4.1813% at display precision. The last two limits, 62.5 and 65, have no solution. A stopped or timed-out grid is incomplete.
3. Save **Frontier CSV** and **Research JSON** before editing settings. Green indicates efficiency within the sample. The selected point is highlighted.

![Gross yield against achieved daily liquidity. Select an outlined chart point or table limit to inspect the scenario.](assets/03-frontier.png)

For a second pass enter 5 in **Yield budget · bp** and choose **Optimize in two passes**. Check that the reported concession is at most 5 bp within numerical tolerance. Use LP or MIP for gross yield. QP requires **Penalized yield**. The turnover axis requires holdings.

## Re-solve a policy change

**U06 · Use the unchanged demo baseline.** Select **Sensitivity**. Read the net objective bridge, then find the daily row in the policy table.

1. Choose **daily** under **Rule**. Enter 1 in **Signed change** and select **Re-solve**. The new floor is 41%. The original 43.376% daily liquidity clears it. Predicted and actual score changes are zero.
2. Save **Research JSON**. Change the signed amount to 60 and run again. A 100% daily floor is infeasible in this demo. Return to 1. Changes are relative to the baseline.
3. Compare predicted and actual changes for LP. MIP and QP expose finite changes without LP prices. A dash is unavailable information.

![The outlined controls change the baseline daily floor by one percentage point.](assets/04-sensitivity.png)

Before leaving, save the header **HTML** for the decision record, **CSV** for target weights as fractions and **JSON** for reproducibility. Keep the selected scenario export separate and protect all downloads as carefully as the inputs.

## Replay and troubleshoot

**U07 · Platform workflow.** Use CSV for fund observations and the Scenarios tab for portable scenarios. To replay a header JSON download, use Node 24 in the pinned repository after installing dependencies with `npm ci`. Use a POSIX shell and quote paths that contain spaces. Copy the file to a private working location and pass its path as the final argument in place of run.json. Keep sensitive files outside version control.

```sh
node --input-type=module - run.json <<'NODE'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import highs from 'highs'
import {prepare, solve} from './engine.mjs'
const run = JSON.parse(fs.readFileSync(process.argv[2]))
const result = solve(await highs(), prepare(run.observations), run.config)
const near = (a,b) => assert.ok(Math.abs(a-b) <= 1e-6)
near(result.objective,run.objective)
const expected = new Map(run.rows.map(r=>[r.fund,r.weight]))
assert.equal(expected.size,result.rows.length)
for(const r of result.rows) near(r.weight,expected.get(r.fund))
console.log('Objective and fund weights match')
NODE
```

Use this exact weight check for the pinned demo. Investigate mismatches before reliance. A tied optimum can have different weights. Compare feasibility, objective and solver version before deciding whether the discrepancy is material.

| Symptom | First check |
|---|---|
| Import rejected | Check required columns, duplicate identifiers, blanks and units. The prior dataset may still be active. |
| No solution | Check capacity, conflicting mandates, sales and the turnover limit. Preserve the failed input. |
| Silent change in eligible names | Compare publication dates and revisions to the expected roster. |
| JSON lacks top-level config | Check for a Research JSON export. Its baseline is under base. Download header JSON for the script. |

Record the cutoff, checksum, exact steps and error when escalating. Remove private data from shared diagnostics. The claims ledger maps U01–U11 to application controls and test evidence.

## Save and compare portfolio versions

**U08 · Reset to the synthetic demo.** Open **Scenarios**. Enter Cash desk for **Account**, Treasury for **Mandate** and Reserve for **Scenario name**. Select **Save version**. The default keeps this record in memory until reload.

1. Change **Min daily %** from 40 to 45. Save again with the same names. Compare A now shows the newer version and Compare B the earlier version. Verify the cutoff and read **B − A** before interpreting differences.
2. Use **Duplicate A** for a separate copy. **Apply settings A** keeps current inputs, date, capital and trading instructions while applying the saved model settings. **Load A** replaces the live data and configuration. Export work first.
3. Use **Export A JSON** to keep a portable record. Select **Import scenario JSON** to validate and re-solve that record. Allocation and Research JSON files are different formats.

![Saved versions and live portfolio. The outline identifies the two comparison selectors.](assets/05-scenarios.png)

**Keep on device** is an explicit choice for the next operation. Browser storage may be unavailable or cleared. Both persistent copies and exports contain unencrypted information. **Delete A** removes the selected saved record after confirmation. Retain a private backup before deleting anything important. The import size limit is 16 MiB.

## Find a conflict without changing policy

**U09 · Import panel.csv.** Choose January 2, 2026. Set the fund cap to 100%. Remove the last two factors and switch yield to Raw. Open **Diagnostics** and change **Min daily %** to 70.

1. Select **Analyze limits**. The maximum observed daily liquidity in this example is 60%. Inspect the proposed feasible bound and the precision bracket. The live floor remains 70%. Download **Limit review CSV** before editing.
2. Restore the floor to 40. Open **Mandates → Groups and eligibility**. Create a family named Reserve with F2 as a member. Select **Save group**. Add a rule for **Group exposure %**, choose Reserve in **Fund group**, use the upper-bound comparison and set **Limit** to 55. The raw yield becomes 1.55%.
3. Restrict F2 and confirm that F1 takes the full weight. Undo the restriction. **Use approved list** limits eligibility to checked names. Restrictions still take precedence.

![The highlighted diagnostic panel identifies a conflicting floor without changing the allocation policy.](assets/06-conflict.png)

Use child groups to combine existing sets. A member appearing twice within a parent counts once. Check filters in Scope when the selected set is unexpectedly small. A stopped analysis or a fixed restriction can leave no proven repair.

## Raise cash against a deadline

**U10 · Restore the demo and import holdings.csv in Trading.** The opening book is USD 1,000. Under **Raise cash** choose **All unlocked**, select USD and enter 100. Leave **Allow additional trades** off. Choose **Optimize cash raise**. Verify USD 100 sold, zero purchases and USD 900 remaining.

1. To narrow the source, choose **Select funds** or **Mandate group**. Percentages use the selected unlocked balance. Apply the plan again after changing source or size. This replaces prior sale instructions and flow.
2. In **Fund trading terms**, enter overrides for costs, locks and settlement days. Use **Withdrawal day** for the cash deadline. Download **Settlement CSV** and check each balance. Day zero is the decision date. Enter actual offsets, including weekends and holidays.
3. Select MIP before setting minimum tickets, minimum holdings, a USD increment or share decimals. Choose only one increment convention per fund.

![The highlighted cash panel shows the proposed withdrawal and eligible opening amount.](assets/07-raise.png)

**Withdraw pro rata** distributes the sale proportionally. **Sell and reinvest** keeps capital invested. Earlier sale settlement than purchase settlement can require MIP for flexible trading. If an increment is too fine, review the permitted lot convention with the mandate owner. Never silently round an instruction.

## Switch on a cash forecast

**U11 · Reload the synthetic demo.** Open **Forecast** and check **Enable forecast**. Keep Trading disabled. Use the default 2026-12-15 snapshot.

1. Set **Calendar days** to 4 and **Additional cash USD** to 20. Keep the sale lag at 1. Choose **Add event** and set **Start date** to 2026-12-16. Keep Redemption, USD 100 and Once.
2. Select **Run forecast**. Check the USD 80 sale on December 15 and receipt on December 16. Save **Forecast JSON** before changing inputs or leaving this tab.
3. Check **Past dealing cutoff today** and run again. Expect **Infeasible** with the no-trade gap and no proposed trades.

![The outlined ladder separates pending sales from settled cash.](assets/08-forecast.png)

Uncheck **Enable forecast** to retain the draft while pausing. **Clear forecast**, loading another scenario, importing fund data or reloading clears it. Snapshot downloads and saved scenarios exclude this plan. To test a weekly or monthly floor, add a Reserve event and set **Repeat**. Dates beyond a shorter month's end move to its last day.
