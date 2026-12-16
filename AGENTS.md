# CashAxis engineering guide

CashAxis allocates across money market funds. Keep the optimizer usable from Node independently of the React terminal. The browser app must support offline use and keep imported observations local.

## Start and finish every session

1. Read [HANDOFF.md](HANDOFF.md) first. Check the branch and working tree. Run `npm run handoff:check` before relying on the queue. If it is stale, reconcile the source records and preserve other contributors' edits. Follow the user's current request first, then the highest unblocked priority.
2. Open the linked spec, tasks and handoff before changing work. On a fresh writable clone run `npm run hooks:install` once. Preserve any existing hook chain. Hosted editors and API commits must use the explicit sync command.
3. When priorities, ownership, evidence or blockers change, update the affected spec's tasks.md and handoff.md in the same change. Use [P0] through [P3] after task IDs. Mark dependencies with [blocked] and state who can unblock them. Close tasks only with evidence. Keep the current-state section concise with the next action, owner and decision needed. Review blocked dependents when closing a task.
4. Before handoff, run `npm run handoff:sync`, inspect the diff, include HANDOFF.md with the source records, then run `npm run handoff:check` and `npm test`. When committing only part of a change, stage the intended source records and let the hook generate the matching master. Never edit the generated master by hand. Do not put private observations, credentials or sensitive details in the queue.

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

## Specification contract

For every new CashAxis spec, follow [the specification standard](specs/README.md). Before implementation, run `npm run spec:new -- NNNN-lowercase-slug "Title"` with an unused four-digit ID. Use the four linked [templates](specs/_template/) and [initial build](specs/0001-initial-build/spec.md) as the example. Keep the package together through review and handoff.

- [spec.md](specs/_template/spec.md) defines the decision, scope, requirements and measurable acceptance.
- [tasks.md](specs/_template/tasks.md) tracks owners, dependencies, checks and evidence.
- [roadmap.md](specs/_template/roadmap.md) defines milestones, risks and release boundaries.
- [handoff.md](specs/_template/handoff.md) records the tested revision, next action, limitations and recovery.

Keep all required sections, link R/AC/T/M identifiers and update the same package as work advances. Run `npm run spec:check` and `npm test` before delivery. When using the pinned design workflow, incorporate its conclusions into this package. Supplemental review artifacts may live under the spec's evidence directory.

## Documentation is part of delivery

Assess the four [publications](docs/model/README.md) during design, implementation, review and release. Record the [publication impact](specs/README.md#publication-impact) in the affected handoff. Include the affected Markdown, claim evidence, refreshed screenshots and rebuilt PDFs with behavior changes. Explain any no-impact determination. Preserve each publication's model version, source commit, HTML checksum and validation date. Reproduce the relevant synthetic cases and have a fresh reader check changed claims. Record outstanding discrepancies in the canonical queue before release.
