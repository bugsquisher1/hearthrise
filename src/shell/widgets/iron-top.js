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
import { huntOf } from '../../session/hunt-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { paintHead } from '../hero-face.js';
import { patchTodo, pressTodo, TODO_HTML } from '../hero-todo.js';
import { heroKeyWord } from '../hero-keys.js';
import { hudSheet } from './iron-hud-sheet.js';

/* A portrait's side in art px: 40 screen px inside the 44 px socket. */
const HEAD_ART_PX = 20;
/* a hero's width while there is room (iron-top.css .char-tab-row): one for all, wider for a name that needs it, up to twenty letters */
const HERO_PX = 142, HERO_MAX = 272, FACE_PX = 61, LONG_NAME = 12;   // FACE_PX: what stands round the name, the portrait and the gaps; LONG_NAME: letters before a name takes the narrow face, so twenty stand whole beside the crown and Invite All
/* another player's hero in the party has no portrait: its paddings, and the least it stands in while the row is short of room */
const BARE_PX = 18, ALLY_MIN = 76;
/* the row's own frame, and what the place and the two gaps keep beside it (iron-top.css .char-strip's first column) */
const FRAME_PX = 12, PLACE_PX = 380;
/* the place as pictures alone (iron-top.css .is-icons), and what Heroes' press gives up beside its word there */
const PLACE_ICONS_PX = 150, GO_AIR_PX = 10;
/* ...and what the hourglass and the crest keep, which go last (.is-bare) */
const GLASS_PX = 18, CREST_PX = 42;

const FACE_HTML = '<span class="it-face"><img alt="" aria-hidden="true" draggable="false"><b></b></span>';
const STAM_HTML = '<span class="it-stam"><i aria-hidden="true"></i><b></b></span>';

/** What a hero's second line is: its Stamina while it stands idle in town, else what it is doing (a hunt, a job, training). Pure. */
export const restsNow = (x) => x.doing.kind === 'idle' && Number.isFinite(x.vitals.staminaMs);

/** A doing line's head, whole at the width every hero has: its own short word (Idle), a fight's first word (Hunting, Training), else up to its colon or comma (Working,
    Job Done). The hover keeps the line. The live strip's own short word (character-strip.js fitDoing). Pure. */
export const shortDoing = (doing) => doing.short || (doing.kind === 'hunting' ? /^[^\s:]+/ : /^[^:,]*/).exec(doing.text || '')?.[0] || '';

/** A hero's hover: its Level and its key (`key`: hero-keys.js heroKeyWord), what it is doing, then Stamina, Health and Mana, one a line. Pure. */
export function heroTip(x, level, key = '') {
  const v = x.vitals, of = (a, b) => Math.round(a) + ' / ' + Math.round(b);
  return [(level ? x.name + ', ' + t('heroes.strip_level', { level }) : x.name) + (key ? ' (' + key + ')' : ''), x.doing.text,
    Number.isFinite(v.staminaMs) ? t('ironhud.top_stamina', { left: shortTime(v.staminaMs), cap: shortTime(v.staminaCapMs) }) : '',
    v.hpMax ? t('ironhud.top_health', { n: of(v.hp, v.hpMax) }) : '', v.manaMax ? t('ironhud.top_mana', { n: of(v.mana, v.manaMax) }) : ''].filter(Boolean).join('\n');
}

const FITTED = ['is-tight', 'is-names', 'is-headless', 'is-glyphs'];

/* A text as wide as it is written, cut or not: a Range reads the text's own box. A hidden one is 0. */
function wide(doc, el) {
  if (!el || !el.firstChild) return 0;
  const r = doc.createRange();
  r.selectNodeContents(el);
  return Math.ceil(r.getBoundingClientRect().width);
}

/** Each hero's width in a row of `room` px. rows: [{ ally, pad, name, line }], `pad` what stands round its text, `name` and `line` its two texts' widths.
    With room, one width for all, wider for a name that needs it. Short of it (hunting review 12-23 H127: six heroes at 1366 cut "Dinah" and ran each
    Stamina into the next hero), the player's own heroes stand as narrow as their two lines let them, whole, and a friend's share what is left, the
    shorter name first: `close`, their second line is the Level alone. `over`: not even that fits. Pure. */
