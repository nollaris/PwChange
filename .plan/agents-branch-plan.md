# AGENTS.md Branch and Merge Plan

## Goals

- Commit the repository agent instructions.
- Push the dedicated branch to `origin`.
- Merge the instructions into all repository branches.

## Scope

- Add `AGENTS.md`.
- Create and use `.plan\agents-branch-plan.md`.
- Update local `main` and feature branches with the committed instructions.
- Push the dedicated branch and merged local branches to `origin` when remote branches exist.

## Steps

1. Commit `AGENTS.md` and this plan on `chore/add-agent-instructions`.
2. Push `chore/add-agent-instructions` to `origin`.
3. Merge the dedicated branch into each local branch.
4. Push changed local branches to `origin`.
5. Verify all target branches contain `AGENTS.md`.
