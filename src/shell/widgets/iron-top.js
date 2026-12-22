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
import { paintHead } from '../hero-face.js';
import { hudSheet } from './iron-hud-sheet.js';

/* A portrait's side in art px: 40 screen px inside the 44 px socket. */
const HEAD_ART_PX = 20;

const FACE_HTML = '<span class="it-face"><canvas width="' + 2 * HEAD_ART_PX + '" height="' + 2 * HEAD_ART_PX + '" aria-hidden="true"></canvas><b></b></span>';
const STAM_HTML = '<span class="it-stam"><i aria-hidden="true"></i><b></b></span>';

/** What a hero's second line is: its Stamina while it stands idle in town, else what it is doing (a hunt, a job, training). Pure. */
export const restsNow = (x) => x.doing.kind === 'idle' && Number.isFinite(x.vitals.staminaMs);

/** A hero's hover: its Level, what it is doing, then Stamina, Health and Mana, one a line. Pure. */
export function heroTip(x, level) {
  const v = x.vitals, of = (a, b) => Math.round(a) + ' / ' + Math.round(b);
  return [level ? x.name + ', ' + t('heroes.strip_level', { level }) : x.name, x.doing.text,
    Number.isFinite(v.staminaMs) ? t('ironhud.top_stamina', { left: shortTime(v.staminaMs), cap: shortTime(v.staminaCapMs) }) : '',
    v.hpMax ? t('ironhud.top_health', { n: of(v.hp, v.hpMax) }) : '', v.manaMax ? t('ironhud.top_mana', { n: of(v.mana, v.manaMax) }) : ''].filter(Boolean).join('\n');
}

/** The strip's box dressed: `heroes` [{ cs, x: summaryOf }] the open heroes, `recruits` how many wait to be recruited. */
export function dressStrip(host, heroes, recruits) {
  const doc = host.ownerDocument;
  hudSheet(doc);
  let box = host.querySelector('.it-heroes');
  if (!box) {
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
    const lv = (levelOf(cs) || {}).level || null;
    if (cs.record) paintHead(doc, tab.querySelector('.it-face > canvas'), cs, HEAD_ART_PX);
    text(tab.querySelector('.it-face > b'), lv ? String(lv) : '');
    const rests = restsNow(x);
    cls(tab, 'is-resting', rests);
    text(tab.querySelector('.it-stam > b'), rests ? shortTime(x.vitals.staminaMs) : '');
    text(tab.querySelector('.char-tab-doing'), x.doing.text);
    attr(tab, 'title', heroTip(x, lv));
  }
  /* one open seat a recruit: the whole row of them is the press */
  const rb = box.querySelector('.char-tool.is-recruit');
  while (rb.querySelectorAll('.it-seat').length > recruits) rb.querySelector('.it-seat').remove();
  while (rb.querySelectorAll('.it-seat').length < recruits) rb.append(element(doc, '<i class="it-seat" aria-hidden="true"></i>'));
  /* the width the row asks for: the place stands in the middle of the screen until the heroes reach it (iron-top.css) */
  const invite = box.querySelector('.char-invite');
  host.style.setProperty('--it-w', box.querySelectorAll('.char-tab-row').length * 138 + 12 + (rb.hidden ? 0 : recruits * 50 + 4) + (invite.hidden ? 0 : invite.offsetWidth + 12) + 'px');
  attr(rb, 'title', t('tasks.recruit'));
  attr(rb, 'aria-label', t('tasks.recruit'));
}

/** Heroes, between Tasks and the gold, with the count of every hero's waiting lines. */
export function heroesHtml(ctx) {
  const waiting = ctx.alerts && ctx.account ? ctx.account.characters().reduce((n, cs) => n + ctx.alerts.countFor(cs.slot), 0) : 0, open = ctx.wm.isOpen('characters');
  return '<button type="button" class="it-go' + (open ? ' is-on' : '') + '" data-app="all" title="' + esc(t('heroes.strip_all_title')) + '" aria-label="' + esc(t('heroes.strip_all')) + '"><i aria-hidden="true"></i><span>' + esc(t('heroes.strip_all')) + '</span>'
    + (waiting ? '<b class="hk-n">' + waiting + '</b>' : '') + '</button>';
}
