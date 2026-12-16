# CashAxis engineering guide

CashAxis allocates across money market funds. Keep the optimizer usable from Node independently of the React terminal. The browser app must support offline use and keep imported observations local.

## Pinned engineering resources

Use the Git submodule commits recorded by this checkout. From the repository root, run `git submodule update --init --recursive` if the directories are empty. Run `npm run verify:pins` to check the local revisions. Do not follow the latest upstream branch during normal setup.

- [agent-skills](vendor/agent-skills/) provides the [engineering catalog](vendor/agent-skills/README.md). For implementation, start with [test-driven development](vendor/agent-skills/skills/test-driven-development/SKILL.md). Use [code review and quality](vendor/agent-skills/skills/code-review-and-quality/SKILL.md) when reviewing changes.
- [elephant-goldfish-model](vendor/elephant-goldfish-model/) provides the [design workflow](vendor/elephant-goldfish-model/README.md). For material model or architecture changes, use [EGM draft](vendor/elephant-goldfish-model/skills/egm-draft/SKILL.md) to document assumptions and [EGM review](vendor/elephant-goldfish-model/skills/egm-review/SKILL.md) to challenge them independently.

Read the relevant local instructions for the task. These resources are development references. A submodule checkout does not install plugins globally. For an intentional pin update, review the upstream change, check out the selected commit, stage the gitlink and review the submodule diff.

## Model and validation

- Keep feature computation, solver formulation and post-solve checks in engine.mjs. Keep interface controls and reports in app.jsx consistent with those calculations.
- Preserve as-of filtering, explicit units, complete rolling windows and cross-sectional normalization. Never silently relax a constraint or report an infeasible result as an allocation.
- For model changes include an independently calculable test case and a failure case. Cover LP, MIP and convex QP where affected.
- Use Node 24. Run `npm ci`, `npm test` and `npm run build`. For UI changes, check dist/index.html with synthetic data and exercise the affected controls and exports. Keep private input data out of commits.
