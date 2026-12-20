#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/window-census.mjs — EVERY WINDOW, PHOTOGRAPHED AND COUNTED (the declutter pass, Tyler 2026-12-19).
//
//   node tools/qa/window-census.mjs serve [--port 8841] [--viewport 1440x900]   a local world (tools/qa/local-world.mjs) with a settled
//        hero (Level 25, geared, gold, one hunt behind him), kept open until `stop`. The client's files are read on demand: edit, then walk.
//   node tools/qa/window-census.mjs walk DIR [ids,comma] [--lang pl-PL] [--size 922x423]   every window (or those) and each of its tabs: a PNG each, words.txt
//        and census.json, worst first: the words, numbers, presses and boxes on screen as it opens
//   node tools/qa/window-census.mjs shot FILE | eval JS | sql Q | skip MIN | wait MIN | reload | text | stop
//
// SCORE = words + 2 x numbers + 3 x presses, counted only where a player sees them before scrolling. It ranks; it judges nothing.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const PORT = Number(opt('--port', 8841));
const [VW, VH] = String(opt('--viewport', '1440x900')).split('x').map(Number);
const LANG = opt('--lang', '');
const SIZE = opt('--size', '');   // a walk or a shot at another size, e.g. --size 922x423 for a phone
const [verb, ...rest] = argv;

if (verb !== 'serve') {
  if ((verb === 'walk' || verb === 'shot') && rest[0]) rest[0] = resolve(rest[0]);
  const r = await fetch('http://127.0.0.1:' + PORT + '/', { method: 'POST', body: JSON.stringify({ verb, args: rest, lang: LANG, size: SIZE }) })
    .catch((e) => { console.error('no census on port ' + PORT + ': ' + e.message); process.exit(2); });
  console.log(await r.text());
  process.exit(r.ok ? 0 : 1);
}

const { openWorld } = await import('./local-world.mjs');
const { SHELL_WINDOWS } = await import('../../src/data/shell-windows.js');
const world = await openWorld({ tickMs: false, liveFiles: true });
const sql = async (q, a) => (await world.db.query(q, a)).rows;
const p = await world.play({ account: 'settled', viewport: { width: VW, height: VH }, touch: VH < 541 });
await p.createHero('Marlow');
const uid = (await sql("select user_id from public.character_names where name = 'Marlow'"))[0].user_id;
const L = 25;
await sql('update public.player_state set level_xp = public.hr_char_xp_for_level($2), stamina_ms = 28800000, stamina_at = now() where user_id = $1 and slot = 0', [uid, L]);
for (const sk of ['melee', 'ranged', 'magic', 'defense', 'woodcutting', 'mining', 'fishing', 'cooking', 'smithing']) {
  await sql(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, $2, public.hr_skill_xp_for_level($2, $3))
    on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [uid, sk, sk === 'melee' || sk === 'defense' ? 27 : 12]).catch((e) => console.log('skill ' + sk + ': ' + e.message));
}
await sql('update public.account_wallet set gold = 48250 where user_id = $1', [uid]);
for (const [slot, item] of Object.entries({ weapon: 'iron_sword', body: 'iron_platebody', helmet: 'iron_helm' })) {
  await sql(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)
    on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [uid, slot, item]).catch((e) => console.log('gear ' + item + ': ' + e.message));
}
for (const [item, qty] of [['steel_sword', 1], ['bronze_helm', 2], ['cooked_shrimp', 60], ['raw_shrimp', 120], ['normal_log', 84], ['copper_ore', 95], ['iron_ore', 40], ['coal', 22]]) {
  await sql(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)
    on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, item, qty]).catch((e) => console.log('bag ' + item + ': ' + e.message));
  await sql('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, $3, now()) on conflict do nothing', [uid, item, qty * 2]).catch(() => {});
}
await sql(`update public.player_state set client_state = coalesce(client_state, '{}'::jsonb) || jsonb_build_object('showEveryWindow', jsonb_build_object('on', true, 'at', $2::bigint)) where user_id = $1`, [uid, Date.now()]);
const back = async () => {
  await p.reload();
  const play = await p.page.$('[data-app="play"][data-slot="0"]');
  if (play) await play.click();
  await p.page.waitForSelector('.hs-launchers');
  await p.page.waitForTimeout(2500);
};
await back();

/* window `id` as its icon opens it, the others closed */
async function open(id) {
  await p.page.evaluate((id) => {
    document.querySelectorAll('[data-hs-close]').forEach((b) => { if (b.offsetParent) b.click(); });
    const b = document.createElement('button');
    b.setAttribute('data-hs-open', id);
    document.querySelector('.hs-launchers').appendChild(b);
    b.click();
    b.remove();
  }, id);
  const up = await p.page.waitForSelector('[data-hs-win="' + id + '"]', { timeout: 4000 }).then(() => true, () => false);
  if (up) await p.page.waitForTimeout(700);
  return up;
}
const count = (id) => p.page.evaluate((id) => {
  const win = document.querySelector('[data-hs-win="' + id + '"]');
  if (!win) return null;
  const seen = (r) => {
    if (r.width < 1 || r.height < 1) return false;
    const x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 8);
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    const hit = document.elementFromPoint(x, y);
    return !!hit && win.contains(hit);
  };
  const said = [], all = [];
  const walk = document.createTreeWalker(win, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement, s = n.nodeValue.trim();
    if (!s || !e || !e.offsetParent || e.closest('svg, canvas, option')) continue;
    all.push(s);
    const range = document.createRange();
    range.selectNodeContents(n);
    if (seen(range.getBoundingClientRect())) said.push(s);
  }
  const words = (a) => a.join(' ').split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length;
  const r = win.getBoundingClientRect();
  return { words: words(said), numbers: (said.join(' ').match(/\d[\d,.]*/g) || []).length,
    presses: [...win.querySelectorAll('button, select, input, a[href]')].filter((e) => seen(e.getBoundingClientRect())).length,
    allWords: words(all), all, rect: [r.left, r.top, r.width, r.height].map(Math.round) };
}, id);
const tabsOf = (id) => p.page.evaluate((id) => [...document.querySelectorAll('[data-hs-win="' + id + '"] [role="tab"], [data-hs-win="' + id + '"] .hw-tab')]
  .filter((e, i, a) => e.offsetParent && a.indexOf(e) === i).map((e) => e.textContent.trim()), id);

