# Milestone 3: Everyday use

Read `CLAUDE.md` and `docs/SPEC.md` sections 6 and 9 before planning. Status is tracked in the GitHub milestone `M3 Everyday use`.

## Goal

The app is usable every day: start a session with due and new cards, create and edit own entries, organise them with categories and see what is due today.

## Stories (one GitHub issue each)

- S3.5 Study session
- S4.1 Create an entry manually
- S4.2 Edit and delete an entry
- S9.1 Manage and assign categories
- S6.1 Start page: today and this week
- S3.10 Undo the last rating
- S3.9 Configure keyboard shortcuts
- S4.4 Card types per entry
- S4.5 Progress per entry

## Scope

### Study session

- Due reviews first, then new cards (new cards per study day in settings).
- "Again" cards return in the same session; sibling cards not on the same day.
- End at any time without losing progress; short summary (count, success rate).

### Entries

- Forms per entry type with fields from the language module, live furigana preview.
- Duplicate warning (same word and reading) with a link to the existing entry.
- Edit all fields, also directly from the learning view; card progress is kept.
- Delete only after confirmation; log events are kept. "Suspend" as an alternative to deleting.

### Categories

- Category picker with search; create `Group: value` or `value` inline.
- Management page: rename, merge, delete (with count of affected entries); system categories can be hidden but not deleted.
- System categories translated; own categories as entered.

### Start page

- Due cards, new cards today, done today; large "start learning" button; shortcut "add own sentence".
- Placeholder for learning-rhythm progress (filled in milestone 6).

## Out of scope

- Search and filter list (milestone 7).
- Category-based sessions (milestone 7).
- Imports and profile wizard (milestone 4).

## Acceptance criteria

- A session shows due cards before new cards and repeats "Again" cards until rated otherwise.
- Sibling cards of one entry never appear on the same day.
- Ending a session early keeps all ratings made so far.
- Creating an entry creates its cards; a duplicate triggers the warning.
- Editing an entry keeps its card progress; deleting keeps its log events.
- Categories can be created, assigned, renamed, merged and deleted as specified.
- The start page counts match the data (test with in-memory adapters).

## Assumptions

Agreed in the plan:

- Routes: `/entries/new` (create), `/entries/:id` (read view, edit dialog), `/learn?since=…` (session).
- #13: Categories are picked from existing ones; the categories of the most recently created entry are preselected (derived, not stored; setting, default on). Creating categories comes with #16.
- #13: Duplicate warning in two levels per entry type: main field = first required target-language field, answer field = first required source-language field. Strong: same main field including reading (needs "Save anyway"). Light: same written form with another reading, or same answer (hint only). Deleted entries are ignored. Field length limited to 2000 characters.
- #13: The form is a standalone `EntryForm` without data access, reused in #14's edit dialog.
- #12: A study day starts at 04:00 local time. New cards per study day default 10 (setting 0–100); cards first rated today count against it.
- #12: Queue order: due reviews, new cards, then learning/relearning cards still due today (so "Again" cards return until rated otherwise). A card stays out today if a sibling was rated today or is already queued.
- #12: The session keeps only its start time; the queue is rebuilt from the data after every rating. Summary from log events since the start: number of ratings and share of first answers per card that were not Again or "don't know". After a rating the next card follows right away.
- #12: Mixing in multiple choice stays open until M5.
- #14: Deleted entries get `deletedAt`, suspended entries `suspended` (per entry); log and card state stay. Editing, suspending and deleting happen in a reusable `EditEntryDialog`; in the session the same card shows the new content after saving. Card keys pause while a dialog is open.
- #58: Keyboard shortcuts on the subpage `/settings/keyboard`; all actions changeable, including furigana and undo. A key already in use offers "Swap keys" or "Cancel"; nothing is saved before the choice. Esc (cancels capture) and Tab (focus) cannot be assigned. Overrides store only keys that differ from the defaults; reset clears them. The touch-device note is shown via media query. SPEC §12 lists all default keys (maintainer decision).
- #16: Category management on `/settings/categories`. Hidden is a flag on the category (system categories only); a hidden category stays on its entries and is only left out of the picker. Deleting an own category removes it from all entries (also suspended and deleted ones) and removes the record (hard delete). Only own categories can be renamed, merged away or deleted; a system category can be a merge target. `Group: value` splits at the first colon; matching ignores case and surrounding spaces, and system categories match in every module language. Categories created in the entry form are saved immediately. Renaming to an existing name is refused with a hint to merge. Own categories in Japanese script get `lang="ja"` via a module extension.
- #15: Start page counts come from the session queue (ADR 0010): due = learning (incl. waiting) + reviews, new = the session's new counter; done today = distinct cards rated since the study day started, also if their entry was deleted since. No rhythm section until M6 (S6.2). "Add own sentence" links to `/entries/new`. Nothing due shows "All done for today"; a waiting learning card shows when the next one comes and keeps the button. The page reloads on open and when the tab becomes visible again, no live watching. Extra training outside FSRS is a separate story.
- #54: Card types come from entry > category > setting per entry type > module default (`createdByDefault` on the card type, missing means on); at least one type. Several categories with different rules: union. The default per entry type lives in settings (only differences), the rule per category on the category record (deleted with it; a merge target keeps its own). Removing a direction suspends its card (`suspended` on the card, log kept); reselecting it resumes that card with its progress; a never-created direction starts fresh. The last direction cannot be removed. Changed rules apply to new entries only. Settings page `/settings/card-types`.
- #55: Progress of an entry is computed on request from its cards, cached states and log, never stored. Status: new (no active card rated), learning, learned (all active cards in the review phase; a lapse makes it learning again). Suspended cards are left out of the combined values and listed as paused in the details per direction (collapsed, card type labels from the module). Success rate = share of all ratings not Again or "don't know"; Hard follows `hardCountsAsKnown`; refresh events are ignored. Next review = earliest due date of the active rated cards. Start page: "Reviews due" counts cards, "New" and "Done today" count entries. The session summary stays per card. Shown on the entry page; the search list follows with #30.

