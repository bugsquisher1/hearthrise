// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-loot.js — WHAT CAME OUT: the last press's answer chest by chest, and the page after the opening.
//
// PURE over the server's answer (src/session/tower-intents.js openedOf) and what the page knew as it was pressed (the key, the Warmth). Each chest's
// chance and boost are the ones the server rolled at; the Warmth either side of it is the server's own rule walked over its finds.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/catacomb.js';
import '../../../data/text/late/hearthchest.js';
import { IK } from '../../../render/iron-kit.js';
import { whole, MINUS } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { ITEMS } from '../../../data/items.js';
import { CINDERS, warmthPm } from '../../../data/chests.js';
import { boostRow, chancePpm } from '../../../core/chest-odds.js';
import { itemName } from '../../widgets/bits.js';
import { familyWord } from '../../tower-words.js';
import { metalWord } from '../../tower-stage.js';
import { signatureShown } from '../tower-chest.js';
import { pct, mult, contentsOf } from './chest-model.js';
import { sock, icon, signed, gemOf } from './chest-view.js';
import { signatureKind, warmthWords } from './chest-tips.js';

const SLOTS = Object.freeze({ helmet: 'catacomb.slot_helmet', boots: 'catacomb.slot_boots' });
const WEIGHTS = Object.freeze({ heavy: 'catacomb.weight_heavy', medium: 'catacomb.weight_medium', light: 'catacomb.weight_light' });

/* everything one chest gave beyond its contents, the rarest first: { id, name, kind, does, need, tip, rare } */
function findsOf(o, k) {
  const out = [];
  if (o.bundle) out.push({ id: o.bundle, name: itemName(o.bundle), kind: t('hearthchest.outfit'), does: '', need: 0, tip: 'got:' + o.bundle, rare: true });
  const s = signatureShown(o.signature);
  if (s) out.push({ id: s.id, name: s.name, kind: signatureKind(s.id), does: '', need: 0, tip: 'sig:' + s.id, rare: true });
  const it = o.weapon || o.armor;
  if (it) out.push({ id: it, name: itemName(it), kind: o.weapon ? (o.family ? familyWord(o.family) : '') : SLOTS[o.slot] ? t(SLOTS[o.slot]) : '',
    does: o.weapon ? (k && k.skillPlus ? t('hearthchest.key_bonus_v', { n: k.skillPlus }) : '') : WEIGHTS[o.weight] ? t(WEIGHTS[o.weight]) : '', need: (ITEMS[it] && ITEMS[it].reqLv) || 0, tip: 'got:' + it, rare: false });
  return out;
}

/** The answer read chest by chest: [{ ppm, stokes, found (the weapon or armor), finds, from, to }], `from` and `to` its Warmth in dry chests. */
export function playsOf(r, k) {
  let dry = r.icDry || 0;
  return r.opens.map((o) => {
    const from = dry, found = o.weapon || o.armor || null;
    dry = found ? 0 : dry + 1;
    return { ppm: o.chancePpm, stokes: o.stokes, found, finds: findsOf(o, k), from, to: dry };
  });
}

/* what always comes, over every chest: the haul less what is a find */
const always = (r) => { const found = r.opens.flatMap((o) => [o.weapon, o.armor, o.bundle]); return contentsOf(r.haul).filter(([id]) => !found.includes(id)); };

const boostWord = (r, k) => { const used = [...new Set(r.opens.map((o) => o.stokes))].map((n) => (n && k ? boostRow(k, n) : null)); return used.map((b) => (b ? t('hearthchest.times', { x: mult(b.pm) }) : t('hearthchest.none'))).join(', '); };

/* what a full bag sent to Storage, by name (2343-chests-to-storage.sql) */
const storedLine = (r) => { const ids = Object.keys(r.stored || {}); return ids.length ? '<p class="ic-note">' + esc(t('hearthchest.stored', { items: ids.map(itemName).join(', ') })) + '</p>' : ''; };