export function rowWidths(rows, room) {
  const sum = (l) => l.reduce((n, x) => n + x, 0);
  const full = rows.map((r) => Math.min(HERO_MAX, Math.max(HERO_PX, r.pad + r.name)));
  if (sum(full) <= room) return { px: full, close: false, over: false };
  const px = rows.map((r) => (r.ally ? ALLY_MIN : Math.min(HERO_MAX, r.pad + Math.max(r.name, r.line)))), every = rows.map((_, i) => i);
  let left = room - sum(px);
  const over = left < 0;
  const short = (l, want) => l.map((i) => [i, want(i) - px[i]]).filter((x) => x[1] > 0).sort((a, b) => a[1] - b[1]);
  const share = (l) => l.forEach(([i, n], k) => { const more = Math.max(0, Math.min(n, Math.floor(left / (l.length - k)))); px[i] += more; left -= more; });
  share(short(every.filter((i) => rows[i].ally), (i) => rows[i].pad + rows[i].name));
  share(short(every, (i) => full[i]));
  return { px, close: true, over };
}

/* THE WIDTH THE ROW ASKS FOR: the place stands in the middle of the screen until the heroes reach it (iron-top.css). A hunt hides the strip, and a
   hidden name measures 0: its row keeps the width it had, and is fitted as the strip comes back, before that frame is drawn (hunting review 12-23:
   "Cyrus V…" stood for up to a second on the way back to town). */