Found during the work:

- #13: The form keeps entry type and categories after saving and only empties the fields, for entering several words in a row.
- #13: Duplicate links show the main field of the existing entry with its readings. The check runs on every change; data is local, so there is no delay.
- #13: `watchSettings` now passes every saved value through the settings schema, so new optional settings need no change there.
- #13: The duplicate check loads all entries on every change. Fine for hand-made data; after a large list import (M4) it may need a short delay or an index.
- #13: Category checkboxes have no `lang`; own categories in Japanese would lack it. Solved in #16 with the module extension `isTargetScript`.
- #12: Reading all cards, states and entries for every queue rebuild is a known cost (maintainer: keep an eye on it); revisit after large imports (M4).
- #12: A card whose cached state was lost counts as new in the queue until it is rated again; `rateCard` then rebuilds its state from the log.
- #12: With the FSRS defaults a new card rated Again is due again after 1 minute and Hard later the same day, so both come back at the end of the session; Good and Easy move it to review in days (checked: Good → 4 days, Easy → about 7 weeks).
- #12: The multiple-choice criterion stays open until M5.
- #12 (maintainer feedback after a first session): "Known at first try" counted Hard as known, which looked wrong after answers of 1 and 2; Hard stays counted by default but is now a setting. The summary gained first answers, help share, time and new/reviewed/repeated cards, each can be hidden. "N cards left" was misleading because learning cards with a short step kept coming first; the session now shows counters per stack, keeps learning cards until they are due (20 min learn ahead) and says when the next one comes (ADR 0010 updated).
- #12: The learning counter includes cards waiting for later today, so the waiting view does not say "0 learning". In the summary a card counts as new only if all its ratings fall in this session; a card first rated in an earlier session the same day counts as reviewed, and a card whose cached state was lost counts as new. Session time runs from the session start to the last rating, waiting included.
- #14: Suspended entries still trigger the duplicate warning; deleted ones do not.
- #14: After saving an edit in the session, the same card starts again at its question; resuming a suspended entry from the session is not offered (it is not in the queue).
- #14: A deleted entry cannot be restored from the UI yet.
- #65: Undo is offered on the card, while waiting and on the summary after the queue ran out, but not after "End session". After a reload it still works, because the session start is in the URL. Undoing the only rating of a card turns it back into a new card; if the queue holds it back (a sibling rated today, entry suspended or deleted since), the first queued card shows instead. Rating and undo run one at a time; input during the other is ignored.
- #58: Extras are labelled "Extra 1–3 (after flipping)" on the keyboard page, since "Help" names the step before flipping. The page lives in `pages/` like the other settings subpages. A key pressed with Ctrl, Alt or Meta is refused. Space as the new key must not re-activate the button on keyup; jsdom cannot show this, so it needs a check in a real browser. A key that would clash is described by its action only ("already used for Undo last rating"), not by the key name.
- #15: The start page loads its numbers itself (not watched); `visibilitychange` triggers a reload. "Start learning" and "Add own sentence" are links, so a new base component `ButtonLink` gives them the button look. While a learning card waits, "Start learning" stays because the waiting card counts as due.
- #15 (maintainer decision after review): "Add own sentence" preselects the sentence type via `/entries/new?type=sentence`. `sentence` is a fixed entry type ID convention across modules, not a module format field; without such a type the plain form opens.
- #16: A category whose group matches a system group (own `Level: X`) is listed in that group in the picker. Typing the name of a hidden system category selects it without unhiding it. Mixed labels such as `Topic: 料理` get `lang` for the whole label. The category list is loaded when the page opens and after each change, not watched.
- #54: The Japanese module keeps every card type on by default; `createdByDefault: false` is only used in tests so far. The module schema now requires at least one default card type per entry type.
- #54: A direction added later gets the time it was added as `createdAt`, so it lines up behind older new cards. A suspended card rated today still keeps its sibling out and counts against the new-card limit.
- #54: The entry form hides the choice for entry types with a single card type; the last chosen direction is disabled with a hint. The defaults follow type and categories until the learner touches the directions; a new entry type starts over. Directions the learner changed carry over to the next entry after saving, like type and categories.
- #54: The settings page lists only entry types with more than one card type. A new category rule starts with the current default of the entry type; hidden categories are not offered. A new base component `Select` picks the category.
- #55: Showing progress never writes data: an outdated or missing card state is rebuilt from the log for the view only. If the scheduler cannot load, the cached state is used as it is, and a card without one shows as new.
- #55: "Known" and "Next review" appear only after the first rating; "Next review" says "Today" when the entry is due before the study day ends (overdue included). Entries with one direction show no details. Removed directions are labelled "paused", like in the edit dialog.
- #55: The check whether a cached state matches the log moved from `rateCard` to the domain (`matchesLog`), so both use cases share it.
- #55: Because the queue never shows siblings on the same day, "New" and "Done today" on the start page show the same numbers as before in normal use; they differ only when sibling cards were rated on the same day by another path.

## To agree on in the plan

- Page structure and routes.
- Default number of new cards per study day.
- How deleted entries and orphaned log events are represented.
