#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/danger-client.mjs — THE DANGER SCALE'S CLIENT HALF (lane/r1-danger-client; 1056-danger-scale.sql, 12-targets.md 2.6 and 3.1).
//
//   DC-1 dangerOf reads the server's `danger` section bounded: an unknown Risk reads null, a bad step drops, no section reads null
//   DC-2 depthOf shows "Depth N of 20" on the ground's band (floor 1, top 20, held 1..20), null off the scale: never the raw step
//   DC-3 setDepthLimit sends ONE hr_hunt_depth_limit_set with the slot and the Depth only, and the hero takes the envelope the answer carries
//   DC-4 setDepthLimit refuses a Depth outside the catalogue without asking the server; a refusal re-reads the hero and carries the code
//   DC-5 the top bar's depth mark names the depth the hunt stands at and its Depth Limit, '' off the scale or with no hunt on it
//   DC-6 the player text is plain (no semicolons, no em dashes) and bad_risk has its own refusal line
//   DC-7 the Depth Limit answers: every press the pane draws is routed to it by the Hunts window, a press sends its one intent, and the
//        pick names itself Depth Limit on screen, with no Risk to pick on any hunting ground
//   DC-8 the top bar's depth sits in its own quiet mark (.ht-mark, the body face), never inside the ground's Cinzel name
//   DC-12 a saved Depth Limit says "from next hunt" only while the hero is hunting (audit 2026-11-30 P4-c)
//   DC-14 the Depth Limit stands in the Hunts page's foot with Enter, never below the scrolled page's fold (newcomer audit 2026-12-05)
//   DC-17 Best Depth and Last Death over the party's own heroes   DC-18 the Depth Limit's one intent and its two presses
//   DC-15 a leader home while its own heroes hunt on: the saved Depth Limit says it is for the next hunt
//   DC-16 the leader's one press: another ground is Move party here, another Depth Limit on the hunted ground is Restart at Depth Limit 35, off while
//        another account's seat hunts; the press sends one Leave per own hero out and reads them home (newcomer audit 2026-12-11 #3)
//   DC-18 a full party's next start is the server's: the page reads where everyone last hunted together and the Depth they start at, and a
//        hero alone, a hunt under way and a section with no party keep the hero's own last Depth (1995-full-party-start.sql)
//   DC-19 no line names Careful, Steady or Bold in any language, and no screen has one to pick (Tyler 2026-12-30)
//   DC-9 the server's Depth Limit is the plate pressed, none for a limit between them or before the section comes; each plate says what it means for the heroes
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-2, step "Danger client - Risk pick and depth on the band"):
//  SAY WHY (Tyler 10-25: "if I try to do something and can't, tell me
//  why"; the item menu's Cook all was greyed with no words): every intent
//  site in the shell shows its refusal, every control off for a rule says
//  why on screen (not a title), the words carry the server's numbers, and
//  play.html shows Cook all, a short Shop buy and a locked hunt saying why.
//  THE DANGER SCALE'S CLIENT HALF (1056-danger-scale.sql): the Risk pick is one intent, the depth reads
//  "Depth N of 20" on the ground's band and never the raw step.
// ════════════════════════════════════════════════════════════════════════
import { choseLimit, dangerOf, parseDanger, depthOf, depthsOn, limitOn, recordsOf, riskOn, onScale } from '../src/session/danger-sections.js';
import { limitFirst, setDepthLimit } from '../src/session/danger-intents.js';
import { depthMark } from '../src/shell/widgets/hunt-topbar.js';
import { DANGER, DANGER_GROUNDS, DEPTHS, DEEP, DEPTH_LIMIT, SAFE_DEPTH } from '../src/data/danger.js';
import { HUNTS_TEXT } from '../src/data/text/hunts.js';
import { HUD_TEXT } from '../src/data/text/hud.js';
import { t } from '../src/render/player-text.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { levelShareXp, deepestStep } from '../src/core/hunt/danger.js';
import { stepAt } from '../src/shell/depth-math.js';
import { limitStep, limitTyped, LIMIT_PLATES } from '../src/shell/windows/depth-limit.js';
import { readFileSync } from 'node:fs';

let fails = 0;
const check = (id, ok, msg) => { if (!ok) { fails++; console.log('✗ ' + id + ' ' + msg); } else console.log('✓ ' + id + ' ' + msg); };
const csOf = (danger) => ({ slot: 0, status: 'ready', read: (k) => (k === 'danger' ? danger : undefined) });
const M = 'muster_barrows';
const band = DANGER_GROUNDS[M];

