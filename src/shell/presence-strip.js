// ════════════════════════════════════════════════════════════════════════
// src/shell/presence-strip.js — THE PRESENCE STRIP ON A GROUND'S PAGE (MM-20, chapter 06 section 2.7; lane/c-social FB-12).
//
// "3 other parties are hunting the Warrens", then each by its leader's name, clan tag and party size (src/social/ground-presence.js,
// the server's answer). With nobody there it says what the strip is for (S-18 c: a small server's empty room still says what it is),
// and before the first answer it shows nothing. Names carry the player menu.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, element } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { presenceOf } from '../social/ground-presence.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { partyMembershipOf } from '../session/party-sections.js';

/** The strip's skeleton, placed in a ground's page header. */
export function stripHtml() {
  return '<div class="hw-hd-near" hidden><p class="hw-hd-near-head"></p><ul class="hw-hd-near-list"></ul></div>';
}

/** Is this character's own party hunting `hunt` now? The server's `party.hunt` is the ground it LAST took (it stands between hunts: "Your party is
    at The Sewer" with all four home, QA pass 10), so a seat must be out too. The server's list counts only OTHER parties. */
export function ownPartyAt(cs, hunt) {
  const m = cs ? partyMembershipOf(cs) : null;
  return !!m && m.hunt === hunt && m.anyHunting;
}

/** The server's answer with this character's own party off it: it counts a party as OTHER when no hero of this account is in the hunt itself
    ("2 parties are at The Sewer, yours included" for the one party there, its own two heroes home). Pure. */
export function othersOf(s, cs, own) {
  const lead = own ? partyMembershipOf(cs).leaderName : null;
  const parties = s.parties.filter((p) => p.name !== lead);
  return { total: s.total - (s.parties.length - parties.length), parties };
}

/** The strip's head: the other parties the server counted, and this one's own party when it is set here. Pure but for the words. */
export function headWords(others, ground, own) {
  if (own) return t('clan.strip_own', { count: others + 1, ground });
  return others ? t('clan.strip_count', { count: others, ground }) : t('clan.strip_none', { ground });
}

/** Patch the strip for `hunt` from the server's last answer, asking again when it is a minute old (repaint() once it lands). */
export function patchStrip(det, ctx, hunt, repaint) {
  const box = det.querySelector('.hw-hd-near');
  if (!box) return;
  const s = presenceOf(ctx.account, ctx.character, hunt, repaint);
  box.hidden = !s;
  if (!s) return;
  const ground = (HUNT_INDEX[hunt] && HUNT_INDEX[hunt].name) || hunt;
  const own = ownPartyAt(ctx.character, hunt), other = othersOf(s, ctx.character, own);
  text(box.querySelector('.hw-hd-near-head'), headWords(other.total, ground, own));
  rows(box.querySelector('.hw-hd-near-list'), other.parties, {
    key: (p) => p.name,
    build: () => element(ctx.doc, '<li class="hw-hd-near-row"></li>'),
    patch: (li, p) => {
      text(li, p.tag ? t('clan.strip_tag', { tag: p.tag, name: p.name, size: p.size }) : t('clan.strip_party', { name: p.name, size: p.size }));
      cls(li, 'is-known', p.friend || p.clan);
    },
  });
}
