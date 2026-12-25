// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inspect.js — ANOTHER PLAYER'S HERO: ITS LOOK, ITS STATS AND WHAT IT WEARS, READ-ONLY.
//
// Opened by a plain press on another player's hero in town (src/app/world-pane.js), a name on the Leaderboards (./honor.js) and the
// player menu's Inspect anywhere. Shows what hr_inspect answered (ctx.account.social.inspected, src/social/inspect.js): the hero
// in its outfit and colors, its name, Level and role, its maximums and combat skill Levels, and each WORN item with its Traits and
// Temper. The server never sends a bag, a bank or gold. Hovering an item opens the shared item tooltip (./item-tip.js). Actions opens
// the one player menu on this hero (Message, Add friend, Invite to party, Block). Nothing here can change anything.
// ════════════════════════════════════════════════════════════════════════
import { say } from '../../data/lang.js';
import { FINDERS_TITLE } from '../../data/titles.js';
import { refusalWords } from '../intent-words.js';
import { EQUIP_SLOT_META } from '../../data/gathering.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { lookColors } from '../../data/outfits.js';
import { itemIconHtml, itemName, skillName } from '../widgets/bits.js';
import { standingOf } from '../item-standing.js';
import { pieceName, traitWords, pieceTier } from '../piece-words.js';
import { showTip, hideTip } from './item-tip.js';
import { outfitArt, outfitMasks, drawOutfit, dyesOf, FIGURE } from '../../render/outfit-sprite.js';
import { rows, text, element, cls, attr, prop } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { socialDoor, HOST, hostIn } from './social-iron/door.js';

/* THE NEW INTERFACE'S CHARACTER PROFILE (?ui=iron, ./inspect-iron.js) */
const IRON = socialDoor(new URL('./inspect-iron.js', import.meta.url).href + new URL(import.meta.url).search);

/* the body's order, top to toe; a slot this client does not know goes last */
const ORDER = Object.keys(EQUIP_SLOT_META);
export const placeOf = (g) => { const i = ORDER.indexOf(g.slot); return i < 0 ? ORDER.length : i; };

export function renderInspect(ctx) {
  if (IRON.on(ctx && ctx.doc)) return HOST;
  return '<div class="hi-inspect"><div class="hi-top"><canvas class="hi-portrait" width="42" height="45" aria-hidden="true"></canvas>'
    + '<div class="hi-id"><h3 class="hs-sub hi-who"></h3><p class="hi-line"></p><dl class="hi-stats"></dl></div></div>'
    + '<h3 class="hs-sub hi-worn" hidden>' + esc(t('heroes.inspect_worn')) + '</h3><ul class="hi-gear"></ul><p class="hh-empty hi-msg" role="status"></p>'
    + '<button type="button" class="hh-tool hi-act" data-hs-act="more" aria-haspopup="menu" hidden>' + esc(t('heroes.inspect_actions')) + '</button></div>';
}

/* THE PORTRAIT, the Character window's own drawing: drawn when its art lands, again when the masks do; blank until then, never a
   stand-in. The canvas keeps what it shows, so a hero picked meanwhile is never painted over by an older one's art. */
function drawPortrait(doc, canvas, look) {
  const key = look ? look.sprite + '|' + JSON.stringify(look.colors) : '';
  if (canvas.getAttribute('data-look') === key) return;
  attr(canvas, 'data-look', key);
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  if (!look) return;
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const dyes = dyesOf(lookColors(look.sprite, look.colors), doc);
  const draw = (art, masks) => { if (canvas.getAttribute('data-look') === key) drawOutfit(canvas, art, look.sprite, { dir: 's', scale: 1, dyes, masks, crop: FIGURE }); };
  outfitArt(doc, v, [look.sprite]).then((art) => {
    draw(art, null);
    if (dyes.some(Boolean)) return outfitMasks(doc, v, [look.sprite]).then((masks) => draw(art, masks), () => {});
  }, () => { if (canvas.getAttribute('data-look') === key) attr(canvas, 'data-look', null); });
}

function gearHtml(ctx, g) {
  const of = g.piece || g.item, std = standingOf(of);
  /* one line for each Trait, then the Temper: a narrow column would wrap them after a hanging dot */
  const more = traitWords(of).split(' · ').concat(g.temper ? t('heroes.inspect_temper', { rank: g.temper }) : '').filter(Boolean);
  return '<li class="hi-item" data-hs-act="item" data-slot="' + esc(g.slot) + '" data-item="' + esc(g.item) + '" tabindex="0">' + itemIconHtml(ctx.glyphs, of)
    + '<span class="hi-words"><small class="hi-slot">' + esc((EQUIP_SLOT_META[g.slot] && EQUIP_SLOT_META[g.slot].label) || g.slot) + '</small>'
    + '<b class="hi-name' + (std ? ' is-' + std : '') + '">' + esc(g.piece ? pieceName(g.piece) : itemName(g.item)) + '</b>' + more.map((m) => '<small class="hi-more">' + esc(m) + '</small>').join('') + '</span></li>';
}

