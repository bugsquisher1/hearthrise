// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/characters.js — THE COMMAND CENTRE: EVERY CHARACTER ON ONE SCREEN.
//
// QoL 3 (Tyler 10-18): the character strip widened into a dashboard. One row
// per open character (src/shell/command-model.js): role, name, HP / mana /
// stamina, what it is doing, its bag's worth, whether it is ready to hunt, its
// party and its waiting alerts, with Show to switch the screen to it (the
// others keep running on the server). Below, how many of them are partied and
// where the party controls live (PARTY_SPEC §2, one way to do each thing: the
// Party panel's Leave, the strip's right-click, the Hunts window's Start with
// party). Last, which alerts the character on screen raises (display-only
// residue).
// RENAME (each hero's first rename is free, a later one costs a lot of gold;
// 1648-first-rename-free.sql): each row's Rename opens one panel under the list with the price the
// server quotes for THAT hero (the `rename` section: base + per Level), the
// hero's own gold and why it may not (in a hunt, renamed today). The name is
// typed, then confirmed with the price in words; one press sends ONE
// hr_hero_rename carrying the quoted price (CharacterSession.renameHero), which
// the server refuses rather than charge another sum. Refusals in plain words.
// A NAME A GAME MASTER TOOK BACK (the `rename` section says `moderated`, 1325-mod-force-rename-heroes.sql): the panel opens on that hero by
// itself, says why, and one press sends the free name (name-intents.js nameHero); no price, no confirm step. Closing it keeps it shut for
// this page; the alert line (town-news.js renameNewsOf) opens it again.
// UNDER THE NEW INTERFACE (?ui=iron) the same presses stand in ./characters-iron.js's window: one row a hero and the picked hero's Hero, Rename and
// Alerts tabs (the scratch's `pick` and `tab`).
// Built once, patched in place.
// ════════════════════════════════════════════════════════════════════════
import { ALERT_KINDS } from '../../data/alerts.js';
import { summaryOf } from '../command-model.js';
import { alertShown, setAlertShown } from '../alert-prefs.js';
import { huntName, partyMembershipOf } from '../../session/party-sections.js';
import { PARTY } from '../../data/party.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { gold, whole, hoursMinutes } from '../../render/format.js';
import { renameOf, goldOf } from '../../session/item-sections.js';
import { nameHero } from '../../session/name-intents.js';
import { gmOf } from '../../session/character-sections.js';
import { runIntent } from '../intent-words.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gaugeHtml, patchGauge, patchRoleGlyph } from '../widgets/bits.js';
import { glyphSvg } from '../launcher.js';
import { entriesFor } from '../context-menu.js';
import { menuProvidersOf } from '../menu-providers.js';
import { t } from '../../render/player-text.js';
import { launcherRows } from '../launcher.js';
import { recruitsHtml, patchRecruits, actRecruits } from './recruits-pane.js';
export { finishRecruits } from './recruits-pane.js';   // ../../app/party-unit.js calls it on a load that owes a recruit its seat
import { holdAsks } from '../armed-ask.js';
import { uiIron } from '../../render/ui-skin.js';
import { phoneLook } from '../../render/phone-look.js';
import '../../data/text/late/roster.js';
import { heroesIronHtml, patchHeroesIron, settlePick, readAll, HERO_TABS } from './characters-iron.js';

/* The rename panel's scratch, per viewed character: which hero, the typed name, the confirm step. */
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('characters', { slot: null, typed: '', confirm: null, pending: false, msg: '', inviting: false, partyMsg: '', shut: false, pick: null, tab: 'hero' }, { confirm: null }); SCRATCH.set(cs, s); } return s; };
const cleanName = (v) => String(v || '').trim().replace(/\s+/g, ' ');
/* Why a hero can't be renamed now, by the server's reason (else heroes.rename_cant). */
const RENAME_WHY = Object.freeze({ hunt_open: 'heroes.rename_hunting', renamed_today: 'heroes.rename_today' });

/* THE PHONE'S ROUTES (playtest 2026-10-31, shown under the phone query only, windows.css): a hero's Invite button (the
   right-click menu's own entry, so its rule and its words stay in one place); every window the top row reaches by name,
   each a press (the row has no words and a phone no hover; a grouped one sits in its group's menu, which names it too).
   Character list and Sign out stand in the Menu on every screen (src/data/shell-windows.js MENU_ACCOUNT, lane/ux-first-screen-2). */