// DC-1
const d = parseDanger({ risk: 'steady', held: { [M]: 600, bad: -3, 'Bad Id': 5 }, playing: { hunt: M, from: 'bold', risk: 'steady', start: 560, step: 610, cool: 3 } });
check('DC-1', d.risk === 'steady' && d.held[M] === 600 && Object.keys(d.held).length === 1 && d.playing.risk === 'steady' && d.playing.from === 'bold' && d.playing.step === 610,
  'the section reads bounded: ' + JSON.stringify(d));
check('DC-1', parseDanger({ risk: 'reckless', held: {}, playing: null }).risk === null && dangerOf(csOf(undefined)) === null && dangerOf(csOf({ risk: null, held: {}, playing: null })).playing === null,
  'an unknown Risk reads null, a missing section reads null');

// DC-2
check('DC-2', onScale(M) && !onScale('the_burning_tower') && depthOf('the_burning_tower', 600) === null, 'only the scale grounds read a depth');
check('DC-2', depthOf(M, band.floorStep).depth === 1 && depthOf(M, band.topStep).depth === DEPTHS && depthOf(M, band.topStep).of === 20
  && depthOf(M, 0).depth === 1 && depthOf(M, DANGER.deepMax).depth === DEPTH_LIMIT.max && depthOf(M, band.refStep).depth > 1 && depthOf(M, band.refStep).depth < DEPTHS,
  'floor is Depth 1, top Depth 20, middle between, held to the band: ' + JSON.stringify(depthOf(M, band.refStep)));
check('DC-2', depthOf(M, 590).depth !== 590 && depthOf(M, -1) === null && depthOf(M, 1.5) === null, 'never the raw step, a bad step reads null');

// DC-3
const sent = []; let loaded = null;
const cs = { slot: 2, status: 'ready', read: () => undefined, load: async (env) => { loaded = env; return true; }, resync: async () => { loaded = 'resync'; } };
const env = { danger: { risk: 'steady', held: {}, playing: null } };
const account = { server: { rpc: async (name, args) => { sent.push([name, args]); return { ok: true, body: { ok: true, risk: 'steady', envelope: env } }; } }, characters: () => [cs] };
const r = await setDepthLimit(account, cs, 22);
check('DC-3', r.ok && sent.length === 1 && sent[0][0] === 'hr_hunt_depth_limit_set' && sent[0][1].p_slot === 2 && sent[0][1].p_limit === 22
  && Object.keys(sent[0][1]).sort().join() === 'p_idem,p_limit,p_slot' && loaded === env, 'one intent, slot and Depth only, the envelope taken: ' + JSON.stringify(sent));

// DC-4
sent.length = 0;
for (const v of [DEPTH_LIMIT.min - 1, DEPTH_LIMIT.max + 1, 22.5, '22', null]) { const x = await setDepthLimit(account, cs, v); check('DC-4', !x.ok && x.error === 'bad_intent' && !sent.length, 'a Depth Limit of ' + v + ' never reaches the server'); }
const refusing = { server: { rpc: async () => ({ ok: true, body: { ok: false, error: 'not_leader' } }) }, characters: () => [cs] };
loaded = null;
const no = await setDepthLimit(refusing, cs, 30);
check('DC-4', !no.ok && no.error === 'not_leader' && loaded === 'resync', 'a refusal re-reads the hero and carries the code');

// DC-5
const mark = depthMark(csOf({ risk: 'bold', limit: 35, held: {}, playing: { hunt: M, from: 'bold', risk: 'bold', limit: 35, start: 460, step: band.topStep, cool: 0 } }), M);
check('DC-5', /^Depth 20 of 35$/.test(mark), 'the top bar reads the depth and the limit: "' + mark + '"');
check('DC-5', depthMark(csOf({ risk: 'steady', held: {}, playing: null }), M) === '' && depthMark(csOf(undefined), M) === '', 'nothing without a scale hunt');

