# Architecture decision records

Short records of significant decisions: architecture, data model, libraries, and trade-offs that are hard to reverse. Routine choices do not need one.

- File name: `NNNN-short-title.md`, numbered in order, never renumbered.
- Content: context, decision, consequences; about half a page. Start from [`0000-template.md`](0000-template.md).
- An ADR is proposed in a pull request and committed after the maintainer approves it. If it changes a rule, the maintainer updates `docs/SPEC.md`.
- Accepted ADRs are not rewritten. A later decision gets a new ADR that supersedes the old one; the old one is marked "Superseded by NNNN".

| ADR                                                         | Title                                         | Status   |
| ----------------------------------------------------------- | --------------------------------------------- | -------- |
| [0001](0001-single-package-at-repository-root.md)           | Single package at the repository root         | Accepted |
| [0002](0002-local-data-model-and-schema-migrations.md)      | Local data model and schema migrations        | Accepted |
| [0003](0003-i18next-for-ui-strings.md)                      | i18next for UI strings                        | Accepted |
| [0004](0004-design-tokens-and-bundled-fonts.md)             | Design tokens and bundled fonts               | Accepted |
| [0005](0005-service-worker-caching-and-updates.md)          | Service worker, caching and updates           | Accepted |
| [0006](0006-content-security-policy-and-licence-notices.md) | Content Security Policy and licence notices   | Accepted |
| [0007](0007-language-modules-as-validated-json.md)          | Language modules as validated JSON            | Accepted |
| [0008](0008-code-extensions-for-language-modules.md)        | Code extensions for language modules          | Accepted |
| [0009](0009-card-state-as-a-rebuildable-cache.md)           | Card state as a rebuildable cache table       | Accepted |
| [0010](0010-study-day-and-session-queue-from-data.md)       | Study day and session queue rebuilt from data | Accepted |
| [0011](0011-deleted-and-suspended-entries-as-flags.md)      | Deleted and suspended entries as flags        | Accepted |
| [0012](0012-undo-deletes-the-last-rating.md)                | Undo deletes the last rating                  | Accepted |
| [0013](0013-hidden-flag-and-hard-delete-for-categories.md)  | Hidden flag and hard delete for categories    | Accepted |
| [0014](0014-card-type-rules.md)                             | Card type rules and suspended cards           | Accepted |