const iconNames = (ctx, rows) => rows.map((r) => '<li><button type="button" class="hw-icon-name" data-hs-open="' + esc(r.id) + '">'
  + glyphSvg(ctx.glyphs, r.glyph) + '<span>' + esc(r.label) + '</span></button></li>').join('');
const iconRows = (ctx) => launcherRows(ctx);
const iconListHtml = (ctx) => '<div class="hw-phone-only"><h3 class="hw-ledger-head is-on">' + esc(t('heroes.icons_head')) + '</h3><ul class="hw-icon-names">'
  + iconNames(ctx, iconRows(ctx)) + '</ul></div>';

/** The Invite entry for one of this account's other heroes, or null (the viewed hero, or one already in a party). */
function inviteEntry(ctx, x) {
  if (!ctx.account || x.slot === ctx.character.slot) return null;
  const target = { kind: 'player', id: ctx.account.userId, name: x.name, slot: x.slot };
  const e = entriesFor(target, menuProvidersOf(ctx)).find((m) => m.id === 'party-invite');
  return e ? { entry: e, target } : null;
}

/** The skeleton (built once per opening). */
/** A hero's party label: "Party leader: Mill Cellar" / "Party: Mill Cellar" with the ground a seat hunts now, the bare label with none picked
    (QA pass 9: "Party leader: a hunt") or all home (the server's `hunt` is the ground it LAST took: QA pass 11), "No party" outside one. Pure. */
/** An Alerts checkbox's screen-reader name, its hero and its alert: "Wren's alerts: Rare drops" (blind QA 2026-12-11: each read "on"). Pure. */
export function alertBoxName(kind, hero) {
  const k = ALERT_KINDS.find((x) => x.id === kind);
  return t('heroes.alert_box', { alert: k ? k.label : kind, name: hero || '' });
}

export function partyRowWords(party) {
  if (!party) return t('heroes.no_party');
  if (!party.hunt || !party.anyHunting) return t(party.isLeader ? 'heroes.party_leads_bare' : 'heroes.party_in_bare');
  return t(party.isLeader ? 'heroes.party_leads' : 'heroes.party_in', { hunt: huntName(party.hunt) });
}

/** The Parties line: how many heroes are in a party (CLAUDE.md §11: a count is a row). On a phone, with no pointer to hover, how to invite is a
    second row; on a desktop it is the line's tooltip (partiesTip), never a standing instruction (iron play-test P1-4). `full`: this hero's party
    holds every seat, so there is nobody to invite (QA pass 11 A14: "Invite: right-click…" at 4 of 4). Pure. */
export function partiesLine(inParty, total, phone, full = false) {
  const count = inParty ? t('heroes.parties_some', { count: inParty, total }) : t('heroes.parties_none');
  return full || !phone ? count : count + '\n' + t('heroes.parties_how_phone');
}
/** ...and the desktop line's tooltip: how to invite, or none for a full party or a phone. Pure. */
export const partiesTip = (phone, full = false) => (full || phone ? null : t('heroes.parties_how'));

/* WHICH ALERTS A HERO SENDS, FOLDED (Tyler 2026-12-19: a wall of checkboxes under everything): set once, so it opens on a press */
const alertSetHtml = (ctx) => '<details class="hs-more hw-alertset"><summary class="hh-tool is-link hw-alerts-head"></summary><div class="hs-more-in">'
  + '<ul class="hw-alert-kinds">' + ALERT_KINDS.map((k) => '<li><label class="hs-hudset-show">'
    + '<input type="checkbox" data-hs-act="alert-kind" data-kind="' + esc(k.id) + '"> ' + glyphSvg(ctx.glyphs, k.glyph) + ' ' + esc(k.label) + '</label></li>').join('') + '</ul></div></details>';

