#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/danger-client.mjs — THE DANGER SCALE'S CLIENT HALF (lane/r1-danger-client; 1056-danger-scale.sql, 12-targets.md 2.6 and 3.1).
//
//   DC-1 dangerOf reads the server's `danger` section bounded: an unknown Risk reads null, a bad step drops, no section reads null
//   DC-2 depthOf shows "Depth N of 20" on the ground's band (floor 1, top 20, held 1..20), null off the scale: never the raw step
//   DC-3 setRisk sends ONE hr_hunt_risk_set with the slot and the word only, and the hero takes the envelope the answer carries
//   DC-4 setRisk refuses a word outside the catalogue without asking the server; a refusal re-reads the hero and carries the code
//   DC-5 the top bar's depth mark names the Risk the hunt stands at now and its depth, '' off the scale or with no hunt on it
//   DC-6 the player text is plain (no semicolons, no em dashes) and bad_risk has its own refusal line
//   DC-7 the Risk pick answers: every press the pane draws is routed to it by the Hunts window, a press sends its one intent, and the
//        pick names itself Risk on screen
//   DC-8 the top bar's depth sits in its own quiet mark (.ht-mark, the body face), never inside the ground's Cinzel name
//   DC-12 a saved Risk says "from next hunt" only while the hero is hunting (audit 2026-11-30 P4-c)
//   DC-14 the Risk pick stands in the Hunts page's foot with Enter, never below the scrolled page's fold (newcomer audit 2026-12-05)
//   DC-17 Best Depth and Last Death over the party's own heroes   DC-18 the Depth Limit's one intent and its two presses
//   DC-15 a leader home while its own heroes hunt on: the saved Risk says "(from next hunt)" and the pick reads the party's hunt now
//   DC-16 the leader's one press: another ground is Move party here, another Risk on the hunted ground is Restart on Bold, off while
//        another account's seat hunts; the press sends one Leave per own hero out and reads them home (newcomer audit 2026-12-11 #3)
//   DC-18 a full party's next start is the server's: the page reads where everyone last hunted together and the Depth they start at, and a
//        hero alone, a hunt under way and a section with no party keep the hero's own last Depth (1995-full-party-start.sql)
//   DC-9 a plan with no Risk shows the server's default (Steady) pressed with its line, never "Pick a Risk"; the server's own stance wins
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
import { dangerOf, parseDanger, depthOf, depthsOn, recordsOf, onScale, STANCE_IDS } from '../src/session/danger-sections.js';
import { setRisk, setDepthLimit, riskOk } from '../src/session/danger-intents.js';
import { depthMark } from '../src/shell/widgets/hunt-topbar.js';
import { DANGER_GROUNDS, DEPTHS, DEEP, DEPTH_LIMIT, DEFAULT_RISK } from '../src/data/danger.js';
import { REFUSAL_WORDS } from '../src/data/refusal-words.js';
import { HUNTS_TEXT } from '../src/data/text/hunts.js';
import { HUD_TEXT } from '../src/data/text/hud.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { levelShareXp, deepestStep } from '../src/core/hunt/danger.js';
import { stepAt } from '../src/shell/depth-math.js';
import { limitStep } from '../src/shell/windows/depth-limit.js';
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
  && depthOf(M, 0).depth === 1 && depthOf(M, 4000).depth === DEPTH_LIMIT.max && depthOf(M, band.refStep).depth > 1 && depthOf(M, band.refStep).depth < DEPTHS,
  'floor is Depth 1, top Depth 20, middle between, held to the band: ' + JSON.stringify(depthOf(M, band.refStep)));
check('DC-2', depthOf(M, 590).depth !== 590 && depthOf(M, -1) === null && depthOf(M, 1.5) === null, 'never the raw step, a bad step reads null');

// DC-3
const sent = []; let loaded = null;
const cs = { slot: 2, status: 'ready', read: () => undefined, load: async (env) => { loaded = env; return true; }, resync: async () => { loaded = 'resync'; } };
const env = { danger: { risk: 'steady', held: {}, playing: null } };
const account = { server: { rpc: async (name, args) => { sent.push([name, args]); return { ok: true, body: { ok: true, risk: 'steady', envelope: env } }; } }, characters: () => [cs] };
const r = await setRisk(account, cs, 'steady');
check('DC-3', r.ok && sent.length === 1 && sent[0][0] === 'hr_hunt_risk_set' && sent[0][1].p_slot === 2 && sent[0][1].p_risk === 'steady'
  && Object.keys(sent[0][1]).sort().join() === 'p_idem,p_risk,p_slot' && loaded === env, 'one intent, slot and word only, the envelope taken: ' + JSON.stringify(sent));

