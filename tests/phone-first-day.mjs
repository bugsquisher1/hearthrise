#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/phone-first-day.mjs — WHAT A NEW PLAYER'S PHONE HID ON THE FIRST DAY (blind phone player 2026-12-22, v0.3.36 at 750x342).
//
//   node tests/phone-first-day.mjs            the rules
//   node tests/phone-first-day.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: in-page-60 | A phone's first day - the return card, the recruits, the hero list and the Tower key read whole
// ci-run: node tests/phone-first-day.mjs
// ci-run: node tools/mutant-gate.mjs node tests/phone-first-day.mjs --mutate
//
// mutant-anchors: src/styles/summary.css src/styles/windows.css src/styles/app.css src/styles/tower.css src/styles/roads.css
// mutant-writes-tree: no — a mutant is the stylesheet the page is served
// mutant-rule-functions: measure
//
// The game's own markup (away.js renderAway, recruits-pane.js recruitsHtml, character-list.js, tower.js renderTower) under play.html's own
// stylesheets and self-hosted faces (a name's width is the rule), at 750x342, 844x390 and 922x423. No game boots: these are layout rules alone.
//   PD-1 THE RETURN CARD LEADS WITH WHAT WAS EARNED: its gold press and its OK stand on one row (two stuck rows left two lines to read and what
//        eight hours earned under the fold), neither over the other, both whole; the next step, the best find and the party's gold stand whole above them, in that order, before a row a
//        hero (played 2026-12-29: OK alone in view, the reward waiting in town under the fold); Carry on's too.
//        With the Summary link up the foot is a row of its own under the press.
//   PD-2 THE FIRST TWO RECRUITS WHOLE AS THE LIST OPENS, their press on none of the three: a recruit's weapon and name share a line and its job is the one line under them.
//   PD-3 A HERO'S NAME IS WHOLE on the hero list of four ("B...", "O..."), PLAY inside its own row.
//   PD-4 THE TOWER'S NEXT KEY IS WHOLE beside the floors ("Bronze Ke").
//   PD-5 THE TALENTS TIP LIES ON NOTHING IT IS ABOUT: a band over the trees, never on them, on Auto-Allocate Points or on Follow Talent Tree, in three languages (the 50-party
//        audit, 2026-12-26; reviewed 2026-12-31: it covered the talents). While a tree is chosen the three stand side by side, each with its first lines in sight.
//   PD-6 A BOSS'S RESULT STANDS BESIDE THE STEP CARD, never under it ("No Rare Drop" half under Return to Town, reviewed 2026-12-31).
//   PD-7 WITH THE DEPTH LIMIT OPEN PAST DEPTH 25, what a death costs, Enter, the three plates and the number are in sight as they open (at 844x390 the red line lay under the
//        screen, reviewed 2026-12-31).
// Exit 0 green, 1 red, 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { renderAway } from '../src/shell/windows/away.js';
import { recruitsHtml } from '../src/shell/windows/recruits-pane.js';
import { characterListHtml } from '../src/app/character-list.js';
import { renderBossBar } from '../src/shell/widgets/boss-bar.js';
import { footHtml } from '../src/shell/windows/hunt-detail.js';
import { stanceHtml } from '../src/shell/windows/company-pane.js';
import { renderTower } from '../src/shell/windows/tower.js';
import { renderBody as renderTalents } from '../src/shell/windows/talents/index.js';
import { COACH_TEXT as EN_COACH } from '../src/data/text/coach.js';
import { ROADS_TEXT as EN_ROADS } from '../src/data/text/roads.js';
import { COACH as PT_COACH } from '../src/data/text/pt-BR/coach.js';
import { ROADS as PT_ROADS } from '../src/data/text/pt-BR/roads.js';
import { COACH as PL_COACH } from '../src/data/text/pl-PL/coach.js';
import { ROADS as PL_ROADS } from '../src/data/text/pl-PL/roads.js';
import { STARTER_PICKS } from '../src/data/how-to-play.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GUARD = 'tests/phone-first-day.mjs';
const VIEWS = [[750, 342], [844, 390], [922, 423]];
const LINKED = [...readFileSync(join(ROOT, 'play.html'), 'utf8').matchAll(/<link rel="stylesheet" href="(src\/styles\/[a-z]+\.css)/g)].map((m) => m[1]);
/* ...and the sheets a window brings (src/shell/lazy-sheet.js PLACED), at their place before app.css */
const PLACED = /PLACED = Object\.freeze\(\[([^\]]+)\]/.exec(readFileSync(join(ROOT, 'src/shell/lazy-sheet.js'), 'utf8'))[1].match(/[a-z]+/g).map((n) => 'src/styles/' + n + '.css');
const SHEETS = LINKED.flatMap((s) => (s === 'src/styles/app.css' ? [...PLACED, s] : [s])).concat('src/styles/roads.css');
/* the tip's words and its button's, each language's own table */
const TIPS = [[EN_COACH, EN_ROADS], [PT_COACH, PT_ROADS], [PL_COACH, PL_ROADS]].map(([c, r]) => [c.talents_auto, r.auto + ': ' + r.off]);
const FOUR = ['Bramble', 'Tamsyn', 'Marigold', 'Osric'].map((name, slot) => ({ slot, exists: true, name, level: 10 }));

const inGame = (win, id, style) => '<div class="app is-game" id="app"><main class="game"><section class="panel active" id="panel-world" data-scene="town"><div class="world-stage">'
  + '<div class="hs-shell" data-hs-shell><div class="hs-layer" data-hs-layer><section class="hs-win is-ledger is-top' + (id === 'away' ? ' is-modal' : '') + '" data-hs-win="' + id + '"' + (id === 'away' ? ' style="width:460px"' : '') + '>'
  + '<div class="hs-win-body" data-hs-body style="' + (style || '') + '">' + win + '</div></section></div></div></div></section></main></div>';
/* The boxes the shell gives each at 750x342, measured in the game: the return card 460 px wide over a 186 px body, a sheet's body the screen less 94 px,
   the hero list's card 453 px beside the crest. */
const PAGES = {
  away: () => inGame(renderAway(), 'away', 'height:186px;overflow-y:auto'),
  recruits: () => inGame('<div class="hw-command">' + recruitsHtml() + '</div>', 'characters', 'height:calc(100vh - 94px);overflow-y:auto'),
  list: () => '<div class="app is-auth" id="app"><main class="auth"><div class="auth-card" style="width:453px">' + characterListHtml({ roster: FOUR, open: new Set(), email: 'a@b.test', stated: 4, limit: 4, note: '', failed: '' }) + '</div></main></div>',
  talents: () => inGame(renderTalents({ character: {} }), 'talents', 'height:calc(100vh - 94px);overflow-y:auto').replace('<div class="hs-win-body"', '<div class="hs-win-coach"><p class="hs-pointer" role="note"><b>Talents</b><span class="hs-coach-text"></span></p></div><div class="hs-win-body"'),
  /* the two as the HUD places them, by an inline left and top */
  fell: () => inGame('', 'fell').replace('<div class="hs-layer"', '<div class="hs-hud" data-hs-hud><div class="hs-widget is-hunt-topbar" style="right:8px;top:4px;width:450px"><div class="ht-bar">The Sewer</div><p class="hs-pointer" role="note" data-tutorial="quest_home"><b class="hs-coach-title">Return to Town</b><span class="hs-coach-text">Your heroes have grown stronger and have Talent Points to spend. Press Leave Hunt twice to return to town.</span></p></div>'
    + '<div class="hs-widget is-boss-bar" style="left:4px;top:105px">' + renderBossBar({}) + '</div></div><div class="hs-layer"'),
  limit: () => inGame('<div class="hw-hunts is-paged"><div class="hw-hunt-detail"><div class="hw-hd-page"><p style="height:900px">Goblins dig copper here.</p></div>' + footHtml(stanceHtml()) + '</div></div>', 'hunts', 'height:calc(100vh - 94px)'),
  tower: () => inGame(renderTower(null).replace('class="hw-pane tt-pane" data-pane="climb"', 'class="hw-pane tt-pane is-on" data-pane="climb"'), 'tower'),
};
const pageOf = (k) => '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
  + SHEETS.map((s) => '<link rel="stylesheet" href="/' + s + '">').join('') + '</head><body class="client-page">' + PAGES[k]() + '</body></html>';

/* In the page: fill the skeleton as its patch does, then read the boxes. */
function measure({ kind, picks, tips }) {
  const $ = (q) => document.querySelector(q), $$ = (q) => Array.from(document.querySelectorAll(q));
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const over = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
  const cut = (e) => e.scrollWidth > e.clientWidth + 1;
  const bad = [];
  if (!document.fonts.check('700 16px "Alegreya Sans"')) bad.push('fixture: the game\'s own face did not load');
  if (kind === 'away') {
    $('.haway-gone').textContent = 'Away 8h 2m';
    $('.haway-lead').textContent = 'Your party is still hunting.';
    $('.haway-rows').innerHTML = ['Bramble', 'Tamsyn', 'Marigold', 'Osric'].map((n) => '<li class="haway-row"><b>' + n + '</b><span class="haway-said">Still hunting Wickstead.</span><small class="haway-nums">Reached Level 17 and earned 72,287 gp.</small></li>').join('');
    $('.haway-next').textContent = 'The Burning Tower is unlocked. A defeat there costs you no XP.';
    const find = $('.haway-find'), total = $('.haway-total');
    find.hidden = total.hidden = false; total.textContent = 'All heroes together: +87,140 gp';
    find.querySelector('.haway-find-rar').textContent = 'Very Rare'; find.querySelector('b').textContent = 'Iron Boots \u00b7 Last Light I'; find.querySelector('.haway-find-who').textContent = 'Marigold';
    $('.haway-lead-go').textContent = 'See the Tower';
    const body = $('[data-hs-body]'), root = $('.haway'), ok = $('.haway-foot [data-hs-act="away-ok"]'), sum = $('[data-hs-act="away-summary"]');
    /* the plan's own line over the press takes one line, however many go (review 2026-12-31: on two it stood over the gold) */
    const to = $('.haway-carry-to');
    for (const [say, carry, link] of [['', false, false], ['Carry on: ', true, false], ['with the Summary link: ', false, true]]) {
      to.hidden = !carry; to.textContent = carry ? 'Bartholomew, Marigold, Tamsyn and Charlotte: Meadowbrook Thicket (Past Depth 25)' : '';
      if (carry && box(to).h > 20) bad.push('PD-1 ' + say + 'who goes where takes ' + Math.round(box(to).h) + ' px');
      root.classList.toggle('is-carry', carry); sum.hidden = !link; body.scrollTop = 0;
      const v = box(body), p = box($('.haway-lead-go')), o = box(ok), row = box($('.haway-row')), acts = box($('.haway-lead-acts')), foot = box($('.haway-foot'));
      if (p.t < v.t || p.b > v.b + 1 || o.t < v.t || o.b > v.b + 1) bad.push('PD-1 ' + say + 'the gold press or OK is not whole as the card opens: ' + JSON.stringify([v, p, o]));
      if (over(p, o)) bad.push('PD-1 ' + say + 'the gold press lies over OK');
      if (link) { if (over(acts, foot)) bad.push('PD-1 ' + say + 'the press\'s row lies over the foot'); continue; }
      if (Math.abs((p.t + p.b) / 2 - (o.t + o.b) / 2) > 6) bad.push('PD-1 ' + say + 'the gold press and OK stand on two rows');
      const top = ['.haway-lead', '.haway-next', '.haway-find', '.haway-total'].map((q) => [q, box($(q))]).concat([['.haway-row', row]]);
      top.forEach(([q, b], i) => {
        if (i && b.t < top[i - 1][1].b - 1) bad.push('PD-1 ' + say + q + ' stands before ' + top[i - 1][0]);
        if (q !== '.haway-row' && b.b > acts.t + 1) bad.push('PD-1 ' + say + q + ' stands ' + Math.round(b.b - acts.t) + ' px under the press');
      });
    }
  } else if (kind === 'recruits') {
    $('.hw-recruits').hidden = false;
    $('.hw-recruits-lead').textContent = '3 recruits are ready to join Bramble at Level 10. Pick a weapon for each one.';
    $('.hw-recruits-list').innerHTML = picks.slice(0, 3).map((p) => '<li class="hw-recruit"><span class="hw-recruit-job"><b></b><select class="hh-select hw-recruit-way"><option>' + p.name + '</option></select> <small>' + p.does + '</small></span>'
      + '<input type="text" class="hh-num hw-recruit-name" placeholder="Name (optional)"></li>').join('');
    $('[data-hs-act="recruit-go"]').textContent = 'Recruit 3 heroes';
    const go = box($('[data-hs-act="recruit-go"]'));
    if (go.b > innerHeight || go.h < 40) bad.push('PD-2 CONTROL: the press is not on screen: ' + JSON.stringify(go));
    $$('.hw-recruit').forEach((li, i) => {
      const way = box(li.querySelector('select')), name = box(li.querySelector('input')), job = box(li.querySelector('small'));
      if (Math.abs(way.t - name.t) > 4) bad.push('PD-2 recruit ' + (i + 1) + '\'s weapon and name are not on one line');
      if (job.t < Math.max(way.b, name.b) - 2) bad.push('PD-2 recruit ' + (i + 1) + '\'s job is not under its row');
      if (way.w < 120 || name.w < 120) bad.push('PD-2 recruit ' + (i + 1) + '\'s fields are ' + Math.round(way.w) + ' and ' + Math.round(name.w) + ' px wide');
      if (over(box(li), go)) bad.push('PD-2 the press lies over recruit ' + (i + 1));
      if (i < 2 && box(li).b > innerHeight + 1) bad.push('PD-2 recruit ' + (i + 1) + ' runs ' + Math.round(box(li).b - innerHeight) + ' px under the screen');
    });
  } else if (kind === 'list') {
    const names = $$('.char-name b');
    if (names.length !== 4) bad.push('PD-3 CONTROL: the list holds ' + names.length + ' heroes');
    for (const b of names) if (cut(b)) bad.push('PD-3 ' + b.textContent + ' is cut on the hero list');
    for (const p of $$('.char-pick')) {
      const v = box(p), g = box(p.querySelector('.char-go')), n = box(p.querySelector('.char-name'));
      if (g.t < v.t || g.b > v.b + 1 || g.r > v.r || over(g, n)) bad.push('PD-3 PLAY leaves its row or lies over the name');
    }
  } else if (kind === 'talents') {
    const foot = $('.rw-foot'), side = $('.rw-side'), card = $('.hs-pointer');
    side.innerHTML = '<div class="rw-body"></div><div class="rw-acts"><button type="button" class="hw-primary is-on">Follow Talent Tree</button></div>';
    $('.rw').classList.remove('is-trees');
    for (const [words, press] of tips) {
      card.querySelector('.hs-coach-text').textContent = words;
      foot.innerHTML = '<button type="button" class="hh-tool">' + press + '</button><button type="button" class="hh-tool">Reset Talents</button>';
      for (const b of [foot.firstElementChild, side.querySelector('.hw-primary')]) {
        $$('[data-coach-ring]').forEach((e) => e.removeAttribute('data-coach-ring')); b.setAttribute('data-coach-ring', '');
        const r = box(b), c = box(card);
        if (r.h < 40 || c.h < 30 || c.t < 0) bad.push('PD-5 CONTROL: the button or the tip is not drawn: ' + JSON.stringify([r, c]));
        if (over(r, c)) bad.push('PD-5 the tip lies on ' + b.textContent + ', the button it rings');
        if (c.b > box($('.rw')).t + 1) bad.push('PD-5 the tip lies on the trees, ' + Math.round(c.b - box($('.rw')).t) + ' px');
      }
    }
    $('.rw').classList.add('is-trees');
    side.innerHTML = '<div class="rw-head"><h3>Choose a Talent Tree</h3></div><div class="rw-body"><h4 class="hs-sub">Bonuses of a Completed Tree</h4>' + ['Gatehouse', 'Vanguard', 'Shieldwall'].map((x) => '<button type="button" class="rw-option"><b>' + x + '</b>' + ['Staying Power', 'Damage Taken', 'Maximum Health'].map((s) => '<span class="rw-two">' + s + '<em>+10%</em></span>').join('') + '</button>').join('') + '</div><div class="rw-acts"><button type="button" class="hh-tool">Allocate Manually</button><button type="button" class="hw-primary">Follow Talent Tree</button></div>';
    const trees = $$('.rw-option').map(box), acts = box($('.rw-acts')), last = $$('.rw-option span:nth-of-type(3)').map(box);
    if (Math.max(...trees.map((r) => r.t)) - Math.min(...trees.map((r) => r.t)) > 1 || trees.some((r) => r.r > innerWidth || r.w < 150)) bad.push('PD-5 the three trees are not side by side: ' + JSON.stringify(trees));
    const list = $('.rw-body'), opts = $$('.rw-option');   // the longest words, then scrolled to its end as the ring does: Siege, Landslide and Anvil were cut in half (reviewed 2026-12-31)
    opts.forEach((e) => { const x = document.createElement('span'); x.textContent = 'Leaps into a group and breaks the ground under it, then again. '.repeat(14); e.append(x); });
    list.scrollTop = 40;
    const top = list.getBoundingClientRect().top, names = opts.map((e) => box(e.querySelector('b')));
    if (list.scrollTop < 10) bad.push('PD-5 CONTROL: the list does not scroll');
    if (names.some((r) => r.h < 10 || r.t < top - 1)) bad.push('PD-5 a tree\'s name is cut by the row above: ' + JSON.stringify([top, names]));
    list.scrollTop = 0;
    if (last.length !== 3 || last.some((r) => r.b > acts.t + 1) || acts.b > innerHeight + 1) bad.push('PD-5 a tree\'s first lines lie under the presses: ' + JSON.stringify([last, acts]));
  } else if (kind === 'fell') {
    const card = box($('.is-hunt-topbar > .hs-pointer')), bar = box($('.is-boss-bar'));
    if (card.w < 200 || bar.w < 200 || bar.h < 20) bad.push('PD-6 CONTROL: the card or the bar is not drawn: ' + JSON.stringify([card, bar]));
    if (bar.r > card.l + 1 || bar.l < 0) bad.push('PD-6 the boss\'s result lies under the step card: ' + JSON.stringify([card, bar]));
    const tip = $('.is-hunt-topbar > .hs-pointer'), was = tip.innerHTML;
    tip.classList.add('is-min'); tip.innerHTML = '<button type="button" class="hs-coach-tab">Return to Town</button>'; tip.style.cssText = 'left:auto;right:0'; const boss = $('.is-boss-bar'), held = boss.innerHTML; boss.innerHTML = '<div style="width:100%">Rat King</div>';   // folded while the boss is up: the bar's percent lay under it
    const fold = box($('.is-hunt-topbar > .hs-pointer')), up = box($('.is-boss-bar'));
    if (fold.w > 250 || fold.w < 60) bad.push('PD-6 CONTROL: the card is not folded: ' + JSON.stringify(fold));
    if (up.r > fold.l + 1 || up.l < 0 || up.w < 200) bad.push('PD-6 the boss\'s bar lies under the folded step card: ' + JSON.stringify([fold, up]));
    tip.classList.remove('is-min'); tip.innerHTML = was; tip.style.cssText = ''; boss.innerHTML = held;
  } else if (kind === 'limit') {
    const foot = $('.hw-hd-foot'), fold = $('.hw-limit-fold');
    for (const q of ['.hw-stance', '.hw-stance-die', '.hw-limit', '.hw-limit-fold', '.hw-plan-here', '[data-hs-act="party-home"]']) $(q).hidden = false;
    $('.hw-hd-foot > .hh-intent-msg').textContent = 'Applies to your next hunt.';
    foot.classList.replace('is-limit-shut', 'is-limit-open') || foot.classList.add('is-limit-open'); fold.setAttribute('aria-expanded', 'true'); fold.textContent = 'Depth Limit 50'; $('.hw-limit input').value = '50';
    $('.hw-stance-die').textContent = 'Death: about \u2212264,067 Level XP + skill XP'; $('.hw-plan-here > span').textContent = 'Set as Next Hunt'; $('.hw-hunt-enter').textContent = 'Move Party Here';
    foot.scrollTop = 0;
    const v = box(foot), low = Math.min(v.b, innerHeight), parts = ['.hw-stance-die', '.hw-hunt-enter', '.hw-tiers .hh-segs', '.hw-limit-set'].map((q) => [q, box($(q))]);
    for (const [q, r] of parts) if (r.h < 10 || r.t < v.t - 1 || r.b > low + 1) bad.push('PD-7 ' + q + ' is not whole as the Depth Limit opens: ' + JSON.stringify([low, r]));
  } else {
    const n = $('.tt-next-name'), next = $('.tt-next');
    n.textContent = 'Bronze Key'; $('.tt-next-floor').textContent = 'Floor 5';
    const r = document.createRange(); r.selectNodeContents(n);
    const words = r.getBoundingClientRect(), side = box($('.tt-side')), stage = box($('.tt-climb-stage'));
    if (!next.getClientRects().length || words.width < 40) bad.push('PD-4 CONTROL: the next key is not drawn');
    if (words.right > side.r + 1) bad.push('PD-4 "Bronze Key" runs ' + Math.round(words.right - side.r) + ' px past its column');
    if (over(stage, side)) bad.push('PD-4 the tower lies over its column');
  }
  return bad;
}

async function run(over = {}) {
  const fails = [], browser = await leaseBrowser(chromium);
  try {
    const ctx = await browser.newContext({ viewport: { width: 750, height: 342 }, hasTouch: true, isMobile: true });
    await ctx.route('http://phone.test/**', (r) => {
      const path = new URL(r.request().url()).pathname.slice(1);
      if (PAGES[path]) return r.fulfill({ contentType: 'text/html', body: pageOf(path) });
      if (SHEETS.includes(path)) return r.fulfill({ contentType: 'text/css', body: over[path] ?? readFileSync(join(ROOT, path), 'utf8') });
      /* the game's own faces and frame art, off the repository */
      const file = join(ROOT, path);
      return /^(src|assets)\/[\w./-]+$/.test(path) && !path.includes('..') && existsSync(file) ? r.fulfill({ path: file }) : r.fulfill({ status: 404, body: '' });
    });
    const page = await ctx.newPage();
    for (const kind of Object.keys(PAGES)) {
      await page.goto('http://phone.test/' + kind);
      for (const [width, height] of VIEWS) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => Promise.all(['400 16px "Alegreya Sans"', '700 16px "Alegreya Sans"', '700 16px Cinzel'].map((f) => document.fonts.load(f))).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
        const bad = await page.evaluate(measure, { kind, picks: STARTER_PICKS.map(({ name, does }) => ({ name, does })), tips: TIPS });
        fails.push(...bad.map((b) => b + ' (' + width + 'x' + height + ')'));
      }
    }
  } finally { await browser.close(); }
  return fails;
}

const S = 'src/styles/summary.css', W = 'src/styles/windows.css', A = 'src/styles/app.css', T = 'src/styles/tower.css', R = 'src/styles/roads.css';
const MUTANTS = [
  ['PD-1 who goes where wraps over the gold', 'src/styles/summary.css', 'text-overflow: ellipsis; white-space: nowrap; }   /* one line: on two', '}   /* one line: on two'],
  ['the return card stacks its press over OK again', S, 'bottom: -10px; z-index: 2; margin: 0 72px 0 -10px; padding: 6px 0 8px 10px;', 'bottom: 50px; z-index: 2; margin: 0 -10px; padding: 6px 10px 8px;'],
  ['the press lies over OK', S, 'margin: 0 72px 0 -10px;', 'margin: 0 -10px;'],
  ['the Summary link lies under the press', S, ' > .haway-lead-acts { bottom: 50px;', ' > .haway-lead-acts { bottom: -10px;'],
  ['the next step goes back under the heroes', S, '  .haway > .haway-next { order: -3; margin-bottom: 6px; }\n', ''],
  ['the party\'s gold goes back under the heroes', S, '  .haway > .haway-total { order: -1; margin-bottom: 6px; }\n', ''],
  ['a recruit takes two lines and its job a third', W, '  .hw-recruit { flex-wrap: wrap; row-gap: 0; }\n  .hw-recruit-job { display: contents; }\n', '  .hw-recruit { flex-direction: column; }\n'],
  ['four heroes\' names are cut by PLAY', A, 'display: grid; grid-template-columns: auto minmax(0, 1fr); align-content: center; gap: 0 10px;', ''],
  ['the Talents tip lies on the trees', R, '> .hs-pointer:not(.is-min) { position: relative; top: auto;', '> .hs-pointer:not(.is-min) { position: absolute; top: auto;'],
  ['a tree\'s name scrolls off', R, '> b:first-child { position: sticky; top: 0;', '> b:first-child { position: static;'],
  ['the three trees stand one under the other', R, '.rw.is-trees .rw-body { grid-template-columns: repeat(3, minmax(0, 1fr)); }', ''],
  ['the boss\'s bar is as wide as it was in the middle', 'src/styles/shell.css', '.is-boss-bar { width: 232px;', '.is-boss-bar { width: 700px;'],
  ['what a death costs lies under the open Depth Limit', W, '  .hw-hd-foot .hw-stance > .hw-stance-die { order: -1; }\n', '  .hw-hd-foot .hw-stance > .hw-stance-die { order: 9; }\n'],
  ['the Tower\'s key is cut', T, 'grid-template-columns: minmax(0, 264px) minmax(92px, 1fr);', 'grid-template-columns: 264px minmax(0, 1fr);'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await run();
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'phone-first-day: ' + fails.length + ' RED' : 'phone-first-day: the return card, the recruits, the hero list and the Tower key read whole on a phone');
    return fails.length ? 1 : 0;
  }
  const mine = scopedMutants(GUARD, MUTANTS);
  if (!mine.length) return 0;
  const clean = await cleanControl(() => run());
  console.log(clean.line);
  if (clean.code) return clean.code;
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of mine) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => run({ [file]: text.replace(from, () => to) })), counts));
  }
  console.log(exitOf(counts) ? 'phone-first-day --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'phone-first-day --mutate: ' + mine.length + '/' + mine.length + ' mutants caught, each by a named rule');
  return exitOf(counts);
}

process.exit(await main());