// DC-6
const words = Object.entries(HUNTS_TEXT).filter(([k]) => /^(stance_|depth_|head_stance|limit_|past_depth)/.test(k)).concat([['hud.depth_now', HUD_TEXT.depth_now]]);
check('DC-6', words.length >= 10 && words.every(([, v]) => typeof v === 'string' && !/[;—]/.test(v)), 'the Depth text is plain');
/* NO RISK ANYWHERE (Tyler 2026-12-30, of boss fights: "get rid of that too"): no line a player can read names a Risk, in any language, and no screen draws one to pick.
   "Steady" by itself is an earring's perk and a status; Roads talents are named Steady Aim and so on. */
{
  const { readdirSync } = await import('node:fs'), { TEXT } = await import('../src/data/text/text-table.js'), out = [], under = (d) => readdirSync(new URL(d, import.meta.url), { recursive: true }).map(String).filter((f) => f.endsWith('.js'));
  const said = { en: /\b(Careful|Bold)\b|\b(on|On) Steady\b/, 'pt-BR': /Cautelos|\bOusad|Risco d[oa] (chefe|sala)/, 'pl-PL': /Ostrożne\b|Śmiałe\b|Ryzyko (w sali|z bossem)/ };
  const walk = (v, lang, at) => { if (typeof v === 'string') { if (said.en.test(at.split('/').pop()) || said[lang].test(v)) out.push(lang + ' ' + at + ': ' + v.slice(0, 80)); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, lang, at + '/' + k); };
  walk(TEXT, 'en', 'text');
  for (const f of ['boss-calls', 'boss-call-words', 'boss-halls', 'boss-hall-words', 'whats-new', 'how-to-play', 'refusal-words', 'hunt-tutorial', 'tutorial-pages', 'town-criers', 'quests']) walk({ ...await import('../src/data/' + f + '.js') }, 'en', f);
  for (const lang of ['pt-BR', 'pl-PL']) walk((await import('../src/data/text/' + lang + '/pack.js')).PACK, lang, 'pack');
  check('DC-19', out.length === 0, 'a line names a Risk: ' + out.slice(0, 6).join(' | '));
  const picks = ['app', 'hunt-view', 'render', 'session', 'shell', 'social'].flatMap((d) => under('../src/' + d).filter((f) => /data-risk=|room-risk|hr_hunt_room_risk_set|roomRisk/.test(readFileSync(new URL('../src/' + d + '/' + f, import.meta.url), 'utf8'))).map((f) => d + '/' + f));
  check('DC-19', picks.length === 0, 'a screen still draws or sends a Risk: ' + picks.join(', '));
}