export function renderCharacters(ctx) {
  if (uiIron(ctx.doc)) return heroesIronHtml({ recruits: recruitsHtml(), alertKinds: alertSetHtml(ctx) });
  return '<div class="hw-command">'
    /* the recruit press (Tyler RD-Q6 a): one hero first, the rest of the company in one press at Level 5 (./recruits-pane.js) */
    + recruitsHtml()
    + '<ul class="hw-chars"></ul>'
    + '<div class="hw-rename"><h3 class="hs-sub hw-rename-head"></h3>'
    + '<p class="hs-note hw-rename-quote"></p>'
    + '<div class="hw-add"><input type="text" class="hh-num hw-rename-in" maxlength="20" placeholder="' + esc(t('heroes.new_name')) + '" aria-label="' + esc(t('heroes.new_name')) + '">'
    + '<button type="button" class="hh-tool" data-hs-act="rename-ask"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="rename-close">' + esc(t('controls.close')) + '</button></div>'
    + '<div class="hw-confirm" role="alertdialog" aria-label="' + esc(t('heroes.confirm_aria')) + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="rename-yes"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="rename-no">' + esc(t('controls.cancel')) + '</button></div></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'
    + '<h3 class="hw-ledger-head is-on">' + esc(t('heroes.parties_head')) + '</h3>'
    + '<p class="hs-note hw-parties-line"></p><p class="hh-intent-msg hw-parties-msg" role="status" aria-live="polite"></p>'
    + iconListHtml(ctx)
    + alertSetHtml(ctx)
    + '</div>';
}

function charRow(ctx) {
  return element(ctx.doc, '<li class="hw-char">'
    + '<span class="hw-ico hw-roleglyph" aria-hidden="true"></span>'
    + '<div class="hw-char-main"><p class="hw-char-line"><b class="hw-char-name"></b><span class="hw-char-doing"></span>'
    + '<span class="hw-badge" aria-label="' + esc(t('heroes.alerts_waiting_aria')) + '"></span></p><p class="hw-char-waits"></p>'
    + '<div class="hw-char-gauges">' + gaugeHtml('hp', t('heroes.gauge_health')) + gaugeHtml('mana', t('heroes.gauge_mana')) + gaugeHtml('stamina', t('heroes.gauge_stamina')) + '</div>'
    + '<p class="hw-char-facts"><span class="hw-char-bag"></span><span class="hw-char-ready"></span><span class="hw-char-party"></span></p></div>'
    + '<span class="hw-char-do"><button type="button" class="hh-tool hw-char-show" data-hs-act="show">' + esc(t('controls.show')) + '</button>'
    + '<button type="button" class="hh-tool hw-char-rename" data-hs-act="rename">' + esc(t('controls.rename')) + '</button>'
    + '<button type="button" class="hh-tool hw-char-invite" data-hs-act="invite" hidden></button></span></li>');
}

function patchRow(li, x, ctx) {
  const v = x.vitals;
  patchRoleGlyph(li.querySelector('.hw-roleglyph'), x.role, ctx.glyphs);
  text(li.querySelector('.hw-char-name'), x.name);
  text(li.querySelector('.hw-char-doing'), x.doing.text);
  const badge = li.querySelector('.hw-badge');
  text(badge, x.alerts ? String(x.alerts) : '');
  cls(badge, 'is-on', x.alerts > 0);
  /* What the red count is waiting for: the newest of this hero's alerts, in its own words (panel 2026-11-01). */
  const wait = x.alerts && ctx.alerts ? ctx.alerts.list().find((a) => a.slot === x.slot && !a.log) : null;
  text(li.querySelector('.hw-char-waits'), wait ? wait.text : '');
  patchGauge(li.querySelector('.is-hp'), v.hp, v.hpMax, v.hp === null ? t('heroes.hp_unknown') : whole(v.hp) + ' / ' + whole(v.hpMax));
  patchGauge(li.querySelector('.is-mana'), v.mana, v.manaMax, v.mana === null ? t('heroes.mana_unknown') : whole(v.mana) + ' / ' + whole(v.manaMax));
  patchGauge(li.querySelector('.is-stamina'), v.staminaMs, v.staminaCapMs, hoursMinutes(v.staminaMs));
  /* What this hero's bag would fetch at the shop, never gold it holds: the purse is the account's (optimizer panel 11-03: "Bag 19,369 gp" beside "Your gold 51.7k" read as two purses). */
  text(li.querySelector('.hw-char-bag'), x.bagValue === null ? '' : t('heroes.bag_worth', { gold: gold(x.bagValue) }));
  text(li.querySelector('.hw-char-ready'), x.readyLine);
  cls(li.querySelector('.hw-char-ready'), 'is-short', x.loaded && !x.ready && !['hunting', 'training'].includes(x.doing.kind));
  text(li.querySelector('.hw-char-party'), partyRowWords(x.party));
  cls(li, 'is-shown', x.slot === ctx.character.slot);
  const show = li.querySelector('.hw-char-show');
  show.setAttribute('data-slot', String(x.slot));
  prop(show, 'disabled', x.slot === ctx.character.slot || !ctx.goTo);
  text(show, x.slot === ctx.character.slot ? t('heroes.on_screen') : t('controls.show'));
  const ren = li.querySelector('.hw-char-rename');
  ren.setAttribute('data-slot', String(x.slot));
  prop(ren, 'disabled', scratchOf(ctx.character).pending);
  const inv = li.querySelector('.hw-char-invite');
  const can = inviteEntry(ctx, x);
  inv.setAttribute('data-slot', String(x.slot));
  prop(inv, 'hidden', !can);
  text(inv, can ? can.entry.label : '');
  prop(inv, 'disabled', scratchOf(ctx.character).inviting || (!!can && can.entry.off));
}

