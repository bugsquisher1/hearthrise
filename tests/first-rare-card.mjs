#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/first-rare-card.mjs — THE FIRST RARE ON THE RAT KING'S CARD (?ui=iron): src/shell/windows/first-rare.js in src/shell/windows/boss-card.js (3641; Tyler
// 2026-12-30: "make that the first Rare drop and make it always happen", "with an explanation on traits etc.").
//
//   node tests/first-rare-card.mjs [--pure] [--mutate] [--shots DIR]
//
//   FR-C1  whose: the Rare with the ground's Trait found in this hunt, the first of two; never one from another hunt or ground, a sold one's row, or another boss's
//   FR-C2  the card shows it by name, with its Trait, what the Trait does, what a Trait is and one press; whole at 1440x810 and 1366x768, in English and in Polish
//   FR-C3  the press sends ONE hunt equip of that piece for the hero who found it; on its way the card says so and the piece stays on it; worn, it says so
//   FR-C4  while it waits to be put on the card stands past its 15 seconds; once it is on its way the card closes by itself
//   FR-C5  a Rat King who dropped none has the card as before
//   FR-C6  a new account's first Rare from anywhere has its window (src/shell/windows/your-first-rare.js): whole at 1280x593 in English and Polish, its press sends one hunt equip
//   FR-C8  ...and none where every hero wears better in that slot: no window, and the coach goes on
//   FR-C7  the last step's Claim is First Steps Complete (src/shell/windows/first-steps-done.js): whole at 1280x593 in English and Polish, and on an older phone (844x390, 667x375) with its one press in sight, which sends one claim
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-45 | The first Rare - on the Rat King's card, its Trait explained, put on in the fight, and the card waits for it
// ci-run: node tests/first-rare-card.mjs
// ci-run: node tools/mutant-gate.mjs node tests/first-rare-card.mjs --mutate
// mutant-anchors: src/shell/windows/first-rare.js src/shell/windows/boss-card.js src/shell/windows/your-first-rare.js src/shell/windows/first-steps-done.js
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tickerMutant, wait, pageRun, plain, mutate, pushEnvelope } from './_alpha-windows.mjs';
import { ROOT } from './_client-harness.mjs';
import { FIRST_STEPS } from '../src/data/quests.js';

const RARE = 'src/shell/windows/first-rare.js', CARD = 'src/shell/windows/boss-card.js';
const ID = 'aaaaaaaa-0000-4000-8000-000000000001', RUN = '5d1c0f2e-0000-4000-8000-000000000001';
const row = (over) => Object.assign({ id: ID, base: 'bronze_platelegs', slot: 'pants', rarity: 'rare', traits: [{ id: 'sluice_rush', rank: 1 }], signature: null, il: 1, ground: 'millrace_sewer', depth: 2, found_by: 0, session: RUN,
  at_ms: 1760702390000, worn: null, escrow: null }, over);

async function pure(root = ROOT) {
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
  const { firstRareOf } = await import(pathToFileURL(join(root, RARE)).href);
  const at = (pieces, up) => { const cs = { slot: 0, read: (k) => (k === 'pieces' ? { pieces, sell_left: 0 } : undefined) };
    return (firstRareOf({ character: cs, peers: () => [] }, Object.assign({ boss: 'rat_king', called: false, run: { id: RUN } }, up)) || {}).id || null; };
  const other = 'aaaaaaaa-0000-4000-8000-000000000002';
  ok(at([row()]) === ID, 'FR-C1 his Rare is not found');
  ok(at([row({ id: other, at_ms: 1760702399000 }), row()]) === ID, 'FR-C1 a second one takes the first one\'s place');
  ok(at([row({ escrow: 'hunt_equip' })]) === ID, 'FR-C1 a Rare on its way to the hero is gone from the card');
  for (const [why, over, up] of [['another hunt\'s', { session: other }], ['another ground\'s', { ground: 'wickstead' }], ['one with another Trait', { traits: [{ id: 'rat_catcher', rank: 1 }] }], ['one on the Market', { escrow: 'market' }],
    ['a Very Rare', { rarity: 'very_rare' }], ['another boss\'s', {}, { boss: 'gnawler' }]]) ok(at([row(over)], up) === null, 'FR-C1 ' + why + ' is shown as his');
  return fails;
}