// DC-7 (R7 art pass 2026-11-22, played on the local world: Careful, Steady and Bold were drawn on Muster's page and pressing one did
// nothing, the Hunts window routed only Go as and the plan's press to the pane)
const pane = await import('../src/shell/windows/company-pane.js');
const drawn = [...(pane.stanceHtml() + pane.planHtml()).matchAll(/data-hs-act="([a-z-]+)"/g)].map((m) => m[1]);
check('DC-7', drawn.includes('limit') && !drawn.includes('stance') && drawn.every((a) => pane.PLAN_ACTS.includes(a)), 'every press the pane draws is one it answers: ' + JSON.stringify(drawn));
const huntsSrc = readFileSync(new URL('../src/shell/windows/hunts.js', import.meta.url), 'utf8');
check('DC-7', /if \(PLAN_ACTS\.includes\(action\)\) return actPlan\(/.test(huntsSrc), 'the Hunts window hands every one of them to the pane');
sent.length = 0;
const sc7 = { pick: M };
const csd = { slot: 2, status: 'ready', read: (k) => (k === 'danger' ? { risk: 'steady', limit: 25, held: {}, playing: null } : undefined), load: async () => true, resync: async () => {} };
const took = pane.actPlan({ character: csd, account }, sc7, () => {}, 'limit', { getAttribute: (k) => (k === 'data-to' ? '35' : null) });
for (let i = 0; i < 200 && !sent.length; i++) await new Promise((res) => setTimeout(res, 5));
check('DC-7', took === true && sent.length === 1 && sent[0][0] === 'hr_hunt_depth_limit_set' && sent[0][1].p_limit === 35, 'a Depth Limit press sends its one intent: ' + JSON.stringify(sent));
/* ...as a section head like Packs and Go as (QA pass 9: an inline word under Packs read as part of Packs) */
check('DC-7', /^<div class="hw-stance" hidden><h4 class="hw-hd-h">Depth Limit<\/h4>/.test(pane.stanceHtml()) && !/data-risk|Steady|Bold/.test(pane.stanceHtml()), 'the pick says Depth Limit on screen in its own section head, not only to a screen reader');
/* DC-14 THE RISK BESIDE ENTER (newcomer audit 2026-12-05, played at 1440x900: the pick stood under Packs, ~1,100 px below the fold of a 340 px page,
   so a first hunt went in on Steady without the player ever seeing a Risk): the Hunts window draws it in the page's foot, the row Enter stands in
   (it never scrolls), not in the scrolled page */
{
  const { renderHunts } = await import('../src/shell/windows/hunts.js');
  const html = renderHunts(null), page = html.indexOf('<div class="hw-hd-page">'), foot = html.indexOf('<div class="hw-hd-foot">');
  const pick = html.indexOf('<div class="hw-stance"'), enter = html.indexOf('data-hs-act="enter"');
  check('DC-14', page >= 0 && foot > page && pick > foot && enter > pick && html.split('<div class="hw-stance"').length === 2,
    'the Depth Limit stands in the foot with Enter, once (page ' + page + ', foot ' + foot + ', pick ' + pick + ', Enter ' + enter + ')');
  const css = readFileSync(new URL('../src/styles/windows.css', import.meta.url), 'utf8');
  check('DC-14', /\n\.hw-stance\[hidden\] \{ display: none; \}/.test(css), 'the foot\'s Depth Limit row hides off the scale (its flex display would show it)');
}

// DC-8 (R7 art pass: "THE MUSTER BARROWS (STEADY, DEPTH 1 OF 20)" in the name's Cinzel capitals)
const barSrc = readFileSync(new URL('../src/shell/widgets/hunt-topbar.js', import.meta.url), 'utf8');
const huntCss = readFileSync(new URL('../src/styles/hunt.css', import.meta.url), 'utf8');
const nameLine = barSrc.split('\n').find((l) => l.includes("text(el.querySelector('.ht-name')")) || '';
check('DC-8', /<span class="ht-name"><\/span><span class="ht-mark" title="[^"]*tipOf\('depth'\)[^"]*"><\/span>/.test(barSrc) && /text\(el\.querySelector\('\.ht-mark'\), [^\n]*marks\.join/.test(barSrc)
  && !/marks|hard/.test(nameLine), 'the depth is written to .ht-mark, the name line holds the name only: ' + nameLine.trim().slice(0, 120));
check('DC-8', /\.ht-mark \{[^}]*font-family: var\(--f-ui\)/.test(huntCss), 'the mark is in the body face');

// DC-9: the plates stand at once, each with what it means for the heroes (2026-12-18: a first-hour player had to press Bold to learn Bold can kill)
const el = (a = {}) => ({ a: Object.assign({}, a), textContent: '', hidden: false, disabled: false,
  getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = String(v); }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; } });
const pickOf = (danger, extra = {}) => {
  const btns = LIMIT_PLATES.map((n) => el({ 'data-to': String(n) })), note = el(), depth = el();
  const box = Object.assign(el(), { querySelectorAll: () => btns, querySelector: (q) => (q === '.hw-stance-note' ? note : q === '.hw-stance-depth' ? depth : null) });
  pane.patchStance({ querySelector: (q) => (q === '.hw-limit' || q === '.hw-limit-fold' ? null : box) }, { character: csOf(danger) }, { hunt: M, pending: false, follower: false, ...extra });
  return { pressed: btns.filter((b) => b.a['aria-pressed'] === 'true').map((b) => b.a['data-to']), off: btns.every((b) => b.disabled), note: note.textContent, depth: depth.textContent };
};
const planned = (limit) => pickOf({ risk: limit > SAFE_DEPTH ? 'bold' : 'steady', limit, held: { [M]: 590 }, playing: null });
check('DC-9', LIMIT_PLATES[0] === SAFE_DEPTH && [25, 35, 50, 30].map((n) => planned(n).pressed.join() || 'none').join() === '25,35,50,none', 'the server\'s limit is the plate pressed: ' + JSON.stringify([25, 35, 50, 30].map((n) => planned(n).pressed)));
check('DC-9', pickOf(undefined).pressed.length === 0 && pickOf(undefined).off, 'no section, nothing pressed and no press on');
const SAYS = [...pane.stanceHtml().matchAll(/data-to="(\d+)"[^>]*><b>([^<]+)<\/b><small><\/small><small class="([^"]*)">([^<]+)</g)].map((m) => [m[1], m[2], /is-warn/.test(m[3]), m[4]].join('|'));
check('DC-9', SAYS.join() === ['25|Depth 25|false|No Deaths', '35|Depth 35|true|' + t('depth.death_possible'), '50|Depth 50|true|' + t('depth.higher_risk')].join(), 'each plate says what it means: ' + JSON.stringify(SAYS));

