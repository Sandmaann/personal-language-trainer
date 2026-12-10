# 0010: Study day and session queue rebuilt from data

- Status: Accepted
- Date: 2026-12-09
- Issue: #12

## Context

The study session (SPEC §9) shows due reviews first, then a limited number of new cards per study day; "Again" cards return in the same session, and sibling cards of one entry never appear on the same day. The session can end at any time without losing progress. "Today" needs a definition that does not split a late-night session in two.

Options for the session: keep a queue in memory (or storage) for its whole length, or derive the next card from the stored data after every rating.

## Decision

- **Study day starts at 04:00 local time.** A rating at 01:00 belongs to the previous day. The `Clock` port also gives the local UTC offset for a moment, so the domain computes the study day without browser APIs. Fixed for now; a setting can follow.
- **The queue is a pure domain function** of cards, card states, entries, today's rating events and the time. Each queued card belongs to a stack (new, learning, review):
  1. Learning and relearning cards that are due now, earliest first.
  2. Review cards due today, earliest due date first.
  3. New cards, oldest card first, up to the daily limit (setting, default 10, 0–100). New cards first rated earlier today count against it.
  4. Learning cards due within the next 20 minutes (learn ahead, as in Anki), at the end.
     Learning cards due later today are not queued; the queue names the earliest of them (`nextDue`), and the session shows "next card in … minutes" until it comes. So a card with a 1-minute step does not keep coming back ahead of the others.
- **Counters:** the session shows one counter per stack (new blue, learning amber, reviews green; calm colours, no alarm red) and marks the stack of the card on screen.
- **Siblings:** a card is left out today if another card of the same entry was rated today or is ahead of it in the queue. It stays due and comes back on a later day.
- **No session state is stored.** The session keeps only its start time (in the URL, `/learn?since=…`); an invalid start begins a new session, a start before today's study day is moved to its start. After every rating the queue is rebuilt from the data, so ending early, reloading or closing the app loses nothing.
- **Summary from the log:** cards studied since the start; known at first try = share of cards whose first answer was Good or Easy, plus Hard unless the learner switches that off (default: Hard counts); first answers by rating ("don't know" separately); share of cards answered after help; session time and mean answer time; new, reviewed and repeated cards. Each detail can be hidden in the settings.
- **Data access:** new port methods to list cards and card states, and to list rating events since a time; Dexie schema version 3 adds an index on `reviewEvents.occurredAt`.

## Consequences

- Building the queue reads all cards, states and entries each time (entries to leave out cards of missing, later deleted or suspended entries). That is cheap for hand-made data; large imports (M4) may need an index-based query for due cards (`cardStates.due` exists already).
- Because the queue is derived, every view of "what is due" (start page #15, statistics) uses the same function and cannot drift from the session.
- A card in a learning step comes back once it is due (or 20 minutes early when nothing else is left), as in Anki.
- Changing the day start later only changes how future days are counted; no data migration.
