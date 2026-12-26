// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/honor.js — THE ROLL OF HONOR (loaded on its first open: ./honor-door.js): HAVORA'S HEROES, IN ORDER.
//
// A town's roll, not a table: one board at a time (src/data/honor-roll.js picks which
// boards exist), each line a place, a hero's name and the number that earned it. The
// viewed hero is marked on the roll, and below it the window says where that hero stands
// even when it is far off the top: its place, the hero one place up and how far ahead.
// An empty board says so and invites the first; a hero not on a board is told how to get on.
//   Picking a board   ONE hr_leaderboard read (src/session/honor-roll.js readBoard)
//   While open        the board is asked again every two minutes (the server rebuilds its
//                     boards every five; "Updated N minutes ago" is the server's stamp)
// Every number is the server's: places (shared on a tie), levels, scores, the count and the
// stamp. The window adds nothing up and ranks nobody (CLAUDE.md §1, §6).
// ════════════════════════════════════════════════════════════════════════
import { readBoard } from '../../session/honor-roll.js';
import { readTrials } from '../../session/boss-trials.js';
import { nameOf } from '../../session/item-sections.js';
import { HONOR_BOARDS, honorBoard, honorGroups } from '../../data/honor-roll.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { glyphSvg } from '../widgets/bits.js';
import { refusalText } from '../intent-words.js';
import { t } from '../../render/player-text.js';
import { nthMark } from '../../data/lang.js';
import { markPlayer, playerTargetOf } from '../context-menu.js';
import { socialDoor, HOST, hostIn } from './social-iron/door.js';

/* THE NEW INTERFACE'S LEADERBOARDS (?ui=iron, ./honor-iron.js) */
const IRON = socialDoor(new URL('./honor-iron.js', import.meta.url).href + new URL(import.meta.url).search);

