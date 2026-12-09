# 0010: Study day and session queue rebuilt from data

- Status: Accepted
- Date: 2026-12-09
- Issue: #12

## Context

The study session (SPEC §9) shows due reviews first, then a limited number of new cards per study day; "Again" cards return in the same session, and sibling cards of one entry never appear on the same day. The session can end at any time without losing progress. "Today" needs a definition that does not split a late-night session in two.

Options for the session: keep a queue in memory (or storage) for its whole length, or derive the next card from the stored data after every rating.

## Decision

- **Study day starts at 04:00 local time.** A rating at 01:00 belongs to the previous day. The `Clock` port also gives the local UTC offset for a moment, so the domain computes the study day without browser APIs. Fixed for now; a setting can follow.
- **The queue is a pure domain function** of cards, card states, entries, today's rating events and the time:
  1. Review cards due today, earliest due date first.
  2. New cards, oldest card first, up to the daily limit (setting, default 10, 0–100). New cards first rated earlier today count against it.
  3. Learning and relearning cards due later today, at the end, so "Again" cards come back in the same session.
- **Siblings:** a card is left out today if another card of the same entry was rated today or is ahead of it in the queue. It stays due and comes back on a later day.
- **No session state is stored.** The session keeps only its start time (in the URL, `/learn?since=…`); an invalid start begins a new session, a start before today's study day is moved to its start. After every rating the queue is rebuilt from the data, so ending early, reloading or closing the app loses nothing.
- **Summary from the log:** number of cards studied since the start, and success rate = share of cards whose first answer in the session was not Again or "don't know".
- **Data access:** new port methods to list cards and card states, and to list rating events since a time; Dexie schema version 3 adds an index on `reviewEvents.occurredAt`.

## Consequences

- Building the queue reads all cards, states and entries each time (entries to leave out cards of missing, later deleted or suspended entries). That is cheap for hand-made data; large imports (M4) may need an index-based query for due cards (`cardStates.due` exists already).
- Because the queue is derived, every view of "what is due" (start page #15, statistics) uses the same function and cannot drift from the session.
- A card rated Good while learning may still be due again today (FSRS learning steps); it then reappears at the end, as in Anki.
- Changing the day start later only changes how future days are counted; no data migration.