async function walk(dir, ids) {
  mkdirSync(dir, { recursive: true });
  const rows = [], text = [];
  for (const w of SHELL_WINDOWS) {
    if (ids && !ids.includes(w.id)) continue;
    if (!await open(w.id)) { rows.push({ view: w.id, score: -1, note: 'not open to this hero' }); continue; }
    const tabs = await tabsOf(w.id);
    for (let i = -1; i < tabs.length; i++) {
      if (i >= 0) {
        const pressed = await p.page.evaluate(([id, i]) => {
          const e = [...document.querySelectorAll('[data-hs-win="' + id + '"] [role="tab"], [data-hs-win="' + id + '"] .hw-tab')].filter((e, k, a) => e.offsetParent && a.indexOf(e) === k)[i];
          if (!e || e.getAttribute('aria-selected') === 'true' || e.classList.contains('is-on')) return false;
          e.click();
          return true;
        }, [w.id, i]);
        if (!pressed) continue;
        await p.page.waitForTimeout(700);
      }
      const c = await count(w.id);
      if (!c) continue;
      const view = w.id + (i >= 0 ? '-' + (tabs[i].toLowerCase().replace(/[^\p{L}\d]+/gu, '-').slice(0, 24) || i) : '');
      const [x, y, wd, h] = c.rect;
      const clip = { x: Math.max(0, x), y: Math.max(0, y), width: Math.min(wd, p.page.viewportSize().width - Math.max(0, x)), height: Math.min(h, p.page.viewportSize().height - Math.max(0, y)) };
      await p.page.screenshot({ path: join(dir, view + '.png'), clip }).catch((e) => console.log(view + ': ' + e.message));
      rows.push({ view, score: c.words + 2 * c.numbers + 3 * c.presses, words: c.words, numbers: c.numbers, presses: c.presses, allWords: c.allWords });
      text.push('## ' + view, ...c.all, '');
    }
  }
  rows.sort((a, b) => b.score - a.score);
  writeFileSync(join(dir, 'words.txt'), text.join('\n'));
  writeFileSync(join(dir, 'census.json'), JSON.stringify(rows, null, 1));
  return rows.map((r) => [r.view.padEnd(34), String(r.score).padStart(4), r.note || `words ${r.words} (${r.allWords} in all) · numbers ${r.numbers} · presses ${r.presses}`].join(' ')).join('\n');
}

const VERBS = {
  walk: (a) => walk(a[0], a[1] ? a[1].split(',') : null),
  async shot(a) { await p.page.screenshot({ path: a[0] }); return a[0]; },
  async open(a) { return String(await open(a[0])); },
  async eval(a) { return JSON.stringify(await p.page.evaluate(a.join(' ')), null, 1); },
  async click(a) { await p.page.click(a.join(' '), { timeout: 5000 }); await p.page.waitForTimeout(600); return 'ok'; },
  async sql(a) { return JSON.stringify(await sql(a.join(' ').replaceAll('$uid', "'" + uid + "'")), null, 1); },
  async enter(a) { await p.enterHunt(a[0]); return 'in'; },
  async skip(a) { return JSON.stringify(await world.skip(Number(a[0]))) || 'ok'; },
  async wait(a) { return JSON.stringify(await world.wait(Number(a[0]), { away: a[1] === 'away' })) || 'ok'; },
  async reload() { await back(); return 'back'; },
  text: () => p.text(),
  async errors() { return p.errors.slice(-20).join('\n') || 'none'; },
};
/* one call at a time: several readers share one world, and a walk must not have its window closed by another's */
let line = Promise.resolve();
createServer((req, res) => {
  let body = '';
  req.on('data', (d) => { body += d; });
  req.on('end', () => { line = line.then(async () => {
    try {
      const { verb, args, size } = JSON.parse(body);
      const [w, h] = size ? size.split('x').map(Number) : [VW, VH];
      await p.page.setViewportSize({ width: w, height: h });
      if (verb === 'stop') { res.end('stopped'); await world.close(); process.exit(0); }
      if (!VERBS[verb]) throw new Error('no verb ' + verb);
      res.end(String(await VERBS[verb](args)));
    } catch (e) { res.statusCode = 500; res.end(String(e && e.stack || e)); }
  }); });
}).listen(PORT, '127.0.0.1', () => console.log('census up on ' + PORT));