// DC-4
sent.length = 0;
const bad = await setRisk(account, cs, 'reckless');
check('DC-4', !bad.ok && bad.error === 'bad_intent' && sent.length === 0 && riskOk('none') && STANCE_IDS.every(riskOk), 'a word off the catalogue never reaches the server');
const refusing = { server: { rpc: async () => ({ ok: true, body: { ok: false, error: 'not_leader' } }) }, characters: () => [cs] };
loaded = null;
const no = await setRisk(refusing, cs, 'bold');
check('DC-4', !no.ok && no.error === 'not_leader' && loaded === 'resync', 'a refusal re-reads the hero and carries the code');

// DC-5
const mark = depthMark(csOf({ risk: 'bold', held: {}, playing: { hunt: M, from: 'bold', risk: 'steady', start: 460, step: band.topStep, cool: 0 } }), M);
const steadyMark = depthMark(csOf({ risk: 'steady', held: {}, playing: { hunt: M, from: 'steady', risk: 'steady', start: 460, step: band.topStep, cool: 0 } }), M);
check('DC-5', mark === 'Risk: Steady after a death · Depth 20 of 20' && steadyMark === 'Risk: Steady · Depth 20 of 20' && !/710/.test(mark), 'the top bar reads the Risk now, why it is not the one picked, and the depth: "' + mark + '" and "' + steadyMark + '"');
check('DC-5', depthMark(csOf({ risk: 'steady', held: {}, playing: null }), M) === '' && depthMark(csOf(undefined), M) === '', 'nothing without a scale hunt');

// DC-6
const words = Object.entries(HUNTS_TEXT).filter(([k]) => /^(stance_|depth_|head_stance)/.test(k)).concat([['hud.depth_now', HUD_TEXT.depth_now]]);
check('DC-6', words.length >= 10 && words.every(([, v]) => typeof v === 'string' && !/[;—]/.test(v)), 'the Risk text is plain');
check('DC-6', typeof REFUSAL_WORDS.bad_risk === 'string' && STANCE_IDS.every((id) => typeof HUNTS_TEXT['stance_' + id] === 'string'), 'bad_risk and each Risk have words');