// DC-10 (visual pass 2: 'Held depth: Depth 1 of 20' said depth twice; Tyler's label rule): the depth this hero last held, one short label
const held = pickOf({ risk: null, held: { [M]: 590 }, playing: null }).depth;
check('DC-10', /^Last held Depth \d+ of 20$/.test(held) && !/depth\W+depth/i.test(held), 'the held line reads ' + JSON.stringify(held));

// DC-10 (owner 2026-12-23: past Depth 20): a Depth past the top is DEEP.stepsPerDepth steps, the engine's deepest step under a limit is the Depth
// the page says it may reach (a hunt opened on another stance before the one Depth rule stops at SAFE_DEPTH), and an open hunt reads "of" the limit it froze
const topStep = DANGER_GROUNDS[M].topStep;
for (const [risk, limit] of [['bold', 100], ['bold', 25], ['bold', 22], ['bold', 20], ['steady', 25], ['careful', 22], ['steady', 40]]) {
  const deep = deepestStep(HUNT_GROUNDS[M], risk, limit), said = depthsOn(risk, limit);
  check('DC-10', depthOf(M, deep).depth === said && said === (risk === 'bold' ? limit : Math.min(limit, SAFE_DEPTH)) && stepAt(M, said) === deep, risk + ' limited to ' + limit + ' reaches step ' + deep + ', said Depth ' + said + ', read at ' + stepAt(M, said));
}
check('DC-10', depthOf(M, topStep).of === 20 && depthOf(M, topStep + DEEP.stepsPerDepth).depth === 21 && depthOf(M, topStep + DEEP.stepsPerDepth).of === DEPTH_LIMIT.max, 'the first Depth past the top');
const out = { hunt: M, from: 'bold', risk: 'bold', start: topStep, step: topStep, cool: 0, limit: 23 };
const said = pickOf({ risk: 'bold', limit: 25, held: {}, playing: out });
check('DC-10', /Depth 20 of 23$/.test(said.depth) && /Depth Limit 23 this hunt/.test(said.note) && /Depth 20 of 23$/.test(pickOf({ risk: 'bold', held: {}, playing: { ...out, risk: 'steady' } }).depth), 'an open hunt reads ' + JSON.stringify(said));
const odd = parseDanger({ risk: 'bold', limit: DEPTH_LIMIT.max + 1, held: {}, deepest: { [M]: 700, bad: -1 }, deaths: { [M]: [710, 5], x: 'y' } });
check('DC-10', odd.limit === 25 && Object.keys(odd.deepest).join() === M && odd.deaths[M].step === 710 && Object.keys(odd.deaths).length === 1, 'a bad row is dropped, a bad limit is the start: ' + JSON.stringify(odd));

// DC-17: THE PARTY'S RECORD: Best Depth the lowest of its heroes' deepest, Last Death the latest of theirs
const hero = (deepest, deaths) => ({ read: (k) => (k === 'danger' ? { risk: 'bold', held: {}, deepest: deepest ? { [M]: deepest } : {}, deaths: deaths ? { [M]: deaths } : {}, playing: null } : undefined) });
const rec = recordsOf([hero(topStep + 24, [topStep, 100]), hero(topStep, [topStep + 40, 90])], M);
check('DC-17', rec.best === 20 && rec.death.depth === 20 && rec.death.at === 100, 'the party reads ' + JSON.stringify(rec));
check('DC-17', recordsOf([hero(topStep), hero(null)], M).best === null && recordsOf([hero(topStep)], M).death === null, 'a hero with no record leaves the party without one');

