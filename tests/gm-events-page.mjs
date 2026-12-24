#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-events-page.mjs — THE EVENTS PAGE'S CLIENT, AND WHAT A PLAYER READS OF AN EVENT IT MADE (server: tests/gm-events.mjs; played: gm-events-world.mjs).
//
//   node tests/gm-events-page.mjs            the rules
//   node tests/gm-events-page.mjs --mutate   every planted defect must turn a rule RED
//
// mutant-anchors: src/session/gm-intents.js src/session/live-event-sections.js src/world/town-season.js src/data/gm-events.js src/data/server-words.js src/shell/live-events-view.js src/shell/windows/game-master-events.js
//
// Node, no browser. Each language is its own process, as a page is (`--in <code>`).
//   EP-1  no player's page loads it: nothing in the town's module list or a preload names the page, its words or its asks
//   EP-2  the asks: Preview checks (p_check true, no key), Schedule sends the same event with a fresh key, a stop sends no end; nothing else is sent
//   EP-3  every refusal the server can answer has words of its own, never a code; a clash names the event and its times
//   EP-4  the preview says what players read: its English is the live sentences', and each language's line is the one the player's page builds
//   EP-5  a player in each language reads the event's name, its plate and System's lines (start, line, end) in it; with no translation, the English name
//   EP-6  a name never takes the place of a word the language already has
//   EP-7  the tree and the snow stand while an event that has them is on, by the server's clock, and only then; the dated season still wins its dates
//   EP-8  the ready names pass the server's own rules (3 to 40 letters, no marker, no colon; a line to 160), in every language
//   EP-9  every element the page finds by a class carries one no other element of it carries
// ci-step: client-guards | The Events page - its asks, its words in three languages, the town's decorations, and no player's page loads it
// ci-run: node tests/gm-events-page.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-events-page.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { readFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LANGS = ['en', 'pt-BR', 'pl-PL'], HOUR = 3600000, NOW = Date.UTC(2027, 2, 3, 12);
const js = JSON.stringify;
const iso = (ms) => new Date(ms).toISOString();
const NAMES = { en: 'Lantern Night', 'pt-BR': 'Noite das Lanternas', 'pl-PL': 'Noc Lampionów' }, SAID = { en: 'Thank you for playing.', 'pt-BR': 'Obrigado por jogar.', 'pl-PL': 'Dziękujemy za grę.' };
const row = (o = {}) => ({ id: 'gm_1', type: 'xp_bonus', dial: 'xpPm', pm: 1250, scope: ['world'], starts: iso(NOW - HOUR), ends: iso(NOW + 53 * HOUR), live: true, sized: null, lit: false, boss: null,
  names: NAMES, said: SAID, decor: [], over: false, ...o });
const hero = (list, now = NOW) => ({ read: (k) => (k === 'live_events' ? list : null), serverNow: () => now });