/** Asked again while the window stays open, and after a read that did not land (ms of the shell's clock). */
const REASK_MS = 120000;
const RETRY_MS = 15000;
const SCRATCH = new WeakMap();
/* Display scratch per CharacterSession: the board picked, the server's last answer, the read in flight. */
const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) { s = { board: HONOR_BOARDS[0].id, roll: null, asking: false, askedAt: -Infinity, stale: true, msg: '' }; SCRATCH.set(cs, s); }
  return s;
};

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st. */
export function ordinal(n) {
  const tt = n % 100;
  const sfx = nthMark() ?? (tt >= 11 && tt <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
  return whole(n) + sfx;
}

/** When the server last rebuilt the boards, in plain words. */
export function freshWords(atMs, nowMs) {
  if (!Number.isFinite(atMs)) return '';
  const m = Math.max(0, Math.floor((nowMs - atMs) / 60000));
  if (m < 1) return t('town.updated_just_now');
  if (m < 60) return t('town.updated_minutes_ago', { count: m, m });
  const h = Math.floor(m / 60);
  return t('town.updated_hours_ago', { count: h, h });
}

/* The number on a line: "Level 8" with its XP under it, or "Total level 45". */
const valueOf = (b, r) => (b.reads === 'gold' ? gold(r.score) : b.reads === 'total' ? t('town.total_level', { level: whole(r.level) }) : t('town.level', { level: whole(r.level) }));
const xpOf = (b, r) => (b.reads === 'total' || b.reads === 'gold' ? '' : t('shell.n_xp', { n: whole(r.score) }));
/* A board of accounts: one row each, shown as its lead hero, whichever hero is on screen. */
const ofAccounts = (b) => b.accounts === true;

/* How far ahead the next account is, in the board's own unit. */
const gapOf = (b, gap) => (b.reads === 'gold' ? gold(gap) : b.reads === 'total' ? t('town.n_levels', { count: gap, n: whole(gap) }) : t('shell.n_xp', { n: whole(gap) }));

function lineHtml() {
  return '<li class="hr-line"><span class="hr-place"></span><span class="hr-name"><button type="button" class="hr-who" data-hs-act="who"><b></b></button><small></small></span>'
    + '<span class="hr-val"><b></b><small></small></span></li>';
}

function patchLine(li, r, st) {
  const viewed = r.mine && (ofAccounts(st.b) || r.slot === st.slot);
  cls(li, 'is-first', r.place === 1);
  cls(li, 'is-mine', r.mine);
  cls(li, 'is-viewed', viewed);
  attr(li, 'aria-current', viewed ? 'true' : null);
  text(li.querySelector('.hr-place'), ordinal(r.place));
  text(li.querySelector('.hr-name b'), r.name);
  markPlayer(li, { name: r.name });   // a name opens that hero's Inspect: no account id crosses here, the server finds it by name
  text(li.querySelector('.hr-name small'), ofAccounts(st.b) ? (r.mine ? t('town.you') : '') : viewed ? t('town.you') : r.mine ? t('town.same_account') : '');
  text(li.querySelector('.hr-val b'), valueOf(st.b, r));
  text(li.querySelector('.hr-val small'), xpOf(st.b, r));
}

const lineRows = (host, list, st, doc) => rows(host, list, {
  key: (r) => String(r.rank), build: () => element(doc, lineHtml()), patch: (li, r) => patchLine(li, r, st),
});

/** The skeleton (built once per opening): the board is asked for afresh. */
export function renderHonor(ctx) {
  if (ctx && ctx.character) { const sc = scratchOf(ctx.character); sc.stale = true; sc.msg = ''; }
  if (ctx && ctx.account && TRIALS.get(ctx.account) === 'failed') TRIALS.delete(ctx.account);
  if (IRON.on(ctx && ctx.doc)) return HOST;
  const options = honorGroups().map((g) => '<optgroup label="' + esc(g.group) + '">'
    + g.boards.map((b) => '<option value="' + esc(b.id) + '">' + esc(b.label) + '</option>').join('') + '</optgroup>').join('');
  return '<div class="hw-honor">'
    + '<label class="hr-pick"><span>' + t('town.board') + '</span><select class="hh-select" data-hs-act="board" aria-label="' + t('town.which_leaderboard_to_read') + '">' + options + '</select></label>'
    + '<header class="hr-head"><span class="hr-glyph" aria-hidden="true"></span><span class="hr-head-words"><b class="hr-title"></b><small class="hr-why"></small></span></header>'
    + '<p class="hw-cap"><span class="hr-count"></span><span class="hr-fresh"></span></p>'
    + '<ol class="hr-roll" aria-label="' + t('town.the_leaderboard') + '"></ol>'
    + '<p class="hh-empty hr-empty"></p>'
    + '<section class="hr-you"><h3 class="hw-ledger-head is-on">' + t('town.standing') + '</h3>'
    + '<p class="hr-you-line"></p><ol class="hr-roll hr-near" aria-label="' + t('town.nearby_ranks') + '"></ol><p class="hr-you-next"></p></section>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

/* Where the viewed hero stands: { line, next, near } in plain words, from the server's own rows. */
function standing(b, roll, slot) {
  const accounts = ofAccounts(b);
  const me = (accounts ? roll.mine[0] : roll.mine.find((m) => m.slot === slot)) || null;
  if (!me) return { line: t('town.not_ranked_yet', { join: b.join }), next: '', near: [] };
  const shared = roll.top.concat(me.near).some((r) => r.place === me.place && r.rank !== me.rank);
  const line = t('town.rank_of', { x: shared ? t('town.tied') + ' ' : '', place: ordinal(me.place), total: whole(roll.total), name: accounts ? t('town.led_by', { name: me.name }) : '' });
  const up = me.near.filter((r) => r.place < me.place).sort((x, y) => y.rank - x.rank)[0];
  const gap = up ? up.score - me.score : 0;
  const next = !up ? '' : t('town.next_up_ahead', { name: up.name, gold: accounts ? t('town.s_account', { gap: gapOf(b, gap) }) : b.reads === 'total'
    ? t('town.levels', { count: gap, gap: whole(gap) }) : t('town.xp', { gap: whole(gap) }) });
  const inTop = roll.top.some((r) => r.rank === me.rank);
  return { line, next, near: inTop ? [] : me.near };
}

/* BOSS TRIALS' PRESS: shown once the server answers for them (its switch, 3231-boss-trials.sql); asked once an account while they are closed */
const TRIALS = new WeakMap();   // the account -> 'asking' | 'closed' | 'open' | 'failed' (asked again on the next opening)
function trialsOpen(ctx) {
  const a = ctx.account;
  if (!a || !ctx.character) return false;
  if (!TRIALS.has(a)) {
    TRIALS.set(a, 'asking');
    readTrials(a, ctx.character, 'damage', null).then((r) => { if (r.ok) { TRIALS.set(a, 'open'); ctx.refresh('honor'); } else TRIALS.set(a, r.error === 'feature_off' ? 'closed' : 'failed'); });
  }
  return TRIALS.get(a) === 'open';
}

renderHonor.patch = function patchHonor(body, ctx) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-honor'), host = hostIn(body);
  if (!cs || !(root || host)) return;
  const sc = scratchOf(cs);
  const b = honorBoard(sc.board) || HONOR_BOARDS[0];
  const roll = sc.roll && sc.roll.board === b.id ? sc.roll : null;
  if (host) IRON.patch(host, () => ctx.refresh('honor'), (iron) => iron.patchIron(host, ctx, { b, roll, trials: trialsOpen(ctx), wait: (!sc.asking && sc.msg) || t('town.reading_the_board'), note: roll ? sc.msg : '' }));
  else patchBoard(root, ctx, sc, b, roll);
  readDue(ctx, cs, sc, b);
};

function patchBoard(root, ctx, sc, b, roll) {
  const cs = ctx.character, st = { b, slot: cs.slot };
  const select = root.querySelector('[data-hs-act="board"]');
  if (select.value !== b.id) prop(select, 'value', b.id);
  const glyph = root.querySelector('.hr-glyph');
  if (glyph.getAttribute('data-glyph') !== b.glyph) { glyph.innerHTML = glyphSvg(ctx.glyphs, b.glyph); attr(glyph, 'data-glyph', b.glyph); }
  text(root.querySelector('.hr-title'), b.label);
  text(root.querySelector('.hr-why'), b.why);
  const n = roll ? roll.total : null;
  text(root.querySelector('.hr-count'), !n ? '' : t(ofAccounts(b) ? 'town.accounts_on_board' : 'town.heroes_on_board', { count: n, n: whole(n) }));   // an empty roll says so below
  text(root.querySelector('.hr-fresh'), roll ? freshWords(roll.refreshedAt, Date.now()) : '');
  lineRows(root.querySelector('.hr-roll:not(.hr-near)'), roll ? roll.top : [], st, ctx.doc);
  const empty = root.querySelector('.hr-empty');
  cls(empty, 'is-on', !roll || !roll.top.length);
  text(empty, !roll ? (sc.asking ? t('town.reading_the_board') : sc.msg || t('town.reading_the_board')) : b.empty);
  const you = roll ? standing(b, roll, cs.slot) : null;
  cls(root.querySelector('.hr-you'), 'is-on', !!you);
  text(root.querySelector('.hr-you h3'), ofAccounts(b) ? t('town.account_standing') : t('town.hero_standing'));
  text(root.querySelector('.hr-you-line'), you ? you.line : '');
  lineRows(root.querySelector('.hr-near'), you ? you.near : [], st, ctx.doc);
  text(root.querySelector('.hr-you-next'), you ? you.next : '');
  text(root.querySelector('.hh-intent-msg'), roll ? sc.msg : '');
}

/* THE READ: once per opening, on a new board, and every REASK_MS while open (a read, never the record). */
function readDue(ctx, cs, sc, b) {
  const due = sc.stale || ctx.now() - sc.askedAt >= REASK_MS;
  if (due && !sc.asking && ctx.account) {
    const want = b.id;
    sc.asking = true; sc.stale = false; sc.askedAt = ctx.now();
    readBoard(ctx.account, cs, want).then((r) => {
      sc.asking = false;
      if (r.ok) { sc.roll = r.roll; sc.msg = ''; } else {
        sc.askedAt = ctx.now() - REASK_MS + RETRY_MS;   // asked again in RETRY_MS, never on every tick
        if (sc.board === want) sc.msg = refusalText(r, cs);
      }
      ctx.refresh('honor');
    });
  }
}

function pickBoard(ctx, id) {
  const b = honorBoard(id);
  if (!b) return false;
  const sc = scratchOf(ctx.character);
  if (sc.board !== b.id) { sc.board = b.id; sc.stale = true; sc.msg = ''; }
  ctx.refresh('honor');
  return true;
}

renderHonor.events = Object.freeze(['mouseover', 'mouseout']);

renderHonor.act = function actHonor(ctx, body, action, ev, tt) {
  const host = hostIn(body);
  if (host) return !!ctx.character && !!IRON.body && IRON.body.actIron(ctx, host, action, ev, tt, (id) => pickBoard(ctx, id));
  if (action === 'who' && ev.type === 'click') { const p = playerTargetOf(tt); return !!p && ctx.menu.run('inspect', p); }
  if (action !== 'board' || ev.type !== 'change' || !ctx.character) return false;
  return pickBoard(ctx, tt.value);
};
