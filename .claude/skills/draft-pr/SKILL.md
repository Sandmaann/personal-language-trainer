---
name: draft-pr
description: Verify the current story branch and open a draft pull request filled from the repository template.
argument-hint: '[issue-number]'
arguments: [issue]
disable-model-invocation: true
---

Prepare a draft pull request for issue #$issue from the current branch. Never merge.

1. Make sure you are not on `main` and the working tree is clean (`git status`). If not, stop and report.
2. Run `npm run check`. If it fails, stop and report the failures; do not weaken or skip tests.
3. Run the `reviewer` subagent: pass it the output of `git diff main...HEAD`, the issue number and its acceptance criteria. Fix findings that are clearly in scope; report anything you did not fix.
4. Check the acceptance criteria of `gh issue view $issue` one by one and note which test covers each.
5. Make sure docs touched by the change are updated (`docs/developers.md`, milestone assumptions under "Found during the work", README if needed). Propose an ADR if a significant decision was made and the user has not approved one yet.
6. Push the branch (`git push -u origin <branch>`).
7. Create the draft pull request with `gh pr create --draft`:
   - Title: the Conventional Commit line for the whole story.
   - Body: fill `.github/pull_request_template.md`: Summary, `Closes #$issue`, Acceptance criteria (copied from the issue, one unticked checkbox each, with the covering test from step 4), Changes, How to test (concrete steps for phone and desktop). Leave "Decisions" and "Screenshots" for the user, with short prompts on what to add. Leave the checklist unticked. Keep the "Generated with Claude Code" line. No session links.
   - Keep it short and factual; no generic phrases.
8. Report: link to the pull request, what the user should test, which checklist items need the user's own verification (offline, phone, keyboard, light/dark).