/* One language's page: its pack in, its tables put in place, then what a player reads. */
async function inLanguage(base, code) {
  const u = (p) => pathToFileURL(join(base, p)).href, L = await import(u('src/data/lang.js'));
  let src = null;
  if (code !== 'en') {
    Object.freeze = Object.assign((o) => o, { was: Object.freeze });   // the tables are left open as they are made (src/platform/language.js)
    L.setLang(code); await import(u('src/data/live-events.js')); await import(u('src/data/server-words.js')); await import(u('src/data/hunts.js'));
    src = (await import(u('src/data/text/' + code + '/pack.js'))).PACK; L.addPack(src); src = src.src;
    L.wordsInPlace([await import(u('src/data/live-events.js')), await import(u('src/data/server-words.js')), await import(u('src/data/hunts.js'))].flatMap((m) => Object.values(m)));
  }
  const V = await import(u('src/shell/live-events-view.js')), S = await import(u('src/data/server-words.js')), F = await import(u('src/render/format.js')), E = await import(u('src/session/live-event-sections.js'));
  const say = (body) => S.noticeLine(S.TOWN_LINES, body, { at: NOW - HOUR, now: NOW, left: F.timeLeft }), until = 'Friday 05 March at 17:00 UTC';
  const plate = (r, now) => V.plateLines(hero([r], now)).map((p) => [p.head, p.title]);
  const on = plate(row()), soon = plate(row({ starts: iso(NOW + 2 * HOUR), live: false }));
  const finds = plate(row({ id: 'gm_2', type: 'ground_finds', dial: 'findPm', scope: ['mosslight_glade'], names: { en: 'Glade Fair' }, said: {} }));
  const out = { on, soon, finds, chat: [say('Havora Lantern Night: +25% Level XP until ' + until), say('Havora Lantern Night: Thank you for playing.'), say('Havora Lantern Night ended')],
    english: V.plateLines(hero([row({ id: 'gm_3', names: { en: 'Untranslated Fair' }, said: {}, starts: iso(NOW + 2 * HOUR), live: false })])).map((p) => p.head),
    taken: null, over: (E.liveEventsOf(hero([row({ over: true, live: false, ends: iso(NOW - 60000) })])) || []).length };
  /* EP-6: an event named like a word of the game keeps the game's own */
  const word = 'Rare', was = L.say(word);
  E.liveEventsOf(hero([row({ id: 'gm_4', names: { en: word, 'pt-BR': 'Trocado', 'pl-PL': 'Zamiana' }, said: {} })]));
  out.taken = L.say(word) === was;
  const P = await import(u('src/shell/windows/game-master-events.js'));
  if (src || code === 'en') out.preview = P.previewOf({ type: 'xp_bonus', pm: 1250, ground: null, starts: iso(NOW), ends: iso(NOW + 53 * HOUR), names: NAMES, said: SAID }, code, src, NOW);
  return out;
}

const MUTANTS = [
  ['checks-write', 'src/session/gm-intents.js', "hr_gm_event_make', eventArgs(e, true)", "hr_gm_event_make', eventArgs(e, false)"],
  ['clash-dropped', 'src/session/gm-intents.js', 'max: body.max, with: body.with }', 'max: body.max }'],
  ['name-not-learned', 'src/session/live-event-sections.js', 'addPack({ src: { [en]: mine } });', ''],
  ['word-taken', 'src/session/live-event-sections.js', '(learned.has(en) || say(en) === en)', 'true'],
  ['over-shown', 'src/session/live-event-sections.js', 'if (made && (!name || e.over === true)) continue;', 'if (made && !name) continue;'],
  ['decor-always', 'src/session/live-event-sections.js', 'now >= e.startsMs && now < e.endsMs);\n  return on', 'true);\n  return on'],
  ['tree-alone-snows', 'src/world/town-season.js', 'props: FIRST.props, snow: null }', 'props: FIRST.props, snow: FIRST.snow }'],
  ['preview-drifts', 'src/data/gm-events.js', "chip: '+{pct}% Level XP',", "chip: '+{pct}% XP',"],
  ['chat-line-lost', 'src/data/server-words.js', "  'Havora {event} ended': '{event} ended.',\n", ''],
  ['long-ready-name', 'src/data/gm-events.js', "'Harvest Event'", "'Harvest: The Great Event Of Every Field And Barn'"],
  ['shared-class', 'src/shell/windows/game-master-events.js', '<li class="ge-fact"></li>', '<li class="ge-past"></li>'],
  ['refusal-as-code', 'src/shell/windows/game-master-events.js', "case 'too_many_events': return t('gmevents.too_many');", "case 'too_many_events': return r.error;"],
];

