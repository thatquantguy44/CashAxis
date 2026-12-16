# 0002 · Canonical handoff · Handoff

[Specification](spec.md) · [Tasks](tasks.md) · [Roadmap](roadmap.md)

## Current state and next action

M1 is complete against baseline 6a34f34. The next contributor should install the hook in their clone and read the [master handoff](../../HANDOFF.md).

## Environment and ownership

The repository maintainer owns scripts/handoff.mjs and .githooks/pre-commit. Use Git and Node 24.

## Reproduction and verification

Run npm run hooks:install, npm run handoff:sync, npm run handoff:check and npm test. Inspect the root HANDOFF.md and compare it to the unchecked tasks.

## Evidence and limitations

The isolated tests cover priority order, closure, selective staging, conflicts, idempotence and existing hook paths. The hook reads Git's index. Users of hosted editors should regenerate before pushing. CI reports differences without writing to a branch.

## Recovery and decisions

Fix source records and regenerate. To undo the installer, run git config --local --unset core.hooksPath only if the installer set it to .githooks and no later customization exists. Preserve any previous custom hook chain.