const inspectedOf = (ctx) => (ctx.account && ctx.account.social && ctx.account.social.inspected) || null;

/** The plate's words under the new interface; the switch-off window keeps its own. */
renderInspect.title = (ctx) => (IRON.on(ctx && ctx.doc) ? t('windows.profile') : null);

renderInspect.patch = function patchInspect(body, ctx) {
  const v = inspectedOf(ctx), host = hostIn(body);
  if (host) { IRON.patch(host, () => renderInspect.patch(body, ctx), (m) => m.patchIron(host, ctx, v)); return; }
  const ready = !!(v && v.gear);
  text(body.querySelector('.hi-who'), v ? (v.name || t('panes.a_player')) + (v.title ? ' ' + v.title : '') : '');
  text(body.querySelector('.hi-line'), ready ? t('panes.level_3', { level: v.level === null ? '?' : v.level, label: v.role && HUNT_ROLES[v.role] ? ', ' + HUNT_ROLES[v.role].label : '' }) : '');
  cls(body.querySelector('.hi-top'), 'is-on', ready && !!v.look);
  drawPortrait(ctx.doc, body.querySelector('.hi-portrait'), ready ? v.look : null);
  const stats = !ready ? [] : [['hp', t('heroes.inspect_hp'), v.stats.hp], ['mana', t('heroes.inspect_mana'), v.stats.mana]]
    .concat(v.skills.map((s) => [s.id, skillName(s.id), s.level])).filter((r) => r[2] !== null);
  rows(body.querySelector('.hi-stats'), stats, { key: (r) => r[0], build: (r) => element(ctx.doc, '<div><dt>' + esc(r[1]) + '</dt><dd></dd></div>'),
    patch: (el, r) => text(el.querySelector('dd'), whole(r[2])) });
  const gear = ready ? v.gear.slice().sort((a, b) => placeOf(a) - placeOf(b)) : [];
  prop(body.querySelector('.hi-worn'), 'hidden', !gear.length);
  rows(body.querySelector('.hi-gear'), gear, { key: (g) => JSON.stringify(g), build: (g) => element(ctx.doc, gearHtml(ctx, g)), patch: () => {} });
  const msg = !v ? t('heroes.inspect_none') : v.pending ? t('heroes.inspect_looking') : v.error ? refusalWords(v.error, 'inspect') : v.found ? t('heroes.inspect_found') + ' ' + t('heroes.inspect_found_n', { n: v.found }) + ' · ' + t('heroes.inspect_won') + ': ' + say(FINDERS_TITLE) : !gear.length ? t('heroes.inspect_bare') : '';
  text(body.querySelector('.hi-msg'), msg);
  cls(body.querySelector('.hi-msg'), 'is-on', !!msg);
  const act = body.querySelector('.hi-act');
  prop(act, 'hidden', !ready || ctx.account.social.isSelf(v));
  attr(act, 'aria-label', ready ? t('heroes.inspect_actions_aria', { name: v.name }) : null);
};

renderInspect.events = Object.freeze(['mouseover', 'mouseout']);

renderInspect.act = function actInspect(ctx, body, action, ev, el) {
  const v = inspectedOf(ctx), host = hostIn(body);
  if (host && IRON.body && IRON.body.actIron(ctx, host, v, action, ev, el)) return true;
  if (action === 'more' && ev.type === 'click' && v && v.gear) {
    const r = el.getBoundingClientRect();
    return ctx.menu.open({ kind: 'player', id: v.id, name: v.name, slot: v.slot, gm: v.gm === true }, { x: r.left, y: r.bottom + 4 });
  }
  if (action !== 'item') return false;
  if (ev.type === 'mouseover' || ev.type === 'click') {
    const g = v && v.gear && v.gear.find((x) => x.slot === el.getAttribute('data-slot'));
    if (g) showTip(ctx.doc, el, g.item, { piece: g.piece, temper: g.temper ? { rank: g.temper, seated: true, ...(pieceTier(g.piece) ? { itemLevel: pieceTier(g.piece) } : {}) } : null });
  } else if (ev.type === 'mouseout' && !el.contains(ev.relatedTarget)) hideTip(ctx.doc);
  return false;
};