const renameAsk = (name, typed, q) => (q.free ? t('heroes.confirm_q_free', { name, typed }) : t('heroes.confirm_q', { name, typed, price: gold(q.price) }));

/** The rename panel: the chosen hero's quote, the account's gold, the typed name and the confirm step. */
function patchRename(root, ctx, peers) {
  const sc = scratchOf(ctx.character);
  /* a hero whose name a Game Master took back opens the panel by itself, until the player closes it */
  const reset = sc.slot === null && !sc.shut && !sc.pending ? peers.find((cs) => renameOf(cs)?.moderated) : null;
  if (reset) { sc.slot = reset.slot; sc.confirm = null; sc.msg = ''; }
  const target = sc.slot === null ? null : peers.find((cs) => cs.slot === sc.slot) || null;
  if (!target) { sc.slot = null; sc.confirm = null; }
  const panel = root.querySelector('.hw-rename');
  cls(panel, 'is-on', !!target);
  if (!target) return;
  const name = summaryOf(target).name;
  const q = renameOf(target);
  if (q && q.moderated) { patchFreeName(panel, sc, name, uiIron(ctx.doc)); return; }
  const purse = goldOf(target);
  text(panel.querySelector('.hw-rename-head'), t('heroes.rename_head', { name }));
  const short = !!q && purse !== null && purse < q.price;
  const iron = uiIron(ctx.doc);
  /* the new interface says an open hunt as a row (characters-iron.js) */
  const why = q && !q.available && !(iron && q.why === 'hunt_open') ? t(Object.prototype.hasOwnProperty.call(RENAME_WHY, q.why) ? RENAME_WHY[q.why] : 'heroes.rename_cant', { name }) : '';
  /* the new interface shows the price as a row (characters-iron.js) */
  text(panel.querySelector('.hw-rename-quote'), !q ? t('heroes.rename_unpriced')
    : [iron ? '' : t(q.free ? 'heroes.rename_quote_free' : 'heroes.rename_quote', { price: gold(q.fullPrice), level: whole(q.level) }), why || (short ? t('heroes.rename_short', { gold: gold(purse) }) : '')].filter(Boolean).join(' '));
  const can = !!q && q.available && !short && !sc.pending;
  /* the question is the one asked (armed-ask.js): another price, or the hero called something else, takes it back */
  if (sc.confirm && (!can || renameAsk(name, sc.typed, q) !== sc.confirm)) sc.confirm = null;
  const ask = panel.querySelector('[data-hs-act="rename-ask"]');
  text(ask, q && !q.free ? t('heroes.rename_price', { price: gold(q.price) }) : t(q && !iron ? 'heroes.rename_price_free' : 'controls.rename'));
  prop(ask, 'disabled', !can || !!sc.confirm);
  prop(panel.querySelector('.hw-rename-in'), 'disabled', sc.pending || !!sc.confirm);
  const cf = panel.querySelector('.hw-confirm');
  cls(cf, 'is-on', !!sc.confirm);
  const yes = panel.querySelector('[data-hs-act="rename-yes"]');
  cls(yes, 'is-on', !!sc.confirm);
  if (sc.confirm && q) {
    text(cf.querySelector('.hw-confirm-q'), iron ? t('roster.confirm_q', { name, typed: sc.typed }) : sc.confirm);
    text(cf.querySelector('.hw-confirm-note'), iron ? t(q.free ? 'roster.old_name' : 'roster.confirm_note') : t(q.free ? 'heroes.confirm_note_free' : 'heroes.confirm_note', { name }));
    text(yes, q.free ? t('controls.rename') : t(iron ? 'heroes.rename_price' : 'heroes.pay', { price: gold(q.price) }));
  }
  prop(yes, 'disabled', sc.pending);
  text(panel.querySelector('.hh-intent-msg'), sc.msg);
  cls(panel, 'is-pending', sc.pending);
}

