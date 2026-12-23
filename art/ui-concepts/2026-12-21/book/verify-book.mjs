/* Checks what the Book prototype SHOWS against the game's own data: opens the page, reads every creature, ground, item and Trait page as
   text, and compares each value with the game's modules. Usage: HR_SRC=<checkout of the release> node verify-book.mjs   (exit 1 on a mismatch) */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const { chromium } = createRequire('/')('playwright');
const root = fileURLToPath(new URL('../../../../', import.meta.url)), src = 'file://' + (process.env.HR_SRC || root).replace(/\/?$/, '/'), imp = (p) => import(src + p);
const [{ MONSTERS }, { ITEMS }, { HUNT_INDEX }, D, mf, wm, { TROPHY_STAGES }, { TITLES }, { TRAITS }, { GEAR_STEPS }, { GLOSSARY }, { MONSTER_ROLES }, { BLESSING }, list] = await Promise.all(['src/data/monsters.js', 'src/data/items.js', 'src/data/hunts.js',
  'src/data/danger.js', 'src/shell/monster-facts.js', 'src/shell/wiki-model.js', 'src/data/bestiary.js', 'src/data/titles.js', 'src/data/traits.js', 'src/data/gear-steps.js', 'src/data/glossary.js', 'src/data/monster-roles.js', 'src/data/blessings.js', 'src/shell/hunt-list.js'].map(imp));
const type = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const srv = createServer((q, r) => readFile(join(root, decodeURIComponent(q.url.split('?')[0]))).then((d) => { r.writeHead(200, { 'content-type': type[q.url.split('.').pop()] || 'application/octet-stream' }); r.end(d); }, () => { r.writeHead(404); r.end(); })).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(`http://localhost:${srv.address().port}/art/ui-concepts/2026-12-21/book/index.html#rev=0&still=1&scene=adv`); await p.waitForFunction('window.READY');
const seen = await p.evaluate(() => { const rows = (n) => Object.fromEntries([...n.querySelectorAll('.rw')].map((e) => [e.querySelector('span,.lnk')?.textContent, e.querySelector('b').textContent])), out = { c: {}, g: {}, i: {}, t: {} };
  const go = (s, id) => { V.sec = s; V.pick[s] = id; render(); };
  for (const id of LIST.bestiary()) { go('bestiary', id); out.c[id] = { n: $('pl').querySelector('.h1').textContent, sub: $('pl').querySelector('.sub').textContent, r: rows($('pr')), left: rows($('pl')), ins: [...$('pl').querySelectorAll('.ins span')].map((e) => e.textContent),
    loot: [...$('pr').querySelectorAll('.lr')].map((e) => [e.querySelector('.ln').textContent, e.querySelector('.lc').firstChild.textContent]), rack: [...$('pr').querySelectorAll('.rack')].map((e) => [e.querySelectorAll('.ip').length, e.querySelector('.lc').firstChild.textContent]) }; }
  for (const id of LIST.grounds()) { go('grounds', id); out.g[id] = { sub: $('pl').querySelector('.sub').textContent, r: rows($('pl')) }; }
  for (const id of LIST.items()) { go('items', id); out.i[id] = [...$('pr').querySelectorAll('.src')].map((e) => [e.querySelector('.n').textContent, e.querySelector('.lnk').textContent, e.lastChild.textContent]); }
  for (const s of LIST.traits()) for (const k of [1, 2, 3]) { V.tr = k; go('traits', s); for (const e of document.querySelectorAll('.tl')) out.t[e.querySelector('b').textContent + k] = [e.querySelector('p').textContent, e.querySelector('.lnk')?.textContent]; }
  out.words = Object.fromEntries(WORDS.map((w) => [w, WORD[w][1]])); out.roles = Object.keys(ROLE); return out; });
