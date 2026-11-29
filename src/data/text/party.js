// ════════════════════════════════════════════════════════════════════════
// src/data/text/party.js — THE PARTY WINDOW'S WORDS: the party line (what a party earns over its heroes
// alone: the deeper hold, lane/a29-econ 2026-11-29) and the leader's words (src/shell/windows/party-roster.js).
//
// One row per line, read by t('party.<key>'). Labels in Tyler's voice (2026-11-14): short, no colon-joined sentences.
// ════════════════════════════════════════════════════════════════════════

export const PARTY_TEXT = Object.freeze({
  /* ON A DANGER SCALE GROUND (every open ground): a party's bonus is the deeper hold, and depth pays each hero more (12-targets C-6) */
  depth_pay: 'Party bonus: a deeper hold in {place}',
  /* THE LEADER (designer D-2 section 2.2): the words under a party of the account's own heroes, and its two presses */
  lead_words: 'Leader: {name} (walks in front, picks the hunt)',
  lead_pin: 'Lead',
  lead_unpin: 'Let the front lead',
  lead_pinned: 'The party has a new leader',
  lead_unpinned: 'The hero in front leads again',
  /* An invite by name refused `already_in_party`: the server says it of the hero invited, never of the one inviting
     (hr_party_seat_own; audit 2026-11-15 F16 read "You are already in a party" to a hero in none). A label (Tyler 2026-11-14). */
  invitee_partied: 'Already in a party: {name} (switch to them, press Leave party)',
});
