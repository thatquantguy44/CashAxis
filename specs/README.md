# CashAxis specifications

[0001 · Initial build](0001-initial-build/spec.md) is the worked example. Each numbered folder is one change. Use the directory listing as the index. Choose a new ID and a short lowercase slug.

```sh
npm run spec:new -- 0002-example-change "Example change"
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
