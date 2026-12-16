# Review edition 01 · 2026-12-16

The independent technical reviews used the source, the pinned browser result, analytical calculations and the publication drafts. [Publication index](../../../docs/model/README.md) · [Ledger](../../../docs/model/claims.csv)

| Review | Finding | Response |
| --- | --- | --- |
| Mathematics and business | Gross QP was ambiguous. Minimum window rules needed clarification. | W02 and W05 specify coverage and LP/MIP eligibility. Independent arithmetic reproduced the synthetic yield concessions and marginal slope. |
| Operator workflow | Two share controls could be confused. The Markdown needed a checksum. | U04 identifies Sell by and Size. The edition metadata is present in Markdown and PDF. U07 identifies the shell. |
| Validation and governance | Analytical case identifiers differed. Dollar scaling and fixture changes needed checks. | Added V02 and V03 alignment, dollar assertions and tests for a missing or misplaced publication assessment. |
| Ledger audit | B01 referenced the wrong test, W03 used different quantities from the original mandate test and U03 omitted the mandate cases. | Corrected the sweep anchor, added an exact five-point breach test and recorded hard, soft and empty-scope outcomes. |
| Drift exercise | Change a label and replace the observed yield in disposable in-memory copies. | scripts/publications.test.mjs rejects both and checks all document IDs, model digest and screenshot hashes. |

All four PDFs were rendered from Markdown. Review covered page previews, math rendering, image inclusion and headings. Browser interaction tests ran offline against synthetic data. An independent source review does not substitute for a fresh operator using the guide without assistance. Portfolio, model and validation owners have not signed off. Keep T05 open for those release decisions.