// DC-7 (R7 art pass 2026-11-22, played on the local world: Careful, Steady and Bold were drawn on Muster's page and pressing one did
// nothing, the Hunts window routed only Go as and the plan's press to the pane)
const pane = await import('../src/shell/windows/company-pane.js');
const drawn = [...(pane.stanceHtml() + pane.planHtml()).matchAll(/data-hs-act="([a-z-]+)"/g)].map((m) => m[1]);
check('DC-7', drawn.includes('stance') && drawn.every((a) => pane.PLAN_ACTS.includes(a)), 'every press the pane draws is one it answers: ' + JSON.stringify(drawn));
const huntsSrc = readFileSync(new URL('../src/shell/windows/hunts.js', import.meta.url), 'utf8');
check('DC-7', /if \(PLAN_ACTS\.includes\(action\)\) return actPlan\(/.test(huntsSrc), 'the Hunts window hands every one of them to the pane');
sent.length = 0;
const sc7 = {};
const csd = { slot: 2, status: 'ready', read: (k) => (k === 'danger' ? { risk: null, held: {}, playing: null } : undefined), load: async () => true, resync: async () => {} };
const took = pane.actPlan({ character: csd, account }, sc7, () => {}, 'stance', { getAttribute: (k) => (k === 'data-risk' ? 'steady' : null) });
for (let i = 0; i < 20 && !sent.length; i++) await new Promise((res) => setTimeout(res, 5));
check('DC-7', took === true && sent.length === 1 && sent[0][0] === 'hr_hunt_risk_set' && sent[0][1].p_risk === 'steady', 'a Risk press sends its one intent: ' + JSON.stringify(sent));
/* ...as a section head like Packs and Go as (QA pass 9: an inline "Risk" under Packs read as part of Packs) */
check('DC-7', /^<div class="hw-stance" hidden><h4 class="hw-hd-h">Risk<\/h4>/.test(pane.stanceHtml()), 'the pick says Risk on screen in its own section head, not only to a screen reader');
/* DC-14 THE RISK BESIDE ENTER (newcomer audit 2026-12-05, played at 1440x900: the pick stood under Packs, ~1,100 px below the fold of a 340 px page,
   so a first hunt went in on Steady without the player ever seeing a Risk): the Hunts window draws it in the page's foot, the row Enter stands in
   (it never scrolls), not in the scrolled page */
{
  const { renderHunts } = await import('../src/shell/windows/hunts.js');
  const html = renderHunts(null), page = html.indexOf('<div class="hw-hd-page">'), foot = html.indexOf('<div class="hw-hd-foot">');
  const pick = html.indexOf('<div class="hw-stance"'), enter = html.indexOf('data-hs-act="enter"');
  check('DC-14', page >= 0 && foot > page && pick > foot && enter > pick && html.split('<div class="hw-stance"').length === 2,
    'the Risk pick stands in the foot with Enter, once (page ' + page + ', foot ' + foot + ', pick ' + pick + ', Enter ' + enter + ')');
  const css = readFileSync(new URL('../src/styles/windows.css', import.meta.url), 'utf8');
  check('DC-14', /\n\.hw-stance\[hidden\] \{ display: none; \}/.test(css), 'the foot\'s Risk row hides off the scale (its flex display would show it)');
}

// DC-8 (R7 art pass: "THE MUSTER BARROWS (STEADY, DEPTH 1 OF 20)" in the name's Cinzel capitals)
const barSrc = readFileSync(new URL('../src/shell/widgets/hunt-topbar.js', import.meta.url), 'utf8');
const huntCss = readFileSync(new URL('../src/styles/hunt.css', import.meta.url), 'utf8');
const nameLine = barSrc.split('\n').find((l) => l.includes("text(el.querySelector('.ht-name')")) || '';
check('DC-8', /<span class="ht-name"><\/span><span class="ht-mark" title="[^"]*tipOf\('depth'\)[^"]*"><\/span>/.test(barSrc) && /text\(el\.querySelector\('\.ht-mark'\), [^\n]*marks\.join/.test(barSrc)
  && !/marks|hard/.test(nameLine), 'the depth is written to .ht-mark, the name line holds the name only: ' + nameLine.trim().slice(0, 120));
check('DC-8', /\.ht-mark \{[^}]*font-family: var\(--f-ui\)/.test(huntCss), 'the mark is in the body face');

// DC-9 (lane R5): a plan with no Risk plays the server's default on a scale ground (1057-danger-falls.sql hr_danger_freeze, DEFAULT_RISK),
// so the pick shows Steady pressed with Steady's line, never "Pick a Risk"; the server's own stance still wins
const el = (a = {}) => ({ a: Object.assign({}, a), textContent: '', hidden: false, disabled: false,
  getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = String(v); }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; } });
/* one Risk's press: its two words under its name (the two `small`), and what a reader hears */
const pressEl = (id) => { const small = [el(), el()]; return Object.assign(el({ 'data-risk': id }), { small, querySelectorAll: () => small }); };
const pickOf = (danger, extra = {}) => {
  const btns = STANCE_IDS.map(pressEl), note = el(), depth = el();
  const box = Object.assign(el(), { querySelectorAll: () => btns, querySelector: (q) => (q === '.hw-stance-note' ? note : q === '.hw-stance-depth' ? depth : null) });
  pane.patchStance({ querySelector: (q) => (q === '.hw-limit' ? null : box) }, { character: csOf(danger) }, { hunt: M, pending: false, follower: false, ...extra });
  return { lines: btns.map((b) => b.small.map((e) => e.textContent).join(' · ')), heard: btns.map((b) => b.a['aria-label']), pressed: btns.filter((b) => b.a['aria-pressed'] === 'true').map((b) => b.a['data-risk']), note: note.textContent, depth: depth.textContent };
};
const none = pickOf({ risk: null, held: {}, playing: null });
check('DC-9', none.pressed.join() === DEFAULT_RISK && DEFAULT_RISK === 'steady' && !/Pick a Risk/.test(none.note),
  'no stance shows the default pressed: ' + JSON.stringify(none));
