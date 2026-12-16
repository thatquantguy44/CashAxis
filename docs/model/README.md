# CashAxis publications · Review edition 01

CashAxis is an institutional support platform for money market fund portfolio construction and decision support. These first editions use synthetic observations. They provide no historical performance study, execution service or compliance certification.

| Audience and decision | Canonical Markdown | Typeset PDF |
| --- | --- | --- |
| Quantitative validators checking the formulation | [White-Paper.md](White-Paper.md) | [White-Paper.pdf](White-Paper.pdf) |
| Cash managers comparing funding alternatives | [Business-Guide.md](Business-Guide.md) | [Business-Guide.pdf](Business-Guide.pdf) |
| Operators and platform teams using the offline app | [How-To.md](How-To.md) | [How-To.pdf](How-To.pdf) |
| Validators assessing model risk and change controls | [Model-Validation-and-Governance.md](Model-Validation-and-Governance.md) | [Model-Validation-and-Governance.pdf](Model-Validation-and-Governance.pdf) |

## Reference and evidence

Model version 0005–0007 uses [f604978a8e4e7f20f9c85b1d5af76f0ea330c1ea](https://github.com/thatquantguy44/CashAxis/tree/f604978a8e4e7f20f9c85b1d5af76f0ea330c1ea). Technical checks were performed on 2026-12-16. The December 15 demo cutoff is a synthetic observation date. The documentation branch adds evidence, tooling and lifecycle checks. It preserves the reference model and HTML.

- The [claim ledger](claims.csv) maps section IDs to source anchors, expected values and review owners. Read code anchors at the model revision. Supplemental tests, custody checks and publications live with this edition.
- The [browser capture](../../specs/0008-model-documentation/evidence/instance.json) describes the input configuration, observed portfolio, grid and sensitivity run. Follow the [Node cross-check](../../specs/0008-model-documentation/evidence/replay.md).
- The [practice files](assets/) contain only synthetic data. The [capture log](captures.csv) identifies the fixture and highlighted control for each screenshot. Orange outlines are added for orientation. They do not change the model state.
- The [review record](../../specs/0008-model-documentation/evidence/publication-review.md) separates technical findings from outstanding institutional approvals.

## Reproduce from this branch

Use Node 24, the locked dependencies, Python with Playwright, a Chromium executable and Pandoc. Run from the repository root with CHROMIUM_PATH pointing to Chromium.

```sh
npm ci
sha256sum dist/index.html
npm test
npm run qa:portfolio
python scripts/render_publications.py
```

Compare the HTML digest to the capture before rebuilding anything. The PDFs use embedded Chromium fonts and a print layout. Check page breaks, equations, tables and screenshots after rendering. PDF bytes can vary with browser version and generation time. Update Markdown first and keep rendered copies in the same change. Review the [publication impact process](../../specs/README.md#publication-impact) before modifying the application.
