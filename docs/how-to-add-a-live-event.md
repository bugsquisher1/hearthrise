# How to add a live event

**Most events need none of this.** The Game Master window has an Events page (2060-gm-events.sql): pick Level XP or one ground's Rare Drop Chance, +10% to +25%, a start and an end in your own time, a name, a line for System chat, the tree and the snow. No release, no code. The steps below are for an event that repeats, or one longer than 14 days.

## The page and this file

- Page events live in `hr_gm_events` and their ids start `gm_`. The generated catalogue never touches that table, and it refuses an id that starts `gm_`.
- The two can't overlap. The page refuses an event over a catalogue one and names it. A catalogue file that would run into a page event fails whole when it is applied: end or move the page's event first.
- A name and a line come with the event, in English and, if written, Portuguese and Polish. A blank one shows the English. The sentences around them ("starts in", "Ends in") are the client's own, already translated.
- **A stop or a new end lands on a whole minute at least 40 seconds ahead**, so nothing already shown or paid moves. A hunt settled later, a closed browser too, is paid for the event's own minutes up to its final end (`tests/gm-events.mjs` GE-VIEWED, GE-CLOSED, GE-LATE).
- Only the account in `hr_gm_accounts` gets an answer. Everything it does is in `hr_gm_log`.

Written after the first one, the Christmas event of 2026-12-25 to 2027-01-02 (+25% Level XP on every hunt). Everything below is a row and its words. No engine deploy, no new server function.

## The steps

1. **Read the calendar first.** `src/data/live-events.js` holds every event, and the live rows are in `hr_live_events`. Check the switch too (`hr_feature_switches`): `event_xp_bonus` and `event_ground_finds` have been on for everyone since 2026-12, `event_world_boss` was off on 2026-12-24.
2. **Add the row** to `LIVE_EVENTS`.
   - A repeating event uses `offsetDays` and `everyDays`.
   - A holiday uses `from`, a whole UTC hour, and `everyDays: null`. US Central midnight is 06:00Z in winter and 05:00Z in summer.
   - No event is over +25%, and no two that pay may run at once. The generator refuses both.
3. **A holiday longer than 168 hours is two or more rows that meet exactly.** Give each later row `joins: '<the row before>'` and the same `words`. Players see one event, one countdown, one start line and one end line.
4. **If a world boss's weekend falls inside it**, name him in `beside`. He moves no number, so nothing adds up.
5. **Add the words** to `WORDS`, and the two chat lines to `src/data/server-words.js` (`TOWN_LINES`, and `PAST_LINES` for the line that names a time). `{last}` is the day and time the whole event is over. Then add the Portuguese and Polish rows (`src/data/text/<language>/data/more-words.js` and `server-words.js`); `node tests/lang-pack.mjs` names what is missing.
6. **Set `OUT_NAME`** in `tools/gen-live-events.mjs` to a new file number and run it. The file rewrites the whole catalogue, so compare it with the last one: only your rows may differ. Add its note in `supabase/migration-notes/` and a row in `docs/design/redesign/13-security-list.md`.
7. **Run the checks**
   - `node tools/gen-live-events.mjs --check` and `--selftest`
   - `node tests/live-events.mjs`, `tests/live-events-window.mjs`, `tests/lang-pack.mjs`, `tests/schema-drift.mjs`
   - `node tests/restore-census.mjs --write` (the row count moved) and `node tools/balance-program/levers.mjs --write`
   - `node tests/read-receipts.mjs --list FILE`, read by someone who wrote none of it
   - `node tools/build-site.mjs --check` (the first load is close to its ceiling)
8. **Ship the client and the rows together, before the start.** Rows first is safe: a game without the words shows no sign and prints the chat line in English. The start line is only said if the rows are in within an hour of the start.

## Stopping one early

Set `event_xp_bonus` to `off`. It stops at once. Level XP already settled stays, and kills not yet settled are paid without the event. The switch holds the Hearthrise too, so turn it on again before the next one.

## What was awkward the first time

- The server holds a window to 168 hours, so an eight day event needed `joins`.
- Every row used to hang off `CALENDAR_ANCHOR`, a Friday noon, so a date before it could not be written. `from` is for that.
- The announcer would have said "over" and "started again" at the join. The generated file marks those two edges as already announced.
- The Analyzer named every event's Level XP "Hearthrise". It says "Event XP" now, which is right for all of them.
- Any branch that regenerates the catalogue must already hold the running event's rows, or its file deletes them.
