// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-top.js — THE TOP BAR IN TOWN UNDER ?ui=iron (the approved early game prototype, owner 2026-12-22): three framed pieces
// over the World. The heroes, each a portrait with its Level, its name and its Stamina (or what it is doing); the place with its Town / Home
// switch; Tasks, Heroes and the gold. In a hunt the first two go (the Party panel holds the heroes, the hunt bar the place) and the third is a
// small see-through piece beside the Hunt Analyzer.
//
// The strip, its rows, its presses and every value stay src/app/character-strip.js's; it hands its box here after each patch. Tasks and the
// gold are the launcher row's (../launcher.js), which adds heroesHtml between them. Display only: sends nothing, keeps nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import '../../data/text/late/tasks.js';
import { text, attr, cls, element } from '../../render/paint.js';
import { shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { paintHead } from '../hero-face.js';
import { hudSheet } from './iron-hud-sheet.js';

/* A portrait's side in art px: 40 screen px inside the 44 px socket. */
const HEAD_ART_PX = 20;
/* a hero's width while there is room (iron-top.css .char-tab-row): one for all, wider for a name that needs it, up to twenty letters */
const HERO_PX = 142, HERO_MAX = 272, FACE_PX = 61, LONG_NAME = 12;   // FACE_PX: what stands round the name, the portrait and the gaps; LONG_NAME: letters before a name takes the narrow face, so twenty stand whole beside the crown and Invite All

const FACE_HTML = '<span class="it-face"><canvas width="' + 2 * HEAD_ART_PX + '" height="' + 2 * HEAD_ART_PX + '" aria-hidden="true"></canvas><b></b></span>';
const STAM_HTML = '<span class="it-stam"><i aria-hidden="true"></i><b></b></span>';

/** What a hero's second line is: its Stamina while it stands idle in town, else what it is doing (a hunt, a job, training). Pure. */
export const restsNow = (x) => x.doing.kind === 'idle' && Number.isFinite(x.vitals.staminaMs);

/** A doing line's head, whole at the width every hero has: its own short word (Idle), a fight's first word (Hunting, Training), else up to its colon or comma (Working,
    Job Done). The hover keeps the line. The live strip's own short word (character-strip.js fitDoing). Pure. */
export const shortDoing = (doing) => doing.short || (doing.kind === 'hunting' ? /^[^\s:]+/ : /^[^:,]*/).exec(doing.text || '')?.[0] || '';

/** A hero's hover: its Level, what it is doing, then Stamina, Health and Mana, one a line. Pure. */
export function heroTip(x, level) {
  const v = x.vitals, of = (a, b) => Math.round(a) + ' / ' + Math.round(b);
  return [level ? x.name + ', ' + t('heroes.strip_level', { level }) : x.name, x.doing.text,
    Number.isFinite(v.staminaMs) ? t('ironhud.top_stamina', { left: shortTime(v.staminaMs), cap: shortTime(v.staminaCapMs) }) : '',
    v.hpMax ? t('ironhud.top_health', { n: of(v.hp, v.hpMax) }) : '', v.manaMax ? t('ironhud.top_mana', { n: of(v.mana, v.manaMax) }) : ''].filter(Boolean).join('\n');
}

const FITTED = ['is-tight', 'is-names', 'is-headless', 'is-glyphs'];

/* A hero's name as wide as it is written, the leader's crown with it, cut or not: a Range reads the text's own box. */
function titleWidth(doc, li) {
  const name = li.querySelector('.char-tab-name'), lead = li.querySelector('.char-lead:not([hidden])');
  if (!name || !name.firstChild) return 0;
  const r = doc.createRange();
  r.selectNodeContents(name);
  return Math.ceil(r.getBoundingClientRect().width) + (lead ? 15 : 0);
}

/* THE WIDTH THE ROW ASKS FOR: the place stands in the middle of the screen until the heroes reach it (iron-top.css). A hunt hides the strip, and a
   hidden name measures 0: its row keeps the width it had, and is fitted as the strip comes back, before that frame is drawn (hunting review 12-23:
   "Cyrus V…" stood for up to a second on the way back to town). */
const FITS = new WeakMap();   // the strip -> its ResizeObserver
function fitStrip(host, box) {
  if (!host.offsetWidth) return;
  const doc = host.ownerDocument, rb = box.querySelector('.char-tool.is-recruit'), invite = box.querySelector('.char-invite');
  let heroPx = 0;
  for (const li of box.querySelectorAll('.char-tab-row')) {
    const need = Math.min(HERO_MAX, Math.max(HERO_PX, FACE_PX + titleWidth(doc, li)));
    heroPx += need;
    if (li.style.width !== need + 'px') li.style.width = need + 'px';
  }
  const put = (name, px) => { if (host.style.getPropertyValue(name) !== px + 'px') host.style.setProperty(name, px + 'px'); };
  put('--it-w', heroPx + 12 + (rb.hidden ? 0 : rb.querySelectorAll('.it-seat').length * 50 + 4) + (invite.hidden ? 0 : invite.offsetWidth + 12));
  const right = doc.querySelector('.hs-launchers');
  if (right && right.offsetWidth) put('--it-r', right.offsetWidth);
}

/** The strip's box dressed: `heroes` [{ cs, x: summaryOf }] the open heroes, `recruits` how many wait to be recruited. */
export function dressStrip(host, heroes, recruits) {
  const doc = host.ownerDocument;
  hudSheet(doc);
  let box = host.querySelector('.it-heroes');
  if (!box) {
    /* what the live strip fitted its tabs by (character-strip.js fitDoing): here every hero has one width */
    for (const c of FITTED) cls(host, c, false);
    for (const li of host.querySelectorAll('.char-tab-row')) li.style.minWidth = '';
    box = element(doc, '<div class="it-heroes"></div>');
    host.prepend(box);
    box.append(host.querySelector('.char-tabs'), host.querySelector('.char-tool.is-recruit'), host.querySelector('.char-invite'));
  }
  for (const { cs, x } of heroes) {
    const tab = box.querySelector('.char-tab[data-slot="' + x.slot + '"]');
    if (!tab) continue;
    if (!tab.querySelector('.it-face')) {
      tab.prepend(element(doc, FACE_HTML));
      tab.querySelector('.char-tab-main').append(element(doc, STAM_HTML));
    }
    const lv = (levelOf(cs) || {}).level || null, name = tab.querySelector('.char-tab-name');
    cls(name, 'is-long', name.textContent.length > LONG_NAME);
    if (cs.record) paintHead(doc, tab.querySelector('.it-face > canvas'), cs, HEAD_ART_PX);
    text(tab.querySelector('.it-face > b'), lv ? String(lv) : '');
    const rests = restsNow(x);
    cls(tab, 'is-resting', rests);
    text(tab.querySelector('.it-stam > b'), rests ? shortTime(x.vitals.staminaMs) : '');
    text(tab.querySelector('.char-tab-doing'), shortDoing(x.doing));
    /* on the two halves, not the press: the strip writes the press's own title at every patch */
    for (const half of tab.querySelectorAll('.it-face, .char-tab-main')) attr(half, 'title', heroTip(x, lv));
  }
  /* one open seat a recruit: the whole row of them is the press */
  const rb = box.querySelector('.char-tool.is-recruit');
  while (rb.querySelectorAll('.it-seat').length > recruits) rb.querySelector('.it-seat').remove();
  while (rb.querySelectorAll('.it-seat').length < recruits) rb.append(element(doc, '<i class="it-seat" aria-hidden="true"></i>'));
  if (!FITS.has(host)) { const seen = new doc.defaultView.ResizeObserver(() => fitStrip(host, box)); seen.observe(host); FITS.set(host, seen); }
  fitStrip(host, box);
  attr(rb, 'title', t('tasks.recruit'));
  attr(rb, 'aria-label', t('tasks.recruit'));
}

/** The live strip again, its parts back where character-strip.js made them: the window became a phone's under the page, which draws no skin. */
export function undressStrip(host) {
  const box = host.querySelector('.it-heroes'), tools = host.querySelector('.char-strip-tools');
  if (!box) return;
  if (FITS.has(host)) FITS.get(host).disconnect();
  FITS.delete(host);
  for (const e of box.querySelectorAll('.it-face, .it-stam, .it-seat')) e.remove();
  for (const e of box.querySelectorAll('.char-tab')) { cls(e, 'is-resting', false); cls(e.querySelector('.char-tab-name'), 'is-long', false); e.querySelector('.char-tab-main').removeAttribute('title'); }
  const rb = box.querySelector('.char-tool.is-recruit');
  rb.removeAttribute('title'); rb.removeAttribute('aria-label');
  tools.prepend(box.querySelector('.char-invite'), rb);
  box.replaceWith(box.querySelector('.char-tabs'));
  for (const li of host.querySelectorAll('.char-tab-row')) li.style.width = '';
  for (const v of ['--it-w', '--it-r']) host.style.removeProperty(v);
}

/** Heroes, between Tasks and the gold, with the count of every hero's waiting lines. */
export function heroesHtml(ctx) {
  const heroes = ctx.alerts && ctx.account ? ctx.account.characters().map((cs) => ({ cs, n: ctx.alerts.countFor(cs.slot) })).filter((h) => h.n) : [];
  const waiting = heroes.reduce((n, h) => n + h.n, 0), open = ctx.wm.isOpen('characters');
  /* whose lines wait, the number on each */
  const title = waiting ? heroes.map((h) => t('heroes.strip_alert_hero', { name: nameOf(h.cs) || t('shell.character', { slot: h.cs.slot + 1 }), count: h.n })).join('\n') : t('heroes.strip_all_title');
  return '<button type="button" class="it-go' + (open ? ' is-on' : '') + '" data-app="all" title="' + esc(title) + '" aria-label="' + esc(t('heroes.strip_all')) + '"><i aria-hidden="true"></i><span>' + esc(t('heroes.strip_all')) + '</span>'
    + (waiting ? '<b class="hk-n">' + waiting + '</b>' : '') + '</button>';
}