const FITS = new WeakMap();   // the strip -> its ResizeObserver
function fitStrip(host, box) {
  if (!host.offsetWidth) return;
  const doc = host.ownerDocument, rb = box.querySelector('.char-tool.is-recruit'), invite = box.querySelector('.char-invite');
  const put = (name, px) => { if (host.style.getPropertyValue(name) !== px + 'px') host.style.setProperty(name, px + 'px'); };
  const right = doc.querySelector('.hs-launchers');
  const air = getComputedStyle(host), rest = FRAME_PX + (rb.hidden ? 0 : rb.querySelectorAll('.it-seat').length * 50 + 4) + (invite.hidden ? 0 : invite.offsetWidth + 12);
  /* the right piece with its word, whether or not it shows it now */
  const word = wide(doc, right && right.querySelector('.it-go > span')) + GO_AIR_PX, wordless = host.classList.contains('is-icons');
  const tools = right && right.offsetWidth ? right.offsetWidth + (wordless ? word : 0) : 290;
  const room = host.clientWidth - parseFloat(air.paddingLeft) - parseFloat(air.paddingRight) - tools - PLACE_PX - rest;
  const lis = [...box.querySelectorAll('.char-tab-row')];
  const rows = lis.map((li) => {
    const stam = wide(doc, li.querySelector('.it-stam > b'));
    return { ally: li.classList.contains('is-ally'), pad: li.querySelector('.it-face') ? FACE_PX : BARE_PX,
      name: wide(doc, li.querySelector('.char-tab-name')) + (li.querySelector('.char-lead:not([hidden])') ? 15 : 0),
      stam, doing: wide(doc, li.querySelector('.char-unopened-line') || li.querySelector('.char-tab-doing')) };
  });
  /* A BROWSER ON HALF THE SCREEN (review T134: at 955 each Stamina ran into the next hero): the place and Heroes keep their pictures and give the heroes their words' room. A friend's hero beside four
     there still cut "11 h 59 min" in Polish (T168): the hourglass and the crest go, so a time and the player's own names stand whole */
  const fit = (glass, more) => rowWidths(rows.map((x) => ({ ...x, line: Math.max(x.stam && x.stam + glass, x.doing) })), room + more);
  const said = fit(GLASS_PX, 0), icons = PLACE_PX - PLACE_ICONS_PX + word, small = said.over ? fit(GLASS_PX, icons) : said, bare = small.over;
  const { px, close } = bare ? fit(0, icons + CREST_PX) : small;
  cls(host, 'is-icons', said.over);
  cls(host, 'is-bare', bare);
  for (const b of host.querySelectorAll('.world-scene')) attr(b, 'title', said.over ? b.textContent : null);
  put('--it-r', said.over ? tools - word : tools);
  lis.forEach((li, i) => { if (li.style.width !== px[i] + 'px') li.style.width = px[i] + 'px'; });
  cls(host, 'is-close', close);
  put('--it-w', px.reduce((n, x) => n + x, 0) + rest);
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
  const order = Array.from(box.querySelectorAll('.char-tab, .char-unopened'));
  const all = heroes.map((h) => h.cs), shown = heroes.find((h) => box.querySelector('.char-tab.is-shown[data-slot="' + h.x.slot + '"]')), on = shown ? shown.cs : all[0];
  for (const { cs, x } of heroes) {
    const tab = box.querySelector('.char-tab[data-slot="' + x.slot + '"]');
    if (!tab) continue;
    if (!tab.querySelector('.it-face')) {
      tab.prepend(element(doc, FACE_HTML));
      tab.querySelector('.char-tab-main').append(element(doc, STAM_HTML));
      const todo = element(doc, TODO_HTML);
      todo.addEventListener('click', () => pressTodo(todo));
      tab.after(todo);
    }
    patchTodo(tab.parentNode.querySelector('.hp-todo'), cs, { doc, heroes: all, account: null, on });
    const lv = (levelOf(cs) || {}).level || null, name = tab.querySelector('.char-tab-name');
    cls(name, 'is-long', name.textContent.length > LONG_NAME);
    if (cs.record) paintHead(doc, tab.querySelector('.it-face > img'), cs, HEAD_ART_PX);
    text(tab.querySelector('.it-face > b'), lv ? String(lv) : '');
    const rests = restsNow(x);
    cls(tab, 'is-resting', rests);
    text(tab.querySelector('.it-stam > b'), rests ? shortTime(x.vitals.staminaMs) : '');
    text(tab.querySelector('.char-tab-doing'), shortDoing(x.doing));
    /* on the two halves, not the press: the strip writes the press's own title at every patch */
    for (const half of tab.querySelectorAll('.it-face, .char-tab-main')) attr(half, 'title', heroTip(x, lv, order.length > 1 ? heroKeyWord(order.indexOf(tab) + 1) : ''));
  }
  /* an own hero this page has not open: Play and its Level, whole at every width, and what it is doing on its hover ("Level 12, hunti…" at 1366) */
  for (const li of box.querySelectorAll('.is-unopened')) {
    const line = li.querySelector('.char-unopened-line'), doing = line.querySelector('.char-tab-doing').textContent, level = li.dataset.level;
    if (!line.querySelector('.it-level')) line.append(element(doc, '<small class="char-tab-doing it-level"></small>'));
    text(line.querySelector('.it-level'), level ? t('heroes.strip_level', { level }) : doing);
    attr(li.querySelector('.char-tab-main'), 'title', li.querySelector('.char-unopened').title + '\n' + doing);
  }
  /* another player's hero: its Level alone where the row is short of room, what it is doing on its hover (rowWidths) */
  for (const li of box.querySelectorAll('.is-ally')) {
    const main = li.querySelector('.char-tab-main'), name = main.querySelector('.char-tab-name'), level = li.dataset.level, doing = main.querySelector('.char-tab-doing').textContent;
    cls(name, 'is-long', name.textContent.length > LONG_NAME);
    if (!main.querySelector('.it-level')) main.append(element(doc, '<small class="char-tab-doing it-level"></small>'));
    text(main.querySelector('.it-level'), level ? t('heroes.strip_level', { level }) : doing);
    attr(main, 'title', li.querySelector('.char-ally').title + '\n' + doing);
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
  for (const e of box.querySelectorAll('.it-face, .it-stam, .it-seat, .it-level, .hp-todo')) e.remove();
  cls(host, 'is-close', false);
  cls(host, 'is-icons', false);
  for (const e of box.querySelectorAll('.char-tab, .char-ally')) { cls(e, 'is-resting', false); cls(e.querySelector('.char-tab-name'), 'is-long', false); e.querySelector('.char-tab-main').removeAttribute('title'); }
  const rb = box.querySelector('.char-tool.is-recruit');
  rb.removeAttribute('title'); rb.removeAttribute('aria-label');
  tools.prepend(box.querySelector('.char-invite'), rb);
  box.replaceWith(box.querySelector('.char-tabs'));
  for (const li of host.querySelectorAll('.char-tab-row')) li.style.width = '';
  for (const v of ['--it-w', '--it-r']) host.style.removeProperty(v);
}

/** Heroes, between Tasks and the gold, with the count of every hero's waiting lines in a hunt: in town each hero's own plate beside it has its number. */
export function heroesHtml(ctx) {
  const heroes = ctx.alerts && ctx.account ? ctx.account.characters().map((cs) => ({ cs, n: ctx.alerts.countFor(cs.slot) })).filter((h) => h.n) : [];
  const waiting = heroes.reduce((n, h) => n + h.n, 0), open = ctx.wm.isOpen('characters'), h = huntOf(ctx.character), sum = h && !h.ended ? waiting : 0;
  /* whose lines wait, the number on each */
  const title = waiting ? heroes.map((h) => t('heroes.strip_alert_hero', { name: nameOf(h.cs) || t('shell.character', { slot: h.cs.slot + 1 }), count: h.n })).join('\n') : t('heroes.strip_all_title');
  return '<button type="button" class="it-go' + (open ? ' is-on' : '') + '" data-app="all" title="' + esc(title) + '" aria-label="' + esc(t('heroes.strip_all')) + '"><i aria-hidden="true"></i><span class="it-go-w">' + esc(t('heroes.strip_all')) + '</span>'
    + (sum ? '<b class="hk-n">' + sum + '</b>' : '') + '</button>';
}