/** The panel for a name a Game Master took back: why, and one free press. */
function patchFreeName(panel, sc, name, iron) {
  sc.confirm = null;
  text(panel.querySelector('.hw-rename-head'), t(iron ? 'heroes.rename_head' : 'heroes.rename_free_head', { name }));
  text(panel.querySelector('.hw-rename-quote'), t(iron ? 'roster.name_reset' : 'heroes.rename_moderated'));
  const ask = panel.querySelector('[data-hs-act="rename-ask"]');
  text(ask, t(iron ? 'controls.rename' : 'heroes.rename_free'));
  prop(ask, 'disabled', sc.pending);
  prop(panel.querySelector('.hw-rename-in'), 'disabled', sc.pending);
  cls(panel.querySelector('.hw-confirm'), 'is-on', false);
  cls(panel.querySelector('[data-hs-act="rename-yes"]'), 'is-on', false);
  text(panel.querySelector('.hh-intent-msg'), sc.msg);
  cls(panel, 'is-pending', sc.pending);
}

/** The alert settings fold: hero `cs`'s own switches (display-only residue). */
function patchAlertSet(root, cs) {
  const hero = summaryOf(cs).name;
  text(root.querySelector('.hw-alerts-head'), uiIron(root.ownerDocument) ? t('heroes.alerts_from') : t('heroes.alerts_from_hero', { name: hero }));
  for (const box of root.querySelectorAll('[data-hs-act="alert-kind"]')) {
    prop(box, 'checked', alertShown(cs, box.getAttribute('data-kind')));
    attr(box, 'aria-label', alertBoxName(box.getAttribute('data-kind'), hero));
  }
}

/** The new interface's window: the one rename panel and the recruit press patched as ever, then its rows and tabs. The Rename tab names the
    picked hero to the panel, and leaving it closes the panel; a name a Game Master took back opens the tab on that hero (patchRename). */
function patchIron(root, ctx, peers) {
  const sc = scratchOf(ctx.character);
  settlePick(ctx, sc, peers);
  if (sc.tab === 'rename' && sc.slot === null) sc.slot = sc.pick;
  patchRename(root, ctx, peers);
  if (sc.slot !== null && sc.tab !== 'rename') { sc.pick = sc.slot; sc.tab = 'rename'; }
  patchHeroesIron(root, ctx, sc, peers.map((cs) => ({ cs, sum: summaryOf(cs, ctx.alerts) })), (x) => inviteEntry(ctx, x));
  patchAlertSet(root, peers.find((cs) => cs.slot === sc.pick) || ctx.character);
  patchRecruits(root, ctx);
}

/** The new interface's own presses: a hero picked, a tab, that hero's Character window, its alerts read. True when it was one. */
function actIron(ctx, body, action, el, sc, repaint) {
  if (action === 'hero-pick' || action === 'hero-tab') {
    if (sc.pending) return true;
    if (action === 'hero-pick') sc.pick = Number(el.getAttribute('data-slot'));
    else if (HERO_TABS.includes(el.getAttribute('data-tab'))) sc.tab = el.getAttribute('data-tab');
    sc.slot = sc.tab === 'rename' ? sc.pick : null;
    sc.confirm = null; sc.msg = ''; sc.partyMsg = '';
    if (sc.tab !== 'rename') sc.shut = true;
    body.querySelector('.hw-rename-in').value = '';
    if (action === 'hero-pick' && phoneLook(ctx.doc)) body.querySelector('.hz-side').scrollIntoView({ block: 'start' });   // the picked hero's page stands under the rows there
  } else if (action === 'hero-sheet' || action === 'hero-open') {
    const slot = action === 'hero-open' ? Number(el.getAttribute('data-slot')) : sc.pick, win = el.getAttribute('data-win') || 'character';
    if (slot === ctx.character.slot || !ctx.goTo) ctx.show(win); else ctx.goTo(slot, win);
    return true;
  } else if (action === 'alerts-read') readAll(ctx, sc.pick);
  else return false;
  repaint();
  return true;
}