async function rules(base) {
  const u = (p) => pathToFileURL(join(base, p)).href, fails = [];
  const rule = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(id + ': threw ' + (e && e.message)); } };
  const read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r/g, '');
  const GI = await import(u('src/session/gm-intents.js')), P = await import(u('src/shell/windows/game-master-events.js')), G = await import(u('src/data/gm-events.js'));
  const LE = await import(u('src/data/live-events.js')), SW = await import(u('src/data/server-words.js')), TS = await import(u('src/world/town-season.js')), E = await import(u('src/session/live-event-sections.js'));
  const PAGE = read('src/shell/windows/game-master-events.js');

  await rule('EP-1', () => {
    const CODE = /game-master-events|game-master-lock|gm-lock|text\/gmtools|late\/gmtools|game-master-body|data\/gm-events|text\/gmevents|late\/gmevents|gm-intents/;
    for (const f of ['src/app/game-modules.js', 'src/data/text/text-table.js', 'src/app/word-tables.js']) if (CODE.test(read(f))) return f + ' names it';
    if (CODE.test(readFileSync(join(ROOT, 'play.html'), 'utf8'))) return 'play.html preloads it';
    return !/^import\b.*game-master-(body|events)|import\(\s*'[^']*game-master/m.test(read('src/shell/windows/game-master.js')) || 'the door imports it by name';
  });
  await rule('EP-2', async () => {
    const calls = [], account = { server: { rpc: async (name, a) => { calls.push([name, a]); return { ok: true, status: 200, body: { ok: true } }; } } };
    const e = { type: 'xp_bonus', pm: 1250, ground: null, starts: null, ends: iso(NOW), name: NAMES, said: SAID, decor: ['tree'] };
    await GI.gmEventCheck(account, e); await GI.gmEventMake(account, e); await GI.gmEventMake(account, e); await GI.gmEventEnd(account, 'gm_1', null); await GI.gmEvents(account);
    const [c, m, m2, s, l] = calls, sent = (a, check, k) => js(a) === js({ p_type: e.type, p_pm: e.pm, p_ground: null, p_starts: null, p_ends: e.ends, p_name: NAMES, p_said: SAID, p_decor: ['tree'], p_check: check, p_idem: k });
    if (c[0] !== 'hr_gm_event_make' || !sent(c[1], true, null)) return 'Preview sent ' + js(c);
    if (m[0] !== 'hr_gm_event_make' || !UUID.test(m[1].p_idem) || !sent(m[1], false, m[1].p_idem) || m[1].p_idem === m2[1].p_idem) return 'Schedule sent ' + js(m);
    if (s[0] !== 'hr_gm_event_end' || s[1].p_event !== 'gm_1' || s[1].p_ends !== null || !UUID.test(s[1].p_idem) || Object.keys(s[1]).length !== 3) return 'the stop sent ' + js(s);
    return (l[0] === 'hr_gm_event_list' && js(l[1]) === '{}') || 'the list asked ' + js(l);
  });
  await rule('EP-3', async () => {
    const sql = read('supabase/migrations/2060-gm-events.sql'), from = sql.indexOf('create or replace function public.hr_gm_event_words'), to = sql.indexOf('-- ── §6');
    const codes = new Set([...sql.slice(from, to).matchAll(/'error', '([a-z_]+)'/g), ...sql.slice(from, to).matchAll(/v_err := '([a-z_]+)'/g)].map((m) => m[1]));
    if (codes.size < 20) return 'HARNESS: found ' + codes.size + ' codes';
    const other = P.eventRefusal({ ok: false, error: 'zz_none' });
    for (const c of codes) {
      const w = P.eventRefusal({ ok: false, error: c, lang: 'pl-PL', part: 'said', min: 3, max: 160, with: { name: 'Probe', starts: iso(NOW), ends: iso(NOW + HOUR) } });
      if (!w || w === other || w.includes('_') || /[{}]/.test(w)) return c + ' reads ' + js(w);
    }
    const account = { server: { rpc: async () => ({ ok: true, status: 200, body: { ok: false, error: 'event_clash', with: { name: 'Christmas Event', starts: iso(NOW), ends: iso(NOW + HOUR) } } }) } };
    const w = P.eventRefusal(await GI.gmEventCheck(account, {}));
    return /Christmas Event/.test(w) || 'a clash reads ' + js(w);
  });
  await rule('EP-4', () => {
    for (const [type, w] of [['xp_bonus', LE.WORDS.made_xp], ['ground_finds', LE.WORDS.made_finds]]) for (const k of ['chip', 'soon', 'on']) if (G.SAID[type][k] !== w[k]) return type + ' ' + k + ': the preview says ' + G.SAID[type][k] + ', the plate ' + w[k];
    const lines = Object.values(SW.TOWN_LINES);
    for (const s of [G.SAID.xp_bonus.chat, G.SAID.ground_finds.chat, G.SAID.line, G.SAID.end]) if (!lines.includes(s)) return 'System never says "' + s + '"';
    return true;
  });
  for (const code of LANGS) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--in', code, '--base', base], { encoding: 'utf8', maxBuffer: 1 << 26 });
    let o; try { o = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { fails.push('EP-5: ' + code + ' answered nothing: ' + (r.stderr || r.stdout).slice(-300)); continue; }
    const name = NAMES[code], xp = { en: '+25% Level XP', 'pt-BR': '+25% de XP de Nível', 'pl-PL': '+25% XP Poziomu' }[code];
    await rule('EP-5 ' + code, () => {
      if (o.on.length !== 1 || o.on[0][0] !== xp || !o.on[0][1].startsWith(xp)) return 'the plate on now reads ' + js(o.on);
      if (o.soon.length !== 1 || o.soon[0][0] !== name || !o.soon[0][1].includes(name)) return 'the plate before it reads ' + js(o.soon);
      if (o.finds.length !== 1 || !/\+25/.test(o.finds[0][0]) || /[{}]/.test(js(o.finds).replace(/[[\]"]/g, ''))) return 'a ground\'s event reads ' + js(o.finds);
      if (code !== 'en' && /Rare Drop|Level XP|starts in|Ends in|ended/.test(js([o.on, o.soon, o.finds, o.chat]))) return 'English is left: ' + js([o.on, o.soon, o.finds, o.chat]);
      if (!o.chat[0].includes(name) || !o.chat[0].includes(xp) || o.chat[1] !== name + ': ' + SAID[code] || !o.chat[2].includes(name) || o.chat.some((c) => /Havora|UTC|[{}]/.test(c))) return 'System reads ' + js(o.chat);
      if (o.english[0] !== 'Untranslated Fair') return 'an event with no translation reads ' + js(o.english);
      return o.over === 0 || 'an event that is over is still listed';
    });
    await rule('EP-4 ' + code, () => {
      const p = o.preview;
      return (p.name === name && p.chip === o.on[0][0] && p.on.replace(/\u00a0/g, ' ') === o.on[0][1].replace(/\u00a0/g, ' ') && p.chat[0].replace(/\u00a0/g, ' ') === o.chat[0].replace(/\u00a0/g, ' ') && p.chat[1] === o.chat[1]) || 'the preview reads ' + js(p) + ', the player ' + js([o.on, o.chat]);
    });
    await rule('EP-6 ' + code, () => o.taken || 'an event named "Rare" took the word');
  }
  await rule('EP-7', () => {
    const at = (decor, now) => TS.seasonAt(NOW, E.decorOf(hero([row({ decor })], now)));
    const tree = at(['tree'], NOW), snow = at(['snow'], NOW), both = at(['tree', 'snow'], NOW);
    if (!tree || !tree.props.length || tree.snow) return 'a tree alone gives ' + js(tree && [tree.props.length, !!tree.snow]);
    if (!snow || snow.props.length || !snow.snow) return 'snow alone gives ' + js(snow && [snow.props.length, !!snow.snow]);
    if (!both || !both.props.length || !both.snow) return 'both give ' + js(both && [both.props.length, !!both.snow]);
    if (at([], NOW) || at(['tree'], NOW - 2 * HOUR) || at(['tree'], NOW + 54 * HOUR) || at(['fireworks'], NOW)) return 'a decoration stands with no event of it on';
    if (E.decorOf(hero(null)) || E.decorOf(null)) return 'no section gave a decoration';
    return TS.seasonAt(Date.UTC(2026, 11, 26), ['snow']).props.length > 0 || 'an event took the Christmas tree down';
  });
  await rule('EP-8', () => {
    const ids = new Set();
    for (const r of G.READY_EVENTS) {
      if (ids.has(r.id)) return r.id + ' twice'; ids.add(r.id);
      for (const l of LANGS) {
        const n = r.name[l], s = r.said ? r.said[l] : 'ok';
        if (!n || n !== n.trim() || n.length < 3 || n.length > 40 || /[[\]{}|<>#\\:]/.test(n)) return r.id + ' in ' + l + ' is named ' + js(n);
        if (!s || s.length > 160 || /[[\]{}|<>#\\]/.test(s)) return r.id + ' in ' + l + ' says ' + js(s);
      }
    }
    return true;
  });
  await rule('EP-9', () => {
    const made = {}, looks = new Set([...PAGE.matchAll(/\$\('\.([a-z-]+)'\)/g)].map((m) => m[1]));
    for (const m of PAGE.matchAll(/class="([^"']*)["']/g)) for (const c of m[1].split(/\s+/).filter(Boolean)) made[c] = (made[c] || 0) + 1;
    for (const m of PAGE.matchAll(/(?:pick|words)\('(ge-[a-z-]+)'/g)) made[m[1]] = (made[m[1]] || 0) + 1;
    if (looks.size < 15) return 'HARNESS: the page finds only ' + looks.size + ' classes';
    const bad = [...looks].filter((c) => made[c] !== (c === 'ge-zone' ? 2 : 1));   // the zone's line stands first; the second is words that never change
    return !bad.length || 'found by a class not one element carries: ' + bad.map((c) => c + ' x' + (made[c] || 0)).join(', ');
  });
  return fails;
}

const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
if (arg('--in')) { console.log(js(await inLanguage(arg('--base') || ROOT, arg('--in')))); process.exit(0); }
if (process.argv.includes('--rules')) { console.log(js(await rules(arg('--base')))); process.exit(0); }
if (process.argv.includes('--mutate')) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-gme-'));
  let alive = 0;
  const only = arg('--only');
  try {
    cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
    cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
    cpSync(join(ROOT, 'supabase/migrations/2060-gm-events.sql'), join(dir, 'supabase/migrations/2060-gm-events.sql'), { recursive: true });
    for (const [id, file, find, put] of MUTANTS.filter((m) => !only || m[0] === only)) {
      const p = join(dir, file), was = readFileSync(p, 'utf8'), s = was.replace(/\r/g, '');
      if (s.split(find).length !== 2) { console.error('✗ ' + id + ': anchor not found once in ' + file); alive++; continue; }
      writeFileSync(p, s.replace(find, () => put));
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--rules', '--base', dir], { encoding: 'utf8', maxBuffer: 1 << 26 });
      writeFileSync(p, was);
      let red = []; try { red = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { console.error('✗ ' + id + ' broke the harness: ' + r.stderr.slice(-200)); alive++; continue; }
      if (red.length && !/HARNESS|threw/.test(red[0])) console.log('✓ ' + id + ' goes red: ' + red[0].slice(0, 140)); else { console.error('✗ ' + id + ' ' + (red[0] || 'stayed GREEN')); alive++; }
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(alive ? 'gm-events-page --mutate: ' + alive + ' survived' : 'gm-events-page --mutate: every mutant killed');
  process.exit(alive ? 1 : 0);
}
const fails = await rules(ROOT);
for (const f of fails) console.error('✗ ' + f);
console.log(fails.length ? 'gm-events-page: ' + fails.length + ' rule(s) red' : 'gm-events-page: green');
process.exit(fails.length ? 1 : 0);
