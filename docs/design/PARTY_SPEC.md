# Party spec (Game Designer, 2026-10-19)

Trigger: Tyler, live with Andy: "the party system is confusing and broken all together."
Sources: rulings-of-record (party, accounts, hunts), prototypes/hunt-sim (party board, follow/regroup), origin/main
src/shell/windows/party*.js, widgets/party-panel.js, session/party-sections.js, app/character-strip.js,
data/social-menu.js, menu-providers.js, migrations 2026-10-23-hunt-party.sql and 2026-10-25-party-invites.sql.

## Why it feels broken (root causes found in code)
1. Two parsers read the one `party` section. The Party window (party-sections.partyMembershipOf) needs `self_seat`;
   the Party panel (hunt-sections.partyOf) drops any member without a hunt `unit`. In town nobody has a unit, so a
   partied player sees "Not in a hunt." The party exists; the panel hides it.
2. Town presence hides "self" by ACCOUNT id (town-presence.js `w.id === self`). A sibling shares the account id, so your
   own second character is never drawn. The hunt peer drawing probably filters the same way (unverified).
3. Many doors to one act: Hunts "With a party", Party window "Make a party", the finder, typed-name Invite, right-click
   Invite, and a "Bring" list for own characters. The player cannot tell which is the real one.
4. The party is bound to a hunt ground when MADE, before anyone is in it. Pick ground first, invite after: backwards.

## 1. The journey
1. Right-click any player (town, chat, friends) -> Invite to party. The first invite makes the party; you lead.
2. Your own other characters are tabs in the character strip. Right-click the tab -> Invite to party. Same account, so
   no accept step: it joins at once. A sibling already in a hunt is greyed with the reason.
3. A stranger sees a toast anywhere in the game: Join / No thanks. Accepting seats them. Invites expire (server TTL).
4. The Party panel is on screen the whole time you are partied, in town and in the hunt: one row per member (role glyph
   from weapon, name, level, crown, HP/mana, "In town" or "Hunting"), Leave, and for the leader Disband.
5. Members walk visibly in town, your own sibling too. The leader opens Hunts, picks a ground, presses Start with
   party: everyone is moved in together with their own saved setup. If anyone who is here is not ready, the panel names
   them and nobody enters. A member who is away is not a reason to wait: the leader is asked ("Corwenna is away": Go
   without Corwenna / Wait), and Go without leaves her seated with her seat kept, as Carry on does (§1.8, 2026-12-04).
6. In the hunt the same panel shows live HP/mana (DPS/HPS expand for premium). Costs stay personal. Loot is split
   evenly by gold value; relics by the 1-100 roll (winner waits until everyone has one).
