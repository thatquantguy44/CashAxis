# CashAxis specifications

[0001 · Initial build](0001-initial-build/spec.md) is the worked example. Each numbered folder is one change. Use the directory listing as the index. Choose a new ID and a short lowercase slug.

```sh
npm run spec:new -- 0003-example-change "Example change"
npm run spec:check
```

The generator creates a draft with four linked Markdown files. The check intentionally fails until the prompts are replaced. Copy an existing package only for reference. Use the generator to avoid carrying forward old decisions or completed tasks.

| Required document | Source template | Authoring rule |
| --- | --- | --- |
| Specification | [spec.md](_template/spec.md) | State the decision, boundary, behavior, failure cases and measurable acceptance criteria. |
| Tasks | [tasks.md](_template/tasks.md) | Link each requirement to an acceptance check, owner, dependency and task. Mark complete with evidence. |
| Roadmap | [roadmap.md](_template/roadmap.md) | Sequence milestones by dependency and exit evidence. Separate future options from committed scope. |
| Handoff | [handoff.md](_template/handoff.md) | Identify the verified revision, next action, reproduction, results, open decisions and rollback. |

Keep the four filenames and level-two headings in template order. Use level-three headings for detail. Put extra evidence in a subdirectory such as `evidence/`. Keep credentials and private data out. Use R01, AC01, T01 and M1 style identifiers within each package. Explain any inapplicable section explicitly. Update the handoff when responsibility changes and the tasks when evidence changes.

The local check runs in `npm test`. It validates numbered folders, headings, content, sibling links, IDs and traceability across the four documents. It cannot establish that evidence is true or confer release approval. When evolving the standard, update templates, validator tests and affected packages together.

## Master handoff

[HANDOFF.md](../HANDOFF.md) is the canonical reading view. Edit the numbered source records. The generator lists all unchecked tasks, groups blocked tasks separately, copies each active handoff's current-state section, and links closed specs for reference. A package closes when every task is checked. A fingerprint covers all four source files in every numbered package. Git history supplies dates and authors.

Use one task per line under Work breakdown. The rank follows the ID. Add the optional blocked marker after the rank.

```md
- [ ] T01 [P0] · Release engineer · Restore the broken build. AC01.
- [ ] T02 [P1] [blocked] · Validator · Waiting for T01 to restore the build. AC02.
```

P0 is urgent, P1 is current work, P2 is planned work and the default, and P3 is deferred. Ties use ascending spec number and task number. The first unblocked row is the suggested next action. Dependencies in prose are never inferred. Update the marker and current-state paragraph when conditions change. Reopen a checked task to put it back in the queue.

### Local and hosted updates

Run `npm run hooks:install` once per clone to set the local Git hooks path to .githooks. If custom hooks already exist, retain them and call `node scripts/handoff.mjs staged` from the existing pre-commit chain, propagating errors. Installation is explicit. The hook validates the staged spec snapshot and adds only the derived master. It refuses to overwrite divergent manual edits. Move any notes to the source records before regeneration.

For a full update or a hosted commit, run `npm run handoff:sync`, review and stage the source changes and HANDOFF.md, then run `npm run handoff:check`. Sync replaces the entire master using the working tree. For partial commits leave the master alone and stage only the intended source changes. The hook builds from Git's index. The working-tree check can still report drift when a second change remains unstaged.

Pull requests and main pushes run a read-only freshness check. Resolve failures locally by updating the source records and regenerating. CI does not push changes or set branch protection.

## Publication impact

Every new spec and change to application code, data fixtures, dependency manifests or the offline build needs an assessment. Add a fresh line to the applicable handoff under Recovery and decisions. For example, use one of these forms with the actual publication names and reasoning.

- `Publication impact — White Paper, Business Guide, User Guide, Validation Report — Recheck the new turnover formula against the gross-trade example and update its screenshots.`
- `Publication impact — None — The internal refactor preserves the public interface and numerical results in the reference suite.`

Write the line without a list marker. The installed handoff hook reads staged changes. The PR check compares the merge result with its first parent. Hosted editors can run `node scripts/handoff.mjs impact origin/main` on committed changes. This checks the presence of an assessment. Reviewers check its accuracy and the corresponding edits to the documents, claim ledger, validation evidence, version metadata, screenshots and PDF editions. Refresh the canonical handoff. Hold release on unresolved material discrepancies.