const bold = pickOf({ risk: 'bold', held: {}, playing: null });
check('DC-9', bold.pressed.join() === 'bold', 'the server\'s stance wins: ' + JSON.stringify(bold));
check('DC-9', pickOf(undefined).pressed.length === 0, 'no section, nothing pressed');
/* ...and all three lines stand at once, whatever is picked (2026-12-18: a first-hour player had to press Bold to learn Bold can kill) */
const THREE = ['careful', 'steady', 'bold'].map((id) => HUNTS_TEXT['stance_line_' + id]);
const boldTo = (limit) => pickOf({ risk: 'bold', limit, held: {}, playing: null });
for (const p of [boldTo(DEPTHS), pickOf(undefined)]) check('DC-9', p.lines.join('|') === THREE.join('|') && p.heard[2] === 'Bold: ' + THREE[2] && /^Death Risk/.test(p.lines[2]) && p.lines.slice(0, 2).every((x) => /^No Death/.test(x)), 'the three Risks do not all say what they do: ' + JSON.stringify(p.lines));
/* ...and Bold says so while its Depth Limit goes past the ground's last Depth (12-23) */
{ const p = boldTo(DEPTHS + 1), words = THREE[2].replace('Death Risk', 'Higher Death Risk'); check('DC-9', p.lines[2] === words && p.heard[2] === 'Bold: ' + words, 'Bold let past Depth ' + DEPTHS + ' says ' + JSON.stringify([p.lines[2], p.heard[2]])); }

// DC-10 (visual pass 2: 'Held depth: Depth 1 of 20' said depth twice; Tyler's label rule): the depth this hero last held, one short label
const held = pickOf({ risk: null, held: { [M]: 590 }, playing: null }).depth;
check('DC-10', /^Last held Depth \d+ of 20$/.test(held) && !/depth\W+depth/i.test(held), 'the held line reads ' + JSON.stringify(held));

// DC-10 (owner 2026-12-23: past Depth 20 on Bold alone): a Depth past the top is DEEP.stepsPerDepth steps, the engine's deepest step on each Risk is the Depth
// the page says it may reach, and an open Bold hunt reads "of" the limit it froze
const topStep = DANGER_GROUNDS[M].topStep;
for (const [risk, limit] of [['bold', 25], ['bold', 22], ['bold', 20], ['steady', 25], ['careful', 25]]) {
  const deep = deepestStep(HUNT_GROUNDS[M], risk, limit), said = depthsOn(risk, limit);
  check('DC-10', depthOf(M, deep).depth === said && said === (risk === 'bold' ? limit : 20) && stepAt(M, said) === deep, risk + ' limited to ' + limit + ' reaches step ' + deep + ', said Depth ' + said + ', read at ' + stepAt(M, said));
}
check('DC-10', depthOf(M, topStep).of === 20 && depthOf(M, topStep + DEEP.stepsPerDepth).depth === 21 && depthOf(M, topStep + DEEP.stepsPerDepth).of === DEPTH_LIMIT.max, 'the first Depth past the top');
const out = { hunt: M, from: 'bold', risk: 'bold', start: topStep, step: topStep, cool: 0, limit: 23 };
const said = pickOf({ risk: 'bold', limit: 25, held: {}, playing: out });
check('DC-10', /Depth 20 of 23$/.test(said.depth) && /Depth Limit 23 this hunt/.test(said.note) && /Depth 20 of 20$/.test(pickOf({ risk: 'bold', held: {}, playing: { ...out, risk: 'steady' } }).depth), 'an open hunt reads ' + JSON.stringify(said));
const odd = parseDanger({ risk: 'bold', limit: 99, held: {}, deepest: { [M]: 700, bad: -1 }, deaths: { [M]: [710, 5], x: 'y' } });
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
for (const v of [19, DEPTH_LIMIT.max + 1, 22.5, '22', null]) { const x = await setDepthLimit(account, cs, v); check('DC-18', !x.ok && x.error === 'bad_intent' && !sent.length, 'a Depth Limit of ' + v + ' was sent'); }
check('DC-18', DEPTH_LIMIT.start === 25 && DEPTH_LIMIT.max === 35 && limitStep({}, { limit: 25 }, 1) === 26 && limitStep({}, { limit: 35 }, 1) === null && limitStep({}, { limit: 20 }, -1) === null && limitStep({}, { limit: 25 }, -1) === 24 && limitStep({ saving: { limit: 23 } }, { limit: 25 }, -1) === 22, 'the presses stop at the ends and count from the one being saved');

// DC-11 (Tyler's label rule, 11-14, re-said 11-22): the Risk pick's lines are short labels, never sentences or colon-joined clauses
const pickLines = ['stance_line_careful', 'stance_line_steady', 'stance_line_bold', 'stance_next', 'stance_leader', 'stance_reading', 'depth_new'].map((k) => HUNTS_TEXT[k]);
check('DC-11', pickLines.every((s) => typeof s === 'string' && !/[.!?]\s|[.;:—–]$|:\s[a-z]/.test(s)), 'the pick\'s lines read ' + JSON.stringify(pickLines));

