# Edition 03 technical review · 2026-12-16

Reference model 780e9a263d366ce1fc04c20370b645302f7d29f3. The [captured instance](instance.json) includes Forecast JSON and the reference allocation. Use [replay](replay.md) to compare the offline browser with Node. Signed zero is serialized as zero by JSON.

## Evidence

- Checked the default browser export, all eleven grid points and the daily sensitivity check against the prior reference. The core allocation and research results were unchanged.
- Ran the six planner cases and the offline forecast walkthrough. The USD 80 sale settles the next business day. The missed cutoff prevents a funded path. Snapshot exports stayed identical before, during and after a failed forecast.
- A design challenge identified risks in credit timing, calendar closure, overlapping reserves and stale outputs. The implementation checks the daily balance identity, excludes late sales, takes the maximum reserve and invalidates the proposal on edits.
- A fresh technical reader reviewed W09, B07, U11 and V07 against source and reproduced the operating example. B07 now distinguishes settled sales from other cash sources and the first no-trade gap from an unavoidable shortfall.
- Recaptured eight offline screens and checked PDF pagination and new sections. The conflict capture waits for completed analysis.

## Decision

Suitable for synthetic review. Fixed relative weights and a common settlement calendar limit applicability. No historical return claims. Model, portfolio and validation owners must still complete 0008 T05 before release.