/** The page after a press: the open chest, what was found, what every chest held, each chest's chance, the cost. */
export function lootHtml(m, r) {
  const { k } = m, plays = playsOf(r, k), n = plays.length, finds = plays.flatMap((p) => p.finds), best = finds.find((f) => f.rare) || finds[0], found = plays.some((p) => p.found);
  const scene = '<div class="ic-scene is-open" data-metal="' + esc(r.metal) + '" aria-hidden="true"><i class="ic-fire"></i><i class="ic-lid"></i>' + (best ? '<i class="ic-column"></i><img src="' + esc(icon(best.id)) + '" alt="" width="64" height="64">' : '') + '</div>';
  const none = '<p class="ic-note">' + esc(t('hearthchest.warm_now', { x: mult(m.warmPm), pct: pct(chancePpm(k, m.dry, boostRow(k, 0))) })) + '</p>';
  const list = finds.length ? '<div class="ic-finds">' + finds.map((f) => '<div class="ik-panel ic-got">' + sock(f.id, f.tip, f.rare ? 'legendary' : gemOf(f.id), f.name) + '<div><b>' + esc(f.name) + '</b><span>' + esc([f.kind, f.does].filter(Boolean).join(', ')) + '</span>'
    + (f.need > 1 ? '<span>' + esc(t('hearthchest.required', { n: f.need })) + '</span>' : '') + '</div></div>').join('') + '</div>' : '';
  const log = plays.map((p, i) => IK.row(n > 1 ? t('hearthchest.log', { i: i + 1, pct: pct(p.ppm) }) : t('hearthchest.log_one', { pct: pct(p.ppm) }), p.found ? itemName(p.found) : t('hearthchest.not_found'), { tone: p.found ? 'gold' : null, attrs: { tabindex: '0', 'data-ic-tip': 'log:' + warmthWords(!!p.found, p.to) } })).join('');
  const net = (r.haul[CINDERS] || 0) - r.cindersSpent;
  return scene + IK.sec(finds.length ? t('hearthchest.sec_found') : t('hearthchest.none_' + m.kind)) + (finds.length ? list : '') + (found ? '' : none)
    + IK.sec(n > 1 ? t('hearthchest.sec_all', { n }) : t('hearthchest.key_contents')) + '<div class="ic-facts">' + always(r).map(([id, q]) => '<div class="ic-fact">' + sock(id, 'always:' + id, null) + '<div><b>×' + esc(whole(q)) + '</b>' + esc(itemName(id)) + '</div></div>').join('') + '</div>' + storedLine(r)
    + '<div class="ic-after"><div>' + IK.sec(t('hearthchest.sec_' + m.kind)) + '<div class="ic-log">' + log + '</div></div><div>' + IK.sec(t('hearthchest.sec_cost'))
    + IK.row(t('hearthchest.keys'), whole(n) + ' ' + metalWord({ key: r.metal, name: k.name })) + IK.row(t('hearthchest.spent'), r.cindersSpent ? MINUS + whole(r.cindersSpent) : t('hearthchest.none')) + IK.row(t('hearthchest.net'), signed(net), { cls: net < 0 ? 'is-hot' : '', tone: net < 0 ? null : 'gold' })
    + IK.row(t('hearthchest.boost'), boostWord(r, k)) + '</div></div>';
}

/** The foot under it: the week's opens left, back to the keys, another at the same boost. `one` the page model at one chest. */
export function lootFootHtml(one, sc) {
  const w = one.why, words = sc.pending ? sc.msg : sc.msg || (w ? w.words : '');
  return '<p class="' + (words && !sc.pending ? 'ic-why' : 'ic-uses') + '" role="status" aria-live="polite">' + esc(words || (one.fam ? t('hearthchest.weekly_left') + ': ' + t('hearthchest.of', { n: one.left, max: one.fam.maxWeek }) : '')) + '</p>'
    + IK.btn(t('hearthchest.back'), { act: 'ic-back', off: !!sc.pending })
    + (one.k.heldAll && one.left !== 0 ? IK.btn(one.boost.cost ? t('hearthchest.again_cost', { n: whole(one.boost.cost) }) : t('hearthchest.again'), { act: 'ic-again', off: !!sc.pending || !!w }) : '');
}

/** What a chest says as it opens: { small, big, under, cold } (`cold`: nothing found, the Warmth it left). `then` is the chest opened after it, or null. */
export function saysOf(p, k, kind, then) {
  const f = p.finds[0];
  if (!f) {
    /* the next chest of this opening has its own chance; after the last, one with no Cinders added: the boost may not be affordable again (review T94) */
    const next = then ? then.ppm : k && chancePpm(k, p.to, boostRow(k, 0));
    return { cold: true, small: t('hearthchest.none_' + kind), big: t('hearthchest.warm_to', { x: mult(warmthPm(p.to)) }), under: k ? t('hearthchest.next_chance', { pct: pct(next) }) : '' };
  }
  const more = p.finds.length > 1 ? t('hearthchest.also', { name: p.finds[1].name }) : '';
  return { cold: false, small: f.kind && !f.rare ? t('hearthchest.is_found', { kind: f.kind }) : f.kind || t('hearthchest.rare_find'), big: f.name, under: f.rare ? more || t('hearthchest.rare_find') : [f.does, f.need > 1 ? t('hearthchest.required', { n: f.need }) : ''].filter(Boolean).join('. ') };
}