await b.close(); srv.close();
let n = 0; const bad = [], is = (what, shown, want) => { n++; if (String(shown) !== String(want)) bad.push(`${what}: shows ${shown}, game ${want}`); };
const num = (v) => Math.round(v).toLocaleString('en-US'), odds = (c) => { const x = c * 100; return x >= 10 ? Math.round(x) + '%' : x >= 1 ? +x.toFixed(1) + '%' : '1 in ' + num(1 / c); };
const three = (c) => +c.toPrecision(3), AT = (h) => ({ size: 4, share: 1, ...(D.DANGER_GROUNDS[h] ? { step: D.openStepOf(D.DANGER_GROUNDS[h]) } : {}) }), who = {};
for (const [id, s] of Object.entries(seen.c)) { const m = MONSTERS[id], f = mf.monsterFactsOf(id, null, null, AT);
  is(id + ' name', s.n, m.name); is(id + ' level', s.sub.match(/Level (\d+)/)[1], m.level); is(id + ' boss', /Boss/.test(s.sub), !!f.boss || !!m.boss);
  is(id + ' health', s.r.Health, num(f.hp)); is(id + ' hit', s.r['Maximum Hit'], num(f.maxHit)); is(id + ' speed', s.r['Attack Speed'], f.swingMs / 1000 + 's'); is(id + ' xp', s.r['XP per Hero'], num(f.xp) + ' XP');
  is(id + ' ranks', s.ins.join(), TROPHY_STAGES.map((t) => num(m.boss ? t.at / 10 : t.at)).join());
  const want = f.drops.filter((d) => d.chance > 0).map((d) => [d.name, three(d.chance)]); for (const d of f.drops) if (d.chance > 0) (who[d.id] = who[d.id] || []).push([m.name, three(d.chance)]);
  is(id + ' drops', s.loot.length + s.rack.reduce((a, r) => a + r[0], 0), want.length); for (const [name, c] of s.loot) { const w = want.find((x) => x[0] === name); is(id + ' ' + name, c, w && odds(w[1])); }
  const rest = want.filter((w) => !s.loot.some((l) => l[0] === w[0])).map((w) => odds(w[1])); for (const [k, c] of s.rack) is(id + ' shelf ' + c, k, rest.filter((x) => x === c).length);
  const t = Object.values(TITLES).filter((x) => x.monsters.includes(id)); for (const x of t) is(id + ' title', (s.left[x.words.replace(/^the /, 'The ')] || '').split(' / ')[1], num(x.kills) + ' ' + x.label); }
for (const [id, s] of Object.entries(seen.g)) { is(id + ' band', s.sub.match(/Level ([\d–]+)/)[1], list.shownBand(id).join('–')); const g = wm.groundPages(null).find((x) => x.id === id); is(id + ' rating', s.r['Ground Rating'], g.rating); }
for (const [id, l] of Object.entries(seen.i)) { const w = who[id] || []; is(id + ' dropped by', l.map((x) => x[0] + x[2]).sort().join(), w.map((x) => x[0] + odds(x[1])).sort().join()); }
is('items listed', Object.keys(seen.i).length, Object.keys(who).length);
const digits = (s) => (s.match(/\d+(\.\d+)?/g) || []).sort().join();
for (const t of Object.values(wm.traitPages())) for (const k of [1, 2, 3]) { const [text, home] = seen.t[t.name + k]; is(t.name + ' rank ' + k, digits(text.split(' Always on')[0]), digits(TRAITS[t.id].tip.replace('{pct}', GEAR_STEPS.shownPct.rank[k - 1]).replace('{gain}', GEAR_STEPS.shownPct.tradeGain[k - 1]))); is(t.name + ' home', home, t.home ? t.home.name : undefined); }
const G = Object.fromEntries(GLOSSARY.filter((r) => r.vars).map((r) => [r.id, r.vars()])), has = (w, x) => is('glossary ' + w + ' ' + x, seen.words[w].includes(x), true), R = D.RISKS;
has('risk', `Careful retreats below ${R.careful.fallPm / 10}%`); has('risk', `Steady below ${R.steady.fallPm / 10}%`); has('risk', `below ${R.bold.lastPm / 10}%`); has('stamina', `${G.stamina.free}h, or ${G.stamina.premium}h`); has('vows', 'Level ' + G.vows.level); has('roads', 'Level ' + G.roads.level);
has('party', 'Up to ' + G.party.size); has('hunting_block', G.hunting_block.hours + ' more hours'); is('glossary blocks a day', G.hunting_block.perDay === 2 && /twice a day/.test(seen.words.hunting_block), true); is('blessing', BLESSING.cutPm === 500 && /Halves/.test(seen.words.blessing), true); has('blessing', 'below Level ' + BLESSING.freeUntilLevel);
is('roles', seen.roles.sort().join(), Object.keys(MONSTER_ROLES).sort().join());
console.log(`${n} values checked, ${bad.length} wrong`); bad.slice(0, 40).forEach((x) => console.log('  ' + x)); process.exit(bad.length ? 1 : 0);