// DC-18: the Depth Limit's intent and its two presses
sent.length = 0;
const lim = await setDepthLimit(account, cs, 22);
check('DC-18', lim.ok && sent.length === 1 && sent[0][0] === 'hr_hunt_depth_limit_set' && Object.keys(sent[0][1]).sort().join() === 'p_idem,p_limit,p_slot' && sent[0][1].p_limit === 22, 'one intent, slot and Depth only: ' + JSON.stringify(sent));
sent.length = 0;
for (const v of []) { const x = await setDepthLimit(account, cs, v); check('DC-18', !x.ok && x.error === 'bad_intent' && !sent.length, 'a Depth Limit of ' + v + ' was sent'); }
check('DC-18', DEPTH_LIMIT.start === 25 && DEPTH_LIMIT.max === 500 && limitStep({}, 25, 1) === 26 && limitStep({}, 35, 1) === 40 && limitStep({}, 40, -1) === 35 && limitStep({}, 100, 1) === 125 && limitStep({}, 125, -1) === 100 && limitStep({}, 100, -1) === 95 && limitStep({}, 137, 1) === 150 && limitStep({}, 500, 1) === null && limitStep({}, 20, -1) === null && limitStep({}, 25, -1) === 24 && limitStep({ saving: { limit: 23 } }, 25, -1) === 22, 'the presses stop at the ends and count from the one being saved');
check('DC-18', [['180', 180], [' 42 ', 42], ['500', 500], ['501', 500], ['9999', 500], ['3', 20], ['', null], ['4x', null], ['-30', null], ['2.5', null]].every(([v, want]) => limitTyped(v) === want), 'a typed number is the nearest Depth Limit there is, and no number is none');

// DC-19 (reviewed 2026-12-30): a deep limit was set for one ground. A ground with no record starts at SAFE_DEPTH, on the page and at the server, until the player sets one there
{
  const hero = (over = {}) => ({ slot: 1, status: 'ready', load: async () => true, resync: async () => {}, read: (k) => (k === 'danger' ? { risk: 'bold', limit: 50, held: {}, deepest: {}, deaths: {}, playing: null, ...over } : undefined) });
  const reads = (o) => limitOn(o, M) + ' ' + riskOn(o, M), fresh = hero();
  const known = [['held', 590], ['deepest', 590], ['deaths', [590, 5]]].map(([k, v]) => reads(hero({ [k]: { [M]: v } }))), there = reads(hero({ playing: { hunt: M, from: 'bold', risk: 'bold', limit: 50, start: 1, step: 1 } }));
  check('DC-19', reads(fresh) === SAFE_DEPTH + ' steady' && known.concat(there).every((x) => x === '50 bold') && reads(hero({ limit: 22, risk: 'steady' })) === '22 steady', 'a new ground reads ' + reads(fresh) + ', a known one ' + known.concat(there));
  sent.length = 0;
  await limitFirst(account, fresh, M); const one = sent.map((x) => x[0] + ' ' + x[1].p_limit).join(); await limitFirst(account, hero({ held: { [M]: 590 } }), M);
  check('DC-19', one === 'hr_hunt_depth_limit_set ' + SAFE_DEPTH && sent.length === 1, 'the server is told before the start, and only then: ' + JSON.stringify(sent));
  choseLimit(fresh, M);
  check('DC-19', reads(fresh) === '50 bold' && (await limitFirst(account, fresh, M)) === null, 'a limit the player set on the page stands');
}

// DC-11 (Tyler's label rule, 11-14, re-said 11-22): the pick's lines are short labels, never sentences or colon-joined clauses
const pickLines = ['stance_leader', 'stance_reading', 'depth_new'].map((k) => HUNTS_TEXT[k]);
check('DC-11', pickLines.every((s) => typeof s === 'string' && !/[.!?]\s|[.;:—–]$|:\s[a-z]/.test(s)), 'the pick\'s lines read ' + JSON.stringify(pickLines));

// DC-13 (QA pass 6): a hunt under way on another limit than the plan's: the plates and the note say both, the depth is the hunt's now
const notched = pickOf({ risk: 'bold', limit: 35, held: {}, playing: { hunt: M, from: 'bold', risk: 'bold', limit: 30, start: 590, step: 590 } });
check('DC-13', notched.pressed.join() === '35' && /^Depth Limit 30 this hunt$/.test(notched.note) && /^Now at Depth \d+ of 30$/.test(notched.depth),
  'the hunted ground reads the plan\'s limit, the hunt\'s and the depth: ' + JSON.stringify(notched));

