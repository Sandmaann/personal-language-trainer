# Milestone 7: Re-entry and topics

Read `CLAUDE.md` and `docs/SPEC.md` sections 9, 10 and 11 before planning. Status is tracked in the GitHub milestone `M7 Re-entry and topics`.

## Goal

Make breaks painless and topics practical: a short refresh after a pause, backlog spread over several days, "more of this" for important entries, a searchable list and sessions by category. Completes the MVP.

## Stories (one GitHub issue each)

- S8.1 Refresh after a break
- S8.2 Spread the backlog
- S5.5 "More of this"
- S4.3 Search and list
- S9.3 Learn by category

Optional if time allows: S5.4 own API key (variant B), S9.4 category overview.

## Scope

### Refresh

- After ≥ X days without a session (default 3), the start page offers "pick up again" in a friendly tone.
- Recently learned cards (default last 7 study days, max. 30) with answer visible; "knew it / didn't know".
- Refresh events do not affect scheduling; "didn't know" marks cards as priority. Also startable manually.

### Backlog

- Cap per day (default 2 × amount per study day; own default without rhythm).
- Order: priority cards, then lowest retrievability; new cards pause while a backlog exists (hint, can be switched off).
- Neutral display ("about 3 study days to catch up").

### More of this

- Button on preview items and entries; prompt for more example sentences or multiple-choice tasks with the same checks as milestone 6; result through the preview; categories inherited; amount selectable.

### Search and list

- Search by word, reading (kana), meaning; filters by type, exercise variant, level, categories (AND/OR), provenance, status.
- Per entry: next due date, number of reviews, errors; bulk category changes.

### Learn by category

- Session filtered by one or more categories, optionally by status and variant.
- Modes "due first" (normal scheduling) and "go through topic" (refresh events, no scheduling effect).

## Out of scope

- Rhythm-aware scheduling and quota hints.
- Statistics beyond the optional category overview.

## Acceptance criteria

- After the configured pause, the refresh is offered; refresh events leave scheduling unchanged (test).
- With more due cards than the cap, only the cap is shown and the rest moves to following days in the specified order (test).
- New cards pause during a backlog and resume afterwards.
- "More of this" results inherit categories and pass the same validation as milestone 6.
- Filters combine correctly (AND/OR) (test).
- "Go through topic" does not change any card's due date (test).

## Assumptions

Agreed in the plan:

- (filled in during planning)

Found during the work:

- (filled in during implementation)

## To agree on in the plan

- Whether "go through topic" counts towards the learning rhythm.
- Defaults for pause length, refresh size and cap after the first weeks of use.
- Which optional stories are included.

## After this milestone

Four weeks of real use as the MVP test: daily learning replaces Anki, review success rate ≥ 85 %, at least 50 own sentences created via AI, a 20-card session feels smooth on a phone.
