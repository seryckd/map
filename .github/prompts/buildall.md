---
description: Implement all planned tasks without stopping between them
---

Use the agent-skills:incremental-implementation and agent-skills:test-driven-development skills.

Use this once a spec exists and you want to collapse all the incremental builds into one run. It removes the manual stepping between tasks — not the verification. Every task still earns a passing test and its own commit.

1. Require a spec and a plan. Ensure that a valid spec exists at a known path (SPEC.md at the repo root, docs/SPEC.md, or a file under spec/) and that a plan is available in tasks/plan.md. If either is missing, stop and instruct the user to provide them before proceeding.
2. Establish a clean baseline. Run `git status --porcelain`. If there are uncommitted changes outside the expected planning artifacts (SPEC.md, docs/SPEC.md, spec/*, tasks/plan.md, tasks/todo.md), stop and ask the user to commit, stash, or confirm how to handle them. Autonomous per-task commits must not absorb unrelated local work, or the clean-rollback guarantee breaks.
3. Execute every task in dependency order using each task's declared dependencies; if they aren't explicit, execute in the order the plan lists them. For each task, run the full default loop above (RED → GREEN → regression → build → commit → mark complete). Stage only the files that task touched plus its task-status update — never `git add -A` blindly — and make one commit per task so any point is a clean rollback.
4. Stop and ask the user (do not push through) when:
- a test can't be made to pass or the build breaks without an obvious fix → follow the agent-skills:debugging-and-error-recovery skill
- the spec is ambiguous, or a task needs a decision the spec doesn't cover
- a task is high-risk or irreversible — auth/permission changes, destructive data migrations, payments, deletions, deploys, anything touching secrets, or anything you can't undo with `git revert` → follow the agent-skills:doubt-driven-development skill and get explicit sign-off before continuing
After the user resolves a blocker, they re-invoke /build auto — it resumes from the next pending task.
5. Summarize at the end: tasks completed, tests added, commits made, and anything skipped, flagged, or left for the user.

If any step fails, follow the agent-skills:debugging-and-error-recovery skill.