7. Leader: Kick (town only) and Disband. Anyone: Leave (town only). Leader leaves -> next seat leads; last out closes.
8. Edge cases. A death ends the hunt for the whole party; all return to town still partied (ruling 10-19). A logged-out
   town member shows "Away" for 10 min, then is dropped (a party of one account's heroes stays for 30 days, and two of
   one account that lapse out of a friend's party leave it together: 1388-own-party-stays.sql); a logged-out hunter keeps hunting server-side, as today. If a
   member is in another hunt, Start is refused naming them. A Start (Enter with party or Carry on) never marches an away
   member in and never waits for one: the seat stays in town, kept 10 min from its last sighting, and the member's own
   Join walks it into the running hunt (`1127-party-start-leaves-away.sql`, QA pass 15 B).
9. Strangers: the Party finder is one tab of the Party window: filter by ground and by the weapon the party lacks
   (default your own). One press Join.

## 2. Screens and controls (one way to do each thing)
KEEP
- Right-click "Invite to party" (social-menu.js `party-invite`): THE way to invite; same entry from chat/friends/rows.
- Character-strip tab right-click: Invite to party / Leave party (new entries on the same menu provider).
- Party panel (widgets/party-panel.js): the only roster, always shown while partied. Footer: Leave, Disband (leader).
- Hunts window: leader's "Start with party" replaces "Start" when partied; the ground is chosen here.
- Party finder: a tab in the Party window, with Invites received as a list above it.
- Invite toast with Join / No thanks.
DELETE
- "Make a party" button, its ground dropdown and ground note (party.js). The first invite makes the party.
- "With a party" button on every hunt row (hunts.js) and the `partyScratch.hunt` hand-off.
- The "Bring" list for own characters (party.js `.hw-bring`) and the invite-less peer.joinParty path.
- Typed-name Invite box (`hw-invite-name`). Keep inviteByName only as the RPC behind the menu.
- The Party window's seat list (duplicates the panel). The window becomes Finder + Invites.
- Friends window's own Invite markup (route through the menu entry).
- Panel "DPS and HPS" toggle when not hunting.

## 3. Today vs spec
| Behaviour | Today | Spec | State | File to change |
|---|---|---|---|---|
| Panel while partied in town | "Not in a hunt." (members need a hunt unit) | roster from party membership; hunt stats overlay when present | GAP | src/shell/widgets/party-panel.js, src/session/hunt-sections.js partyOf (merge with party-sections.js) |
| Own sibling visible in town | Hidden (self = account id) | self = account id + viewed slot | GAP | src/session/town-presence.js, server presence view |
| Own sibling visible in hunt | Missing (same pattern, unverified) | drawn like any peer | GAP | hunt peer renderer in src/world (find the self filter) |
| Invite own character | "Bring" button in leader's Party window | strip right-click, auto-join, no accept | GAP | src/app/character-strip.js, src/shell/menu-providers.js, src/data/social-menu.js |
| Invite a stranger | menu works but needs a party first | first invite creates the party | GAP | src/shell/menu-providers.js, hr_hunt_party_create (hunt optional) |
| Ground chosen | at party creation | at Start by the leader | GAP | 2026-10-23-hunt-party.sql create/start, src/shell/windows/hunts.js |
| Up to 4, any role mix | party_max, no role rule | same | MATCH | hr_hunt_party_join |
| Finder by missing weapon | filter, defaults to own weapon | same, as a tab | MATCH (placement GAP) | src/shell/windows/party-finder.js |
| Loot split by value, rare roll | engine split and roll | same | MATCH (not re-verified live) | src/core/combat-sim.js |
| Leader starts, all enter together or none | hr_hunt_party_start names not_ready seats; an away seat is left seated, named in `left` (1127) | same, away seats asked about and left | MATCH | 1127-party-start-leaves-away.sql |
| One death ends hunt for all, party kept | party_member_died rule | same | MATCH (party kept: verify) | src/core/action-rules.js, combat-sim.js |
| Leave/kick while hunting | refused (hunt_open, member_hunting) | same, reason shown | MATCH (reason text GAP) | src/shell/windows/party.js, intent-words.js |
| Member logs out | undefined | "Away" 10 min, then dropped | GAP | party view + sweep (server) |
| Invite arrives | only inside the Party window | toast anywhere | GAP | src/shell alerts, invitesOf |
| Disband | none | leader Disband | GAP | new RPC in hunt-party migration, panel footer |

## 4. Open questions for Tyler
1. Own-character invites skip the accept step (my default: yes, same account, one decision). OK?
2. A town member who logs out keeps the seat 10 min (default) or leaves at once?
3. Start with fewer than all ready (unready left behind) or all-or-none as built (default)? (2026-12-04, built: an away
   member is left behind on the leader's Go without; a member who is here and not ready still holds the Start back. For
   the designer: CONFLICTS.md 2026-12-04 `lane/qa15-party`.)

## 5. Two seat gaps (QA pass 13, backend spec, lane/qa13-server2 2026-12-03; A built, B not built)

**A BUILT (lane/farm-removed, 2026-12-04, STAGED `1124-removed-by.sql`, `tests/removed-by.mjs`):** the row and the writer as specified. The reader is the `hunt` section alone (`removed_by`, only on a hunt ending or ended `left`), which the end card, the hunt history and the account's line read. The party view's seat reader is NOT built: a kick deletes the member row at once, so no seat of the party shows a removed hero's end (only a re-join while the party hunts on would).

**A. A removed hero says who removed it.** How it plays: the leader removes a hunting hero; that hero walks home at the next settle past the live horizon (unchanged), and both its own end card and the seat the party sees read "Removed by {leader}", never "Left the hunt".
- Row: `hunt_sessions.removed_by_user uuid, removed_by_slot int` (both null or both set; no client grant; RLS unchanged). A flag, not a new end reason: the end stays `left`, so the engine, `END_ORDER`, `RESUME_AFTER_END` and `hr_hunt_end_reasons` do not move (no combat-engine deploy, no world-tick parity cost).
- Writer: `hr_hunt_party_kick` (2027-05-11-party-alone.sql), in the branch that sets `leave_at` on the kicked seat's open session, sets both columns to the leader hero (`v_uid`, `p_slot`). A seat that pressed Leave first keeps its own Leave (its `leave_at` was set, the branch is skipped, the flag stays null).
- Readers: the seat rows of `hr_hunt_party_view` and the session row the end card reads (the `hunt` section of `hr_state_of`) add `removed_by`: the name from `hr_character_name(removed_by_user, removed_by_slot)` at read time, never a stored or client string.
- Client: `src/data/text/party.js` `seat_removed: 'Removed by {name}'`, `src/data/text/summary.js` `end_removed` and `forfeit_removed` the same; `src/shell/widgets/party-leave.js` and `src/shell/party-end-lines.js` pick them when the row carries `removed_by`.
- Self-check: a kicked hunter's session carries the leader; a hero that left first does not; the view names the leader's current hero name; `authenticated` cannot write the columns. Cost: two nullable columns, one name read per removed seat shown. Over 60 lines with its check and tests, so spec only.

**B. The leader passes the lead to another account's hero.** How it plays: the leader picks a seat of another player and "Offer lead"; that player sees "Bram offers you the lead" with Accept and Decline; on Accept their hero leads (Start, ground, remove). Own heroes keep `hr_party_lead_set`.
- Rows: `hunt_parties.lead_offer_user uuid, lead_offer_slot int, lead_offer_at timestamptz` (one pending offer a party; a new offer replaces it; void after 2 minutes, on any membership change and when the leader changes). The accepted lead is the existing pin: `lead_pin_user/slot` := the target, which `hr_party_lead_of` (1051-company-start.sql) already honors while that hero is seated, so every place that re-derives the leader (leave, kick, seat, carry-on 1108) keeps it with no restatement.
- `hr_party_lead_offer(p_slot int, p_seat int, p_idem uuid) -> jsonb`: key read first (`hr_intent_replay`), then `hr_rpc_gate('party')`, the party row `for update`; caller's hero must be `leader_user/slot`; the seat must hold another account's hero (`own_hero`: use `hr_party_lead_set`; `self`, `bad_seat`); refused `party_hunting` while a session of the party is open (the own-party rule). Writes the offer, `hr_party_notice(target, 'lead_offered', leader)`, returns the party view and the envelope (rule 11).
- `hr_party_lead_answer(p_slot int, p_yes boolean, p_idem uuid) -> jsonb`: key first, the gate, the party row `for update`; the caller's hero must be the offer's (`no_offer`), the offer under 2 minutes old (`offer_expired`) and the offering hero still the leader (`offer_moved`). Yes: pin := caller's hero, `leader_user/slot` := `hr_party_lead_of`, offer cleared, notice `lead_taken` to the old leader. No: offer cleared, notice `lead_declined`.
- Grants: both `authenticated` only, two `hr_client_rpc_baseline` rows, `hr_rpc_gate` labels, refusal words in `src/data/text`; client verbs in the party intents with `newIdem()`; `tests/client-intent-surface.mjs` and `tests/lost-answers.mjs` list them as keyed.
- Self-check: an offer and an accept move the leader across accounts once (same key twice is one move and the same answer); a non-leader's offer, a stale or another hero's answer, and an offer while hunting are refused; a leave of the new leader re-derives a leader from the seated heroes.
