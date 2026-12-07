---
name: plan-story
description: Plan a story from a GitHub issue, wait for approval, then record the plan on the issue and the assumptions in the milestone document.
argument-hint: '[issue-number]'
arguments: [issue]
disable-model-invocation: true
---

Plan the story in GitHub issue #$issue. Do not change any code in this step.

1. Read the issue: `gh issue view $issue`.
2. Read `CLAUDE.md`, the SPEC sections listed in the issue notes and the milestone document linked there.
3. Check for open points: anything unclear, contradictory or missing in issue, milestone or SPEC. Ask about them before planning; do not guess.
4. Present the plan in chat:
   - **Goal** in one sentence.
   - **Approach:** which layers and files are affected (domain, application, adapters, ui), new or changed ports, data model changes.
   - **Tests:** which acceptance criteria become which tests (unit, component, contract).
   - **Steps:** small, reviewable commits in order, each with its Conventional Commit header (at most 72 characters). Every commit ends with `Refs #$issue` and the co-author trailer.
   - **Assumptions** you are making.
   - **Decisions worth an ADR**, if any (architecture, data model, libraries, hard-to-reverse trade-offs).
   - **Out of scope** for this story.
   - For the user: explain unfamiliar tools or patterns briefly with a .NET comparison where it helps.
5. Wait for explicit approval. Adjust the plan if the user asks for changes.
6. After approval:
   - Post the approved plan as a comment through stdin, without a file outside the repository: `gh issue comment $issue --body-file - <<'EOF' … EOF`.
   - Add the agreed assumptions under "Assumptions → Agreed in the plan" in the milestone document.
   - Create the feature branch from an up-to-date `main`: `git switch main`, `git pull --ff-only`, `git switch -c $issue-<short-name>`. Uncommitted milestone changes move to the new branch and are committed there.
7. Stop and report: branch name, link to the issue comment, next step.
