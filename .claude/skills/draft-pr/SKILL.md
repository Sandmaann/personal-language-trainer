---
name: draft-pr
description: Verify the current story branch and open a draft pull request filled from the repository template.
argument-hint: '[issue-number]'
arguments: [issue]
disable-model-invocation: true
---

Prepare a draft pull request for issue #$issue from the current branch. Never merge, never mark the pull request as ready for review.

1. Make sure you are not on `main` and the working tree is clean (`git status`). If not, stop and report.
2. Run `npm run check`. If it fails, stop and report the failures; do not weaken or skip tests.
3. Draft the pull request title: the Conventional Commit header for the whole story, at most 72 characters. Check it with `npx commitlint` (pass the title on stdin).
4. Run the `reviewer` subagent. It can only read files, so pass it everything it cannot get itself: the output of `git diff main...HEAD`, the output of `git log main..HEAD` (full commit messages), the drafted pull request title, the issue number and its acceptance criteria. Fix findings that are clearly in scope; report anything you did not fix.
5. Check the acceptance criteria of `gh issue view $issue` one by one and note which test covers each.
6. Make sure docs touched by the change are updated (`docs/developers.md`, milestone assumptions under "Found during the work", README if needed). Propose an ADR if a significant decision was made and the user has not approved one yet.
7. Push the branch (`git safepush -u origin <branch>`).
8. Create the draft pull request with `git later gh pr create --draft --title "<title>" --body-file - <<'EOF' … EOF` (keep `--draft` as the first flag after `gh pr create`):
   - Body: fill `.github/pull_request_template.md`: Summary, `Closes #$issue`, Acceptance criteria (copied from the issue, one unticked checkbox each, with the covering test from step 5), Changes, How to test (concrete steps for phone and desktop).
   - "Decisions": fill it with the decisions made in this story, one bullet each: what was decided and why, with links to ADRs or SPEC sections where they exist. Include decisions the user made during planning and review. Leave "Screenshots" for the user with a short prompt on what to add.
   - Leave the checklist unticked. Keep the "Generated with Claude Code" line. No session links.
   - Keep it short and factual; no generic phrases.
9. Report: link to the pull request (if push and pull request were queued, say so instead; the pull request appears once they have run), what the user should test, which checklist items need the user's own verification (offline, phone, keyboard, light/dark).
