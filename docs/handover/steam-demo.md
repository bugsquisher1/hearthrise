# The Steam demo: Terms wording and switching it on

Built on `claude/project-thread-se15db`, everything off. Tyler's decisions (2026-12-24): it ends at Level 20, demo heroes carry over to the
paid game, it is up for the fest week only.

## Terms wording, for Tyler to read. NOT LIVE

The live files still say every hero is erased before Steam Early Access. That line stays for everyone else until Tyler rules on itch.io beta
heroes. It goes live with the demo, not before, in all three languages.

**Terms of Service, section 9, a new last paragraph:**

> **Heroes from the Steam demo are kept.** If you created your account in the free Hearthrise demo on Steam, your heroes, and everything they
> own and have done, carry over to the paid release on Steam. Sign in to the full game with the same Steam account to continue. The demo is
> available for a limited time. When it closes, your heroes are saved until you sign in to the full game. The erasure described above does
> not apply to them.

**Privacy Policy, section 8, a new last sentence:**

> Accounts created in the free Hearthrise demo on Steam are the exception: their progress is stored after the demo closes, so it can carry
> over to the paid release.

**EULA, after both lines that say heroes are erased:**

> Heroes from the free Steam demo carry over to the paid release (see the Terms of Service, section 9).

The Privacy Policy also needs one line that signing in with Steam stores the player's Steam account number, and that Steam is asked to confirm it.

This is a promise, and the wipe keeps it: `2027-02-25-character-wipe.sql` leaves every account with `steam_links.made_by_demo` its heroes, names,
gold, items, house, journal and finished hunts, whether or not it has bought the game. Its clan, party and chat lines go with everyone's. The
wipe pays them first what they have earned and not taken, and refuses to run while a demo account is hunting or has goods on the Market (CW-DEMO in `tests/char-wipe.mjs`). That file runs
once a database, so on one it has already wiped the next wipe is a new file with a new key: copy it from this one.

**What opening the demo costs.** Turning Steam Demo on also turns on Wipe Announced, and it stays on until the wipe is done. While it is on, an account
made in the demo can't trade on the Market or exchange Rares, even after its player buys the full game. Everyone else trades as usual. Only the wipe
turns it off: the Game Master's page refuses while the demo is open or any account it made exists, and the wipe refuses to run while it is off, or while
the demo is open. So after the wipe, turn neither switch on again unless another wipe follows. To lift the hold without one, a migration sets
`hr.char_wipe` to `done` for its own transaction and turns the flag off, as the last step of `2027-02-25-character-wipe.sql` does.

## Switching it on

1. Steam: the game's App ID, the demo's App ID and a publisher Web API key. Put both ids in `src/data/steam-sign-in.js` and the key in the
   function's `STEAM_WEB_API_KEY` secret, never in the repo.
2. Security reads S-370 and S-371.
3. Apply 2520 (after 2180 and 2181), then 2521, and re-measure live-hash.
4. Deploy the edge function `steam-sign-in`. `tools/deploy-edge.local.mjs` deploys `hr-accrue` only.
5. Open the feature switch `steam_sign_in`, then the Game Master switch Steam Demo, which turns on Wipe Announced with it (above). Turning Steam Demo off closes the demo at once: a hunt under way
   finishes and nothing new starts.
6. Steam answers 100,000 calls a day, one a sign-in from the demo and two from the game. At 50,000 in a day the server leaves an alert (`steam-calls`).
   One network is allowed 500 sign-ins a day, and 30 tickets Steam refused. Past either, everybody on that network reads "Too many attempts today. Try
   again tomorrow." until midnight UTC, so one person can shut a shared network (a university, a cafe) out.
   To raise the 30 during the fest: `node tools/new-migration.mjs steam-refused-limit`, with this body and the number wanted. It needs no client
   push and no edge deploy, and a network shut out under the old number is let in as soon as it is applied. The 500 is `c_net_day`, raised the same way.

   ```sql
   do $mig$
   declare v_def text := pg_get_functiondef('public.hr_steam_door(text,text,text)'::regprocedure); v_new text;
   begin
     v_new := regexp_replace(v_def, 'c_bad_day constant int := \d+;', 'c_bad_day constant int := 150;');
     if v_new !~ 'c_bad_day constant int := 150;' then raise exception 'hr_steam_door lost its limit'; end if;
     execute v_new;
   end $mig$;
   ```
7. `cd desktop && npm run pack:demo` builds the demo's Windows app.

Where this meets the paid shop's branch (`claude/project-thread-jbl14d`): the paid door must let in an account whose `steam_links.game_at` is set and
an open demo's accounts, and the Store must stay hidden when `window.hrSteam` is there (Steam takes payments only through its own wallet).
