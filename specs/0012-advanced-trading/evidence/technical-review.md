# Integrated technical review · Specs 0009, 0010 and 0012

Review edition 02 uses model [dee0d3a](https://github.com/thatquantguy44/CashAxis/tree/dee0d3acd0f7b2794eeaab95046e60a91ec4e503). Run the full validation suite from the branch tip, where the [capture](instance.json), [cross-check](replay.md) and new editions accompany that unchanged HTML. Use synthetic inputs only.

| Challenge | Evidence and outcome |
| --- | --- |
| Restore and compare two portfolio versions | scripts/qa_workflows.py restores only the opted-in record after reload, detects a modified name and reproduces an imported alternative. |
| Reconcile accounts and mandates | scenarios.test.mjs checks independent version sequences, duplicate fingerprints, live holdings preservation, prior revisions and cutoff safety. |
| Diagnose conflicting policy | diagnostics.test.mjs covers independent conflicts, partial analyses, discrete counts and numeric boundaries. The UI preserves the invalid 70% daily floor while demonstrating a feasible limit near 60%. |
| Check trading and group policy together | workflows.test.mjs replays a USD 100 withdrawal from a USD 1,000 opening book with a delayed source, locked position, named source group and USD 25 tickets. Gross sale is 50 shares at NAV 2. A 65% family cap fails and the diagnostic estimates a feasible cap near 66.667%. |
| Challenge numerical scale | Independent review reproduced false infeasibility for a cent-sized MIP lot and a QP failure for a USD 1,000.01 withdrawal on USD 100 million. Continuous exact withdrawals now eliminate gross leg variables. MIP lot models retain default integer tolerance and verify reconstructed legs. trading.test.mjs covers both and rejects an off-grid request. |
| Challenge the publications | Independent technical readers checked W07–W08, B06, U08–U10 and V06 against the model. B06 identifies the required 100% common cap. W08 specifies MIP requirements. U10 now has its own USD 100 demo check. Seven screenshots and the replay evidence were regenerated. |

The solver uses end-of-day netting, user-supplied offsets and external fees. Local storage provides no encryption or permissions. No live account was loaded. Institutional release review under 0008/T05 remains open.