const IRON = (lang) => async (p) => { await p.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l) localStorage.setItem('hr.lang', l + '@1'); }, lang); };
const fell = (pieces) => (e) => {
  e.hunt = Object.assign({}, e.hunt, { hunt_id: 'millrace_sewer', ended: false, session: Object.assign({}, e.hunt.session, { hunt: 'millrace_sewer', tally: { kills: 9, gold: 20, xp: 200, loot: { bones: 9 }, first_kills: ['rat_king'] } }) });
  e.pieces = { pieces: pieces.map((r) => Object.assign({}, r, { session: e.hunt.session_id })), sell_left: 0 };
};
const led = (claimed, open) => (e) => { fell([row()])(e); e.hunt.session.tally.first_kills = []; e.quests = { claimed, open, led: true }; };
const STEPS = FIRST_STEPS.map((q) => q.id), LAST = STEPS[STEPS.length - 1];
/* all a last step ever paid at once, a new party's (played 2026-12-30: its press was pushed off the window) */
const PAYS = [['cooked_shrimp', 100], ['hunter_necklace', 4], ['traveler_cape', 4], ['copper_ring', 4], ['bronze_platebody_fine', 2], ['apprentice_body_fine', 2], ['leather_body_fine', 2]].map(([item, qty]) => ({ slot: 0, item, qty }));
/* a window's text or press off the page, or cut */
const WHOLE = (q) => { const el = document.querySelector(q); if (!el) return ['no ' + q];
  return [...el.querySelectorAll('h2, h3, p, b, span, em, td, th, button')].filter((e) => e.getClientRects().length && e.textContent).filter((e) => { const b = e.getBoundingClientRect();
    return b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map((e) => e.textContent.slice(0, 40)); };
const UP = () => { const c = document.querySelector('.bc'); return !!c && !c.hidden; };
const LOOK = () => {
  const c = document.querySelector('.bc'), r = c && c.querySelector('.bc-rare'), shown = (e) => !!e && e.getClientRects().length > 0, say = (q) => { const e = r && r.querySelector(q); return shown(e) ? e.textContent : ''; };
  if (!shown(c)) return { up: false };
  return { up: true, rare: shown(r), name: say('.fr-piece > b'), stats: say('.fr-piece > em'), trait: say('.fr-trait > b'), does: say('.fr-trait > p'), what: say('.fr-what'), press: say('button'), line: say('.fr-act > p'), bones: shown(c.querySelector('.bc-drops')),
    out: [c.querySelector('h3'), c.querySelector('.bc-body')].filter((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth; }).length,
    cut: [...r.querySelectorAll('b, span, em, p, button')].filter((e) => shown(e) && e.textContent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent) };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, () => pure(), async ({ fails, open, shot, runs }) => {
    const ok = (c, m) => { if (!c) fails.push(m); };
    if (runs('FR-C2')) for (const [viewport, lang] of [[{ width: 1440, height: 810 }, ''], [{ width: 1366, height: 768 }, 'pl-PL']]) {
      const tag = viewport.width + ' ' + (lang || 'en'), at = await open({ viewport, shippedFonts: true, before: IRON(lang), mutateEnv: fell([row()]) });
      ok(await wait(at.page, UP), 'FR-C2 ' + tag + ' he fell and no card stands');
      await at.page.waitForTimeout(1500);
      const l = await at.page.evaluate(LOOK); await shot(at.page, 'first-rare-' + tag.replace(' ', '-'));
      ok(l.rare && !l.bones && !l.out && l.cut && !l.cut.length, 'FR-C2 ' + tag + ' the card: ' + JSON.stringify(l));
      ok(lang ? /Rzadki/.test(l.name) && /Cech/.test(l.what) && /^Załóż: /.test(l.press) : l.name === 'Rare Bronze Platelegs' && l.trait === 'Sluice Rush I' && /^\+3% damage/.test(l.does) && /bonus called a Trait/.test(l.what) && /Defense\s\+\d/.test(l.stats) && /^Equip on \S/.test(l.press), 'FR-C2 ' + tag + ' it reads ' + JSON.stringify(l));
      await at.ctx.close();
    }
    if (runs('FR-C3')) {
      const at = await open({ before: IRON(''), mutateEnv: fell([row()]) }), asked = [];
      at.s.answer = Object.assign({}, at.s.answer, { hr_hunt_equip: (b) => { asked.push(b); at.s.env.pieces.pieces[0].escrow = 'hunt_equip'; return Object.assign({ ok: true }, at.s.env); } });
      ok(await wait(at.page, UP), 'FR-C3 no card stands');
      await at.page.click('.bc [data-bc="rare"]').catch(() => null);
      ok(await wait(at.page, () => /within a minute/.test(document.querySelector('.fr-act > p')?.textContent || '')), 'FR-C3 on its way, the card says ' + JSON.stringify(await at.page.evaluate(LOOK)));
      const sent = at.s.calls.filter((c) => c.name === 'hr_hunt_equip').map((c) => c.body);
      ok(sent.length === 1 && sent[0].p_slot === 0 && JSON.stringify(sent[0].p_ops) === JSON.stringify({ pants: { piece: ID } }), 'FR-C3 the press sent ' + JSON.stringify(sent).slice(0, 300));
      const l = await at.page.evaluate(LOOK);
      ok(l.rare && l.name && !l.press, 'FR-C3 on its way, the Rare reads ' + JSON.stringify(l));
      Object.assign(at.s.env.pieces.pieces[0], { escrow: null, worn: { slot: 0, equip_slot: 'pants' } }); at.s.env.equipment = Object.assign({}, at.s.env.equipment, { pants: 'bronze_platelegs' });
      await pushEnvelope(at.page, at.s);
      ok(await wait(at.page, () => /^Equipped$/.test(document.querySelector('.fr-act > p')?.textContent || '')), 'FR-C3 worn, it reads ' + JSON.stringify(await at.page.evaluate(LOOK)));
      ok(!at.errors.some((e) => /pageerror/.test(e)), 'FR-C3 the page threw: ' + at.errors.join(' | ').slice(0, 300));
      await at.ctx.close();
    }
    if (runs('FR-C4')) {
      const at = await open({ before: IRON(''), mutateEnv: fell([row()]) }), gone = () => { const c = document.querySelector('.bc'); return !c || c.hidden; };
      ok(await wait(at.page, UP), 'FR-C4 no card stands');
      await at.page.mouse.move(2, 400);
      await at.page.waitForTimeout(18000);
      ok(!(await at.page.evaluate(gone)), 'FR-C4 the card took the first Rare away before it was put on');
      at.s.env.pieces.pieces[0].escrow = 'hunt_equip'; await pushEnvelope(at.page, at.s);
      ok(await wait(at.page, gone, null, 40000), 'FR-C4 the card stands over the fight with the Rare put on');
      await at.ctx.close();
    }
    for (const [id, q, press, rpc, before] of [['FR-C6', '.yr', '[data-yr="on"]', 'hr_hunt_equip', led([], [{ id: STEPS[0], done: false, gives: [] }])],
      ['FR-C7', '.fsd', '[data-fsd="claim"]', 'hr_quest_claim', led(STEPS.slice(0, -1), [{ id: LAST, done: true, gives: PAYS }])]]) if (runs(id)) for (const lang of ['', 'pl-PL']) {
      const at = await open({ viewport: { width: 1280, height: 593 }, shippedFonts: true, before: IRON(lang), mutateEnv: (e) => { before(e); if (id === 'FR-C7') e.pieces.pieces[0].worn = { slot: 0, equip_slot: 'pants' }; } }), asked = [];
      at.s.answer = Object.assign({}, at.s.answer, { [rpc]: (b) => { asked.push(b); return Object.assign({ ok: true }, at.s.env); } });
      ok(await wait(at.page, (s) => !!document.querySelector(s), q), id + ' ' + (lang || 'en') + ' no window stands');
      await at.page.waitForTimeout(800);
      const cut = await at.page.evaluate(WHOLE, q); await shot(at.page, id + '-' + (lang || 'en'));
      ok(!cut.length, id + ' ' + (lang || 'en') + ' off the page or cut: ' + JSON.stringify(cut));
      await at.page.click(q + ' ' + press).catch(() => null);
      ok(await wait(at.page, (s) => !document.querySelector(s), q) && asked.length === 1, id + ' ' + (lang || 'en') + ' the press sent ' + JSON.stringify(asked).slice(0, 300));
      ok(!at.errors.some((e) => /pageerror/.test(e)), id + ' the page threw: ' + at.errors.join(' | ').slice(0, 300));
      await at.ctx.close();
    }
    /* an older phone: its tutorial ended in a small "100 Cooked Shrimp" (reviewed 2026-12-31). What does not fit scrolls under the foot, whose press is always whole */
    if (runs('FR-C7')) for (const [w, h, lang] of [[844, 390, ''], [667, 375, 'pl-PL']]) {
      const say = 'FR-C7 phone ' + w + ' ', at = await open({ viewport: { width: w, height: h }, touch: true, shippedFonts: true, before: async (p) => { await p.addInitScript((l) => { if (l) localStorage.setItem('hr.lang', l + '@1'); }, lang); }, mutateEnv: (e) => { led(STEPS.slice(0, -1), [{ id: LAST, done: true, gives: PAYS }])(e); e.pieces.pieces[0].worn = { slot: 0, equip_slot: 'pants' }; } }), asked = [];
      at.s.answer = Object.assign({}, at.s.answer, { hr_quest_claim: (b) => { asked.push(b); return Object.assign({ ok: true }, at.s.env); } });
      ok(await wait(at.page, () => !!document.querySelector('.fsd')), say + 'no sheet stands');
      await at.page.waitForTimeout(800); await shot(at.page, 'FR-C7-phone-' + w);
      const bad = await at.page.evaluate(() => { const pan = document.querySelector('.fsd-pan'), out = []; if (!pan) return ['no sheet'];
        const b = pan.querySelector('[data-fsd="claim"]').getBoundingClientRect(), p = pan.getBoundingClientRect();
        if (document.documentElement.dataset.ui === 'iron') out.push('CONTROL: not an older phone');
        if (p.left < 0 || p.right > innerWidth || p.top < 0 || p.bottom > innerHeight || pan.scrollWidth > pan.clientWidth + 1) out.push('the sheet is off the screen: ' + [p.left, p.top, p.right, p.bottom, innerWidth, innerHeight, pan.scrollWidth, pan.clientWidth].map(Math.round));
        if (b.height < 40 || b.bottom > innerHeight || b.top < 0 || b.right > innerWidth) out.push('its press is not whole');
        if ([...pan.querySelectorAll('button')].filter((x) => x.getClientRects().length).length !== 1) out.push('more than one press');
        if (pan.scrollHeight - pan.clientHeight > 60) out.push('it scrolls ' + (pan.scrollHeight - pan.clientHeight) + ' px');
        return out; });
      ok(!bad.length, say + bad.join(', '));
      await at.page.click('.fsd [data-fsd="claim"]').catch(() => null);
      ok(await wait(at.page, () => !document.querySelector('.fsd')) && asked.length === 1, say + 'the press sent ' + JSON.stringify(asked).slice(0, 300));
      ok(!at.errors.some((e) => /pageerror/.test(e)), say + 'the page threw: ' + at.errors.join(' | ').slice(0, 300));
        await at.ctx.close();
      }
    if (runs('FR-C8')) {
      const at = await open({ viewport: { width: 1280, height: 593 }, shippedFonts: true, before: IRON(''), mutateEnv: (e) => { led([], [{ id: STEPS[0], done: false, gives: [] }])(e); e.equipment = Object.assign({}, e.equipment, { pants: 'mithril_platelegs' }); } });
      await at.page.waitForTimeout(6000);
      await shot(at.page, 'FR-C8');
      ok(!(await at.page.evaluate(() => !!document.querySelector('.yr'))), 'FR-C8 a hero in Mithril is told to put the first Rare on');
      ok(!at.errors.some((e) => /pageerror/.test(e)), 'FR-C8 the page threw: ' + at.errors.join(' | ').slice(0, 300));
      await at.ctx.close();
    }
    if (runs('FR-C5')) {
      const at = await open({ before: IRON(''), mutateEnv: fell([]) });
      ok(await wait(at.page, UP), 'FR-C5 no card stands');
      await at.page.waitForTimeout(800);
      const l = await at.page.evaluate(LOOK);
      ok(l.up && !l.rare && l.bones, 'FR-C5 with no Rare the card reads ' + JSON.stringify(l));
      await at.ctx.close();
    }
  });
}

const MUTANTS = [
  ['FR-C1 any Trait of the ground is his', RARE, ' && p.traits.some((x) => x.id === TRAIT)', ''],
  ['FR-C1 the newest one takes its place', RARE, '.some((x) => x.id === TRAIT)).pop()', '.some((x) => x.id === TRAIT)).shift()'],
  ['FR-C1 a Rare on its way leaves the card', RARE, '(!p.escrow || p.escrow === ON_ITS_WAY)', '!p.escrow'],
  ['FR-C2 the press is not drawn', RARE, 'class="hh-tool is-primary" data-bc="rare"', 'class="hw-primary" data-bc="rare"'],
  ['FR-C2 the Bones stand under it', CARD, '!(rare || find) || d[1] !== null', 'true'],
  ['FR-C3 the press does nothing', CARD, "if (act === 'rare') { pressRare(ctx, up, e); return false; }", ''],
  ['FR-C3 worn, it can be put on again', RARE, "state: p.worn ? 'worn'", "state: p.worn ? 'free'"],
  ['FR-C4 the card closes over it', RARE, "host.toggleAttribute('data-open', step.state === 'free' && !step.why)", "host.toggleAttribute('data-open', false)"],
  ['FR-C6 its press does nothing', 'src/shell/windows/your-first-rare.js', 'if (up.busy) return;', 'return;'],
  ['FR-C7 an older phone keeps the small Claim', 'src/shell/quest-card.js', 'const last = !later &&', 'const last = uiIron(ctx.doc) && !later &&'],
  ['FR-C8 it is offered over better gear', 'src/shell/windows/your-first-rare.js', ' && betterOn(cs, p)', ''],
  ['FR-C7 its press does nothing', 'src/shell/windows/first-steps-done.js', 'if (claim.disabled) return;', 'return;'],
  ['FR-C4 the card never closes again', RARE, "host.toggleAttribute('data-open', step.state === 'free' && !step.why)", "host.toggleAttribute('data-open', true)"],
];

const g = { guard: 'tests/first-rare-card.mjs', green: 'the first Rare on the Rat King\'s card: what it is, what its Trait does, one press in the fight, and the card waits for it', pure: () => pure(), checks, mutants: MUTANTS, companion: {}, judges: { 'FR-C1': (over) => tickerMutant(over, pure) } };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