renderCharacters.patch = function patchCharacters(body, ctx) {
  const root = body.querySelector('.hw-command');
  const peers = ctx.peers();
  if (root.classList.contains('hz')) { patchIron(root, ctx, peers); return; }
  rows(root.querySelector('.hw-chars'), peers.map((cs) => summaryOf(cs, ctx.alerts)), {
    key: (x) => String(x.slot),
    build: () => charRow(ctx),
    patch: (li, x) => patchRow(li, x, ctx),
  });
  const inParty = peers.filter((cs) => summaryOf(cs).party).length;
  const seats = (partyMembershipOf(ctx.character) || { seats: [] }).seats;
  text(root.querySelector('.hw-parties-line'), partiesLine(inParty, peers.length, !!(ctx.isPhone && ctx.isPhone()), seats.length >= PARTY.maxSize));
  attr(root.querySelector('.hw-parties-line'), 'title', partiesTip(!!(ctx.isPhone && ctx.isPhone()), seats.length >= PARTY.maxSize));
  text(root.querySelector('.hw-parties-msg'), scratchOf(ctx.character).partyMsg);
  patchRename(root, ctx, peers);
  patchRecruits(root, ctx);
  patchAlertSet(root, ctx.character);
};

renderCharacters.act = function actCharacters(ctx, body, action, ev, el) {
  const iron = !!body.querySelector('.hw-command.hz');
  if (action === 'alert-kind' && ev.type === 'change') { setAlertShown((iron && ctx.peers().find((cs) => cs.slot === scratchOf(ctx.character).pick)) || ctx.character, el.getAttribute('data-kind'), el.checked); return true; }
  if (ev.type !== 'click') return false;
  if (action === 'show') { if (ctx.goTo) ctx.goTo(Number(el.getAttribute('data-slot'))); return true; }
  const sc = scratchOf(ctx.character);
  const repaint = () => renderCharacters.patch(body, ctx);
  if (actRecruits(ctx, body, action, repaint)) return true;
  if (iron && actIron(ctx, body, action, el, sc, repaint)) return true;
  if (action === 'invite') {
    const x = ctx.peers().map((cs) => summaryOf(cs, ctx.alerts)).find((p) => p.slot === Number(el.getAttribute('data-slot')));
    const can = x && inviteEntry(ctx, x);
    if (!can || sc.inviting) return true;
    sc.inviting = true; sc.partyMsg = t('heroes.sending');
    repaint();
    Promise.resolve(can.entry.run(can.target, { open: (id) => ctx.show(id) })).then((r) => r, () => ({ say: t('heroes.invite_failed') })).then((r) => {
      sc.inviting = false; sc.partyMsg = (r && (r.say || r.done)) || '';
      repaint();
    });
    return true;
  }
  if (action === 'rename') {
    if (sc.pending) return true;
    sc.slot = Number(el.getAttribute('data-slot')); sc.confirm = null; sc.msg = '';
    sc.pick = sc.slot; sc.tab = 'rename';
    body.querySelector('.hw-rename-in').value = '';
    repaint();
    return true;
  }
  if (action === 'rename-close') { if (!sc.pending) { sc.slot = null; sc.confirm = null; sc.msg = ''; sc.shut = true; repaint(); } return true; }
  if (action === 'rename-no') { sc.confirm = null; repaint(); return true; }
  const target = sc.slot === null ? null : ctx.peers().find((cs) => cs.slot === sc.slot) || null;
  if (action === 'rename-ask' && target) {
    const n = cleanName(body.querySelector('.hw-rename-in').value);
    if (n.length < 3 || n.length > 20) { sc.msg = t('heroes.name_length'); repaint(); return true; }
    if (n === summaryOf(target).name) { sc.msg = t('heroes.name_same'); repaint(); return true; }
    const q = renameOf(target);
    if (!q || !q.available) { repaint(); return true; }
    /* a name a Game Master took back: the free name, one press, no price to confirm */
    if (q.moderated) {
      runIntent(sc, repaint, () => nameHero(ctx.account, target, n), t('heroes.renaming'), () => {
        body.querySelector('.hw-rename-in').value = '';
        return t('heroes.renamed', { name: n });
      }, target);
      return true;
    }
    sc.typed = n; sc.confirm = renameAsk(summaryOf(target).name, n, q); sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'rename-yes' && sc.confirm && target) {
    const q = renameOf(target), asked = sc.confirm;
    sc.confirm = null;
    if (!q || !q.available || renameAsk(summaryOf(target).name, sc.typed, q) !== asked) { repaint(); return true; }
    const n = sc.typed;
    runIntent(sc, repaint, () => target.renameHero(n, q.price), t('heroes.renaming'), () => {
      body.querySelector('.hw-rename-in').value = '';
      return t('heroes.renamed', { name: n });
    }, target);
    return true;
  }
  return false;
};