// DC-15 / DC-16 (newcomer audit 2026-12-11 #3, played: a leader of four own heroes left the Sewer alone, picked Bold and read "Risk saved:
// Bold", the only press was Rejoin and it went back on Steady; another ground read "Party still hunting The Sewer" with Enter off, four
// tabs and four Leaves). Four own heroes (seat 0 leads) and, for the off case, a seat another account holds.
const { partyOutOf, bringPartyHome } = await import('../src/session/party-home.js');
const { moveOf } = await import('../src/shell/party-move.js');
const PID = '0e1d2c3b-4a59-4687-9a6b-5c4d3e2f1a00';
const partyOf = (heroes, foreign) => () => heroes.map((h) => ({ seat: h.seat, name: h.name, hunting: h.out })).concat(foreign ? [{ seat: 4, name: 'Odo', hunting: true }] : []);
const heroOf = (seat, out, members) => {
  const h = { seat, slot: seat, name: 'H' + seat, out, home: false, leaves: 0, loads: 0, status: 'ready' };
  h.read = (k) => (k === 'party' ? { id: PID, hunt: M, leader_seat: 0, self_seat: seat, members: members() }
    : k === 'hunt' ? { session_id: 's' + seat, hunt_id: M, ended: !h.out }
    : k === 'danger' ? { risk: 'bold', limit: 35, held: { [M]: 590 }, playing: h.out ? { hunt: M, from: 'steady', risk: 'steady', limit: 25, start: 590, step: 590 } : null }
    : k === 'now' ? '2026-12-11T10:00:00Z' : undefined);
  h.leaveAt = () => null;
  h.leaveHunt = async () => { h.leaves++; h.home = true; return { ok: true }; };
  h.load = async () => { h.loads++; if (h.home) h.out = false; return true; };
  return h;
};
const companyOf = (foreign) => {
  const heroes = [];
  const members = () => partyOf(heroes, foreign)();
  heroes.push(heroOf(0, false, members), heroOf(1, true, members), heroOf(2, true, members), heroOf(3, true, members));
  return { heroes, acct: { characters: () => heroes } };
};
{
  const { heroes, acct } = companyOf(false), lead = heroes[0], out = partyOutOf(acct, lead);
  check('DC-15', !!out && out.own.length === 3 && out.others.length === 0 && out.risk === 'steady' && out.hunt === M, 'the leader reads its party out: ' + JSON.stringify(out && { own: out.own.length, risk: out.risk }));
  const pick = pickOf(dangerOf(lead), { out });
  check('DC-15', pick.pressed.join() === '35' && /^Depth Limit 25 this hunt$/.test(pick.note), 'a leader home beside its hunting party reads the plan\'s limit and the hunt\'s: ' + JSON.stringify(pick));
  /* a member home while its party hunts here: the hunt's limit where an own hero plays it, none pressed where the server tells only a friend's stance, which the note says */
  const back = (o) => { const p = pickOf(dangerOf(lead), { follower: true, back: true, out: o }); return (p.pressed.join() || 'none') + ' ' + p.note; };
  const backs = [back(out), back({ playing: { hunt: M, risk: 'bold' } }), back(null)].join(' / ');
  check('DC-15', backs === '25 Depth Limit set by party leader: 25 / none Depth Limit set by party leader: Over 25 / none Depth Limit set by party leader', 'a member home while its party hunts here reads: ' + backs);
  const party = { isLeader: true, seats: [{}, {}, {}, {}] };
  const restart = moveOf({ party, follower: false, out, hunt: M, limit: 35 });
  const there = moveOf({ party, follower: false, out, hunt: 'meadowbrook_thicket', limit: null });
  check('DC-16', restart && restart.words === 'Restart at Depth Limit 35' && restart.off === '' && there && there.words === 'Move Party Here' && there.off === ''
    && moveOf({ party, follower: false, out, hunt: M, limit: 25 }) === null && moveOf({ party, follower: true, out, hunt: 'meadowbrook_thicket' }) === null,
    'the leader\'s press reads ' + JSON.stringify([restart, there]));
  const r = await bringPartyHome(acct, lead, { pause: async () => {}, tries: 3 });
  check('DC-16', r.ok === true && heroes.map((h) => h.leaves).join() === '0,1,1,1' && heroes.every((h) => !h.out) && partyOutOf(acct, lead) === null,
    'one press sends one Leave per own hero out and reads them home: ' + JSON.stringify([r, heroes.map((h) => h.leaves)]));
}
{
  const { heroes, acct } = companyOf(true), out = partyOutOf(acct, heroes[0]);
  const m = moveOf({ party: { isLeader: true }, follower: false, out, hunt: 'meadowbrook_thicket', limit: null });
  check('DC-16', !!m && /^Odo still hunting /.test(m.off), 'another account\'s seat out keeps the move off, named: ' + JSON.stringify(m));
}