// DC-12 (audit 2026-11-30 P4-c): a Risk press says "(from next hunt)" only while the hero hunts; in town it is saved, plainly
const savedTown = pane.stanceSavedWords({ risk: 'steady', held: {}, playing: null }, 'bold');
const savedOut = pane.stanceSavedWords({ risk: 'steady', held: {}, playing: { hunt: M, from: 'steady' } }, 'bold');
check('DC-12', savedTown === 'Risk set to Bold.' && /starting with your next hunt/.test(savedOut), 'the saved line reads ' + JSON.stringify([savedTown, savedOut]));

// DC-13 (QA pass 6): after a Bold death the server notches the open hunt to Steady; the pick and depth on that ground are the hunt's now
const notched = pickOf({ risk: 'bold', held: {}, playing: { hunt: M, from: 'bold', risk: 'steady', start: 590, step: 590 } });
check('DC-13', notched.pressed.join() === 'steady' && /^Risk was lowered after a death\. Your next hunt is on Bold\.$/.test(notched.note) && /^Now at Depth \d+ of 20$/.test(notched.depth),
  'the hunted ground reads the server current Risk and depth: ' + JSON.stringify(notched));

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
    : k === 'danger' ? { risk: 'bold', held: {}, playing: h.out ? { hunt: M, from: 'steady', risk: 'steady', start: 590, step: 590 } : null }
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
  const saved = pane.stanceSavedWords(dangerOf(lead), 'bold', out);
  check('DC-15', saved === 'Risk set to Bold, starting with your next hunt.', 'a leader home beside its hunting party reads ' + JSON.stringify(saved));
  const pick = (() => {
    const btns = STANCE_IDS.map(pressEl), note = el(), depth = el();
    const box = Object.assign(el(), { querySelectorAll: () => btns, querySelector: (q) => (q === '.hw-stance-note' ? note : q === '.hw-stance-depth' ? depth : null) });
    pane.patchStance({ querySelector: (q) => (q === '.hw-limit' ? null : box) }, { character: lead }, { hunt: M, pending: false, follower: false, out });
    return { pressed: btns.filter((b) => b.a['aria-pressed'] === 'true').map((b) => b.a['data-risk']).join(), note: note.textContent };
  })();
  check('DC-15', pick.pressed === 'steady' && /^Your next hunt is on Bold\.$/.test(pick.note), 'the pick reads the party\'s hunt now and the plan next: ' + JSON.stringify(pick));
  /* a member home while its party hunts here (played 2026-12-23: a friend's party on Bold, and the hero's own Steady was lit over Rejoin Party): the hunt's Risk
     where an own hero plays it or the server tells a friend's (1814), none lit where the server says none */
  const backOn = (o) => { const p = pickOf(dangerOf(lead), { follower: true, back: true, out: o }); return p.pressed.join() || 'none'; };
  const backs = [backOn(out), backOn({ playing: { hunt: M, risk: 'bold' } }), backOn(null)].join(' ');
  check('DC-15', backs === 'steady bold none', 'a member home while its party hunts here has lit: ' + backs);
  const party = { isLeader: true, seats: [{}, {}, {}, {}] };
  const restart = moveOf({ party, follower: false, out, hunt: M, risk: 'bold' });
  const there = moveOf({ party, follower: false, out, hunt: 'meadowbrook_thicket', risk: null });
  check('DC-16', restart && restart.words === 'Restart on Bold' && restart.off === '' && there && there.words === 'Move Party Here' && there.off === ''
    && moveOf({ party, follower: false, out, hunt: M, risk: 'steady' }) === null && moveOf({ party, follower: true, out, hunt: 'meadowbrook_thicket' }) === null,
    'the leader\'s press reads ' + JSON.stringify([restart, there]));
  const r = await bringPartyHome(acct, lead, { pause: async () => {}, tries: 3 });
  check('DC-16', r.ok === true && heroes.map((h) => h.leaves).join() === '0,1,1,1' && heroes.every((h) => !h.out) && partyOutOf(acct, lead) === null,
    'one press sends one Leave per own hero out and reads them home: ' + JSON.stringify([r, heroes.map((h) => h.leaves)]));
}
{
  const { heroes, acct } = companyOf(true), out = partyOutOf(acct, heroes[0]);
  const m = moveOf({ party: { isLeader: true }, follower: false, out, hunt: 'meadowbrook_thicket', risk: null });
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