/* DC-17: HOW DEPTH WORKS is told as the engine pays it (src/core/hunt/danger.js levelShareXp), on every scale ground at its reference Level and
   at Levels under its entry: a kill at the top Depth over one at Depth 1 is what the line says and no Depth pays less than the one above it. (What the
   entry bonus and the gear and skill rule take under the entry is tests/hunt-core/danger.mjs `level` and amount.mjs `under`; 12-targets 38.) */
{
  const stepAt = (id, depth) => { const b = DANGER_GROUNDS[id]; for (let s = b.floorStep; s <= b.topStep; s++) if (depthOf(id, s).depth === depth) return s; return b.topStep; };
  const bad = [];
  for (const id of Object.keys(DANGER_GROUNDS)) {
    const b = DANGER_GROUNDS[id], g = HUNT_GROUNDS[id], pay = Array.from({ length: DEPTHS }, (_, i) => levelShareXp(b.refLevel, stepAt(id, i + 1), g));
    const times = pay[DEPTHS - 1] / pay[0];
    if (!(times >= 1.8 && times <= 4.1) || pay.some((v, i) => i && v < pay[i - 1] * 0.9999)) bad.push(id + ' x' + times.toFixed(2));
    for (const lv of [1, 3, 5, 9, 12].map((n) => b.entryLevel - n).filter((l) => l >= 1)) {
      const low = Array.from({ length: DEPTHS }, (_, i) => levelShareXp(lv, stepAt(id, i + 1), g)), x = low[DEPTHS - 1] / low[0];
      if (!(x >= 1.8 && x <= 4.1) || low.some((v, i) => i && v < low[i - 1] * 0.9999)) bad.push(id + ' at Level ' + lv + ' x' + x.toFixed(2));
    }
  }
  check('DC-17', /about two to four times/.test(HUNTS_TEXT.depth_how_pays) && !bad.length, 'the Depth line says what a kill pays: ' + JSON.stringify(bad));
  check('DC-17', /hw-hd-depth-how/.test(readFileSync(new URL('../src/shell/windows/hunt-detail.js', import.meta.url), 'utf8')), 'the ground\'s page holds Depth Rules');
}

/* DC-18: the hero's own last hunt fell to step 560 after another left at 700. The server says the four start at 680, under 700. Four Depths, all apart. */
{
  const { nextOpen } = await import('../src/session/danger-sections.js'), { depthFacts, returnWords } = await import('../src/shell/windows/depth-bits.js');
  const D = (step) => depthOf(M, step).depth, four = { level: 30, party: { me: 0, seats: [0, 1, 2, 3].map((seat) => ({ seat, level: 30 })) }, bests: null };
  const read = (danger, v = four) => { const f = depthFacts(csOf(danger), M, v); return { last: f.last, start: f.start, whole: f.whole, says: f.last === null ? '' : returnWords(f) }; };
  const base = { risk: 'bold', held: { [M]: 560 }, playing: null }, own = (f) => f.last === D(560) && f.whole === false && f.says.startsWith('Your last hunt ended at Depth ' + D(560) + '.');
  check('DC-18', new Set([540, 560, 680, 700].map(D)).size === 4, 'CONTROL: the four steps are four Depths');
  const lost = read({ ...base, party: { [M]: { open: 680, held: 700 } } });
  check('DC-18', lost.last === D(700) && lost.start === D(680) && lost.whole && lost.says === 'Your full party last hunted together at Depth ' + D(700) + '. It will return at Depth ' + D(680) + ' and advance automatically.', 'a hero left early, the four read ' + JSON.stringify(lost));
  const lowest = read({ ...base, party: { [M]: { open: 540 } } });
  check('DC-18', own(lowest) && lowest.start === D(540), 'where the lowest hero decides, the page reads its own last Depth and the server\'s start: ' + JSON.stringify(lowest));
  const alone = read(base, { level: 30, party: null, bests: null });
  check('DC-18', own(alone) && nextOpen(parseDanger(base), M) === null, 'a hero alone reads its own: ' + JSON.stringify(alone));
  const out = read({ ...base, playing: { hunt: M, from: 'bold', risk: 'bold', start: 540, step: 560, cool: 0 }, party: { [M]: { open: 680, held: 700 } } });
  check('DC-18', out.last === D(560) && out.whole === false, 'a hunt under way reads where it stands: ' + JSON.stringify(out));
  const junk = parseDanger({ ...base, party: { [M]: { open: -1, held: 5 }, 'Bad Id': { open: 3 }, mill_pond: 7 } });
  check('DC-18', Object.keys(junk.party).length === 0, 'a party entry that is no step is dropped');
}

console.log(fails ? 'danger-client: ' + fails + ' RED' : 'danger-client: all green');
process.exit(fails ? 1 : 0);
