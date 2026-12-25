#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-notices-page.mjs — ANNOUNCE'S CLIENT: what every player reads of a notice, and the Game Master's page (server: tests/gm-notices.mjs; played:
// gm-notices-world.mjs).
//
//   node tests/gm-notices-page.mjs            the rules
//   node tests/gm-notices-page.mjs --mutate   every planted defect must turn a rule RED
//
// mutant-anchors: src/session/gm-intents.js src/session/notice-sections.js src/shell/notice-watch.js src/shell/notice-bar.js src/data/server-words.js src/social/chat-lines.js src/shell/windows/game-master-announce.js src/data/gm-notices.js
//
// Node, no browser.
//   NP-1  no player's page loads the Announce page; the bar's code, words and sheet are named by no preload
//   NP-2  the asks: Preview checks (p_check true, no key), Send sends the same notice with a fresh key each, a move and an end say which; nothing else
//   NP-3  every refusal the server can answer has words of its own, never a code
//   NP-4  a shutdown says how long is left, the reader's own time and its length; seconds in its last five minutes; then when it is back, and Soon past that
//   NP-5  a malformed row, an over notice and a called-off shutdown beside a newer one are not shown
//   NP-6  a closed one stays closed through every envelope, and comes back when it is moved and at an hour, a quarter, five minutes, one and its start
//   NP-7  System's lines read as a length, in every language, and are marked so a hero in town reads its state again: once, and not when it already knows
//   NP-8  the Discord texts say "I", never "we", hold {time}, and pass the server's rules; a post is shown with no timestamp left in it
//   NP-9  every element the page finds by a class carries one no other element of it carries
// ci-step: client-guards | Announce - its asks, the countdown, a closed notice, System's lines in three languages, and no player's page loads the page
// ci-run: node tests/gm-notices-page.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-notices-page.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIN = 60000, HOUR = 60 * MIN, NOW = Date.UTC(2027, 2, 3, 12), js = JSON.stringify, iso = (ms) => new Date(ms).toISOString(), flat = (s) => String(s).replace(/\u00a0/g, ' ');
const row = (o = {}) => ({ id: 7, kind: 'shutdown', state: 'on', words: { en: 'New update.', 'pl-PL': 'Nowa aktualizacja.' }, starts: iso(NOW + 42 * MIN), until: iso(NOW + 62 * MIN), changed: iso(NOW - MIN), ...o });
const hero = (list, now = NOW) => ({ read: (k) => (k === 'notices' ? list : null), serverNow: () => now });

const MUTANTS = [
  ['checks-write', 'src/session/gm-intents.js', "hr_gm_notice_send', noticeArgs(n, true)", "hr_gm_notice_send', noticeArgs(n, false)"],
  ['one-key', 'src/session/gm-intents.js', 'p_check: check, p_idem: check ? null : key() });\nexport const gmNotices', "p_check: check, p_idem: check ? null : '00000000-0000-4000-8000-000000000001' });\nexport const gmNotices"],
  ['no-seconds', 'src/shell/notice-bar.js', 'left < FINE_MS ? count(left) : timeLeft(left)', 'timeLeft(left)'],
  ['back-never-soon', 'src/shell/notice-bar.js', "back > 0 ? t('notices.about', { time: timeLeft(back) }) : t('notices.soon')", "t('notices.about', { time: timeLeft(back) })"],
  ['called-off-stays', 'src/session/notice-sections.js', "n.kind !== 'shutdown' || n.id === last", 'true'],
  ['closed-for-good', 'src/shell/notice-watch.js', "MARKS.filter((m) => left <= m).pop() || 'far'", "'far'"],
  ['closed-by-envelope', 'src/shell/notice-watch.js', 'return [n.kind + n.id, n.state,', 'return [Math.random(), n.state,'],
  ['over-shown', 'src/shell/notice-watch.js', "n.kind === 'shutdown' || nowMs < n.untilMs", 'true'],
  ['line-lost', 'src/data/server-words.js', "  'Havora server shutdown: {when}': 'Server shutdown in {left}.',\n", ''],
  ['town-loose', 'src/social/chat-lines.js', '/^(?:server shutdown(?:: | moved: | canceled$)|server online$|announcement: )/', '/^(?:server (?:shutdown|online)|announcement: )/'],
  ['town-deaf', 'src/social/chat-lines.js', "ANNOUNCED.test(body) ? {", 'false ? {'],
  ['reads-each-line', 'src/shell/notice-watch.js', 'if (known || l.at < born - 60000 || reread) continue;', 'if (reread) continue;'],
  ['refusal-as-code', 'src/shell/windows/game-master-announce.js', "case 'post_marks': return t('gmtools.an_no_marks');", "case 'post_marks': return r.error;"],
  ['we-voice', 'src/data/gm-notices.js', "Heads up, I\\'m taking", 'Heads up, we are taking'],
  ['shared-class', 'src/shell/windows/game-master-announce.js', 'class="ge-past gn-past"', 'class="ge-past gn-up"'],
];

async function rules(base) {
  const u = (p) => pathToFileURL(join(base, p)).href, fails = [], read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r/g, '');
  const rule = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(id + ': threw ' + (e && e.message)); } };
  const GI = await import(u('src/session/gm-intents.js')), S = await import(u('src/session/notice-sections.js')), B = await import(u('src/shell/notice-bar.js')), W = await import(u('src/shell/notice-watch.js'));
  const P = await import(u('src/shell/windows/game-master-announce.js')), D = await import(u('src/data/gm-notices.js')), SW = await import(u('src/data/server-words.js')), C = await import(u('src/social/chat-lines.js')), F = await import(u('src/render/format.js'));
  const facts = (o, now) => B.noticeView(S.noticeOf(row(o)), now).facts.map((f) => flat(f[1]));

  await rule('NP-1', () => {
    for (const f of ['src/app/game-modules.js', 'src/data/text/text-table.js', 'src/app/word-tables.js', 'play.html']) {
      const text = f === 'play.html' ? readFileSync(join(ROOT, f), 'utf8') : read(f), m = /game-master-announce|gm-notices|notice-bar|notice-watch|text\/(late\/)?notices/.exec(text);
      if (m) return f + ' names ' + m[0];
    }
    return true;
  });
  await rule('NP-2', async () => {
    const calls = [], account = { server: { rpc: async (name, a) => { calls.push([name, a]); return { ok: true, status: 200, body: { ok: true } }; } } };
    const n = { kind: 'shutdown', words: { en: 'New update.' }, starts: iso(NOW), minutes: 20, game: true, discord: 'Down {time}' };
    await GI.gmNoticeCheck(account, n); await GI.gmNoticeSend(account, n); await GI.gmNoticeSend(account, n); await GI.gmNoticeMove(account, 7, iso(NOW), 30); await GI.gmNoticeEnd(account, 7); await GI.gmNotices(account);
    const [c, s, s2, m, e, l] = calls, args = (check, k) => js({ p_kind: 'shutdown', p_words: n.words, p_starts: n.starts, p_minutes: 20, p_game: true, p_discord: n.discord, p_check: check, p_idem: k });
    if (c[0] !== 'hr_gm_notice_send' || js(c[1]) !== args(true, null)) return 'Preview sent ' + js(c);
    if (s[0] !== 'hr_gm_notice_send' || !UUID.test(s[1].p_idem) || js(s[1]) !== args(false, s[1].p_idem) || s[1].p_idem === s2[1].p_idem) return 'Send sent ' + js([s, s2]);
    if (m[0] !== 'hr_gm_notice_move' || js(m[1]) !== js({ p_id: 7, p_starts: iso(NOW), p_minutes: 30, p_idem: m[1].p_idem }) || !UUID.test(m[1].p_idem)) return 'a move sent ' + js(m);
    if (e[0] !== 'hr_gm_notice_end' || js(e[1]) !== js({ p_id: 7, p_idem: e[1].p_idem }) || !UUID.test(e[1].p_idem)) return 'an end sent ' + js(e);
    return (l[0] === 'hr_gm_notice_list' && js(l[1]) === '{}' && calls.length === 6) || 'the list asked ' + js(l);
  });
  await rule('NP-3', () => {
    const sql = read('supabase/migrations/2071-gm-notices.sql'), part = sql.slice(sql.indexOf('-- ── §5'), sql.indexOf('-- ── §6'));
    const codes = new Set([...part.matchAll(/"error":"([a-z_]+)"/g), ...part.matchAll(/'error', '([a-z_]+)'/g), ...part.matchAll(/then '([a-z]+_[a-z_]+)'/g)].map((m) => m[1]).concat(['words_long', 'bad_marks', 'bad_words', 'blocked_words']));
    codes.delete('notice_check');
    if (codes.size < 18) return 'HARNESS: found ' + codes.size + ' codes: ' + [...codes];
    const other = P.noticeRefusal({ ok: false, error: 'zz_none' });
    for (const c of codes) { const w = P.noticeRefusal({ ok: false, error: c, lang: 'pl-PL', min: 3, max: 160 }); if (!w || (w === other && c !== 'bad_idem' && c !== 'bad_notice') || w.includes('_') || /\{(?!time|length)/.test(w)) return c + ' reads ' + js(w); }
    return true;
  });
  await rule('NP-4', () => {
    const far = facts({}, NOW), fine = facts({}, NOW + 38 * MIN + 1000), under = facts({}, NOW + 45 * MIN), late = facts({}, NOW + 70 * MIN);
    if (far[0] !== '42m' || far[1] !== flat(F.localWhen(NOW + 42 * MIN, NOW)) || far[2] !== 'About 20m') return '42 minutes before it reads ' + js(far);
    if (fine[0] !== '3:59') return 'four minutes before it reads ' + js(fine);
    if (js(under) !== '["About 17m"]') return 'under way it reads ' + js(under);
    if (js(late) !== '["Soon"]') return 'past its time it reads ' + js(late);
    const off = B.noticeView(S.noticeOf(row({ state: 'canceled' })), NOW), on = B.noticeView(S.noticeOf(row({ state: 'over' })), NOW);
    return (off.title === 'Shutdown Canceled' && on.title === 'Server Online' && !off.facts.length) || 'its end reads ' + js([off, on]);
  });
  await rule('NP-5', () => {
    const bad = [null, 3, {}, row({ id: 'x' }), row({ starts: 'soon' }), row({ until: iso(NOW) }), row({ kind: 'party' }), row({ kind: 'notice', words: {} }), row({ state: 'maybe' })];
    if (bad.some((b) => S.noticeOf(b) !== null)) return 'a malformed row is shown: ' + js(bad.find((b) => S.noticeOf(b) !== null));
    if (S.noticesOf(hero(null)).length || S.noticesOf(null).length) return 'nothing announced shows something';
    if (js(S.noticesOf(hero([row({ id: 9 }), row({ id: 8, state: 'canceled' })])).map((n) => n.id)) !== '[9]') return 'a called-off shutdown stands beside the next';
    const over = S.noticeOf(row({ kind: 'notice', starts: iso(NOW - HOUR), until: iso(NOW - MIN) }));
    return !W.stillUp(over, NOW) && W.stillUp(S.noticeOf(row()), NOW + 5 * HOUR) ? true : 'a notice past its end is still up';
  });
  await rule('NP-6', () => {
    const k = (left, o) => W.closedKey(S.noticeOf(row(o)), NOW + (42 - left) * MIN), marks = [120, 90, 60, 59, 16, 15, 6, 5, 2, 1, 0, -5].map((m) => k(m));
    const fresh = marks.filter((m, i) => i === 0 || m !== marks[i - 1]).length;
    if (k(42) !== k(42) || k(42) !== k(41)) return 'the next envelope brings a closed one back';
    if (fresh !== 6) return 'a closed shutdown is said again ' + (fresh - 1) + ' times, not 5';
    return k(42, { changed: iso(NOW) }) !== k(42) || 'a moved shutdown stays closed';
  });
  await rule('NP-7', async () => {
    const line = (body, at = NOW) => C.lineOf({ id: '00000000-0000-4000-8000-000000000001', channel: 'system', body, from_name: 'Havora', from_id: null, created_at: iso(at) }), text = (l, now) => flat(C.partsAt(l, now).map((p) => p.text).join(''));
    const said = [['server shutdown: Wednesday 03 March at 12:42 UTC', 'Server shutdown in 42m.', 'shutdown'], ['server shutdown moved: Wednesday 03 March at 14:00 UTC', 'Server shutdown moved. It starts in 2h.', 'change'], ['server shutdown canceled', 'Server shutdown canceled.', 'change'],
      ['server online', 'The server is back online.', 'change'], ['announcement: Hello there.', 'Announcement: Hello there.', 'change']];
    for (const [body, want, mark] of said) { const l = line(body); if (!l || text(l, NOW) !== want || l.announced !== mark) return body + ' reads ' + js([l && text(l, NOW), l && l.announced]); }
    for (const body of ['server shutdown found a Rare Oak Bow', 'server online is Level 30', 'server shutdown canceled the hunt']) { const l = line(body); if (l && l.announced) return 'a hero\'s line, "' + body + '", is taken for an announcement'; }
    if (text(line(said[0][0]), NOW + 2 * HOUR) !== 'Server shutdown announced.') return 'an hour on it reads ' + text(line(said[0][0]), NOW + 2 * HOUR);
    for (const code of ['pt-BR', 'pl-PL']) { const own = (await import(u('src/data/text/' + code + '/pack.js'))).PACK.src; for (const w of [...Object.entries(SW.TOWN_LINES), ...Object.entries(SW.PAST_LINES)].filter(([k]) => /server|announcement/.test(k)).map(([, v]) => v)) if (!own[w] || own[w] === w) return code + ' has no words for "' + w + '"'; }
    /* a hero in town: one read a line, none for what it already shows */
    const reads = async (list, lines) => {
      let n = 0, hear = null; const timers = [], cs = { ...hero(list), subscribe: () => () => {}, load: async () => { n++; return true; } };
      const win = { document: null, setInterval: () => 0, clearInterval() {}, clearTimeout() {}, setTimeout: (f) => { timers.push(f); return 1; } };
      const watch = W.mountNoticeWatch(win, { viewed: 0, character: () => cs, subscribe: () => () => {}, social: { chat: { lines: () => lines, subscribe: (f) => { hear = f; return () => {}; } } } });
      hear(); hear(); while (timers.length) timers.shift()(); hear(); while (timers.length) timers.shift()();
      watch.destroy(); return n;
    };
    const l = { ...line(said[0][0], Date.now()) }, far = [row({ starts: iso(NOW + HOUR), until: iso(NOW + 2 * HOUR) })];
    const got = [await reads(null, [l]), await reads(null, [{ ...l, at: Date.now() - HOUR }]), await reads(null, [{ ...l, announced: undefined }])];
    if (js(got) !== '[1,0,0]') return 'a new line, an old one and any other line were read again ' + js(got) + ' times';
    return far.length === 1;
  });
  await rule('NP-8', () => {
    const d = D.DISCORD_TEXTS.shutdown;
    if (/\b(we|we're|our|us)\b/i.test(d) || !/\bI\b/.test(d)) return 'the owner\'s post says ' + js(d);
    if (!d.includes('{time}') || /[@<>]|https?:/.test(d) || d.length > 1500) return 'the server would refuse ' + js(d);
    const r = flat(P.postRead('Down <t:' + (NOW + HOUR) / 1000 + ':f> (<t:' + (NOW + HOUR) / 1000 + ':R>).', NOW));
    if (/<t:/.test(r) || !r.includes('(1h)')) return 'a post is shown as ' + js(r);
    for (const w of D.READY_NOTICES) for (const c of ['en', 'pt-BR', 'pl-PL']) if (!w.words[c] || w.words[c].length < 3 || w.words[c].length > 160 || /[[\]{}|<>#\\]/.test(w.words[c])) return w.id + ' in ' + c + ': ' + w.words[c];
    return true;
  });
  await rule('NP-9', () => {
    const page = read('src/shell/windows/game-master-announce.js'), built = page.slice(page.indexOf('const field'), page.indexOf('/* ── What a row')) + page.slice(page.indexOf("rows($('.gn-up')"), page.indexOf('patch: (li, n)'));
    for (const c of new Set([...page.matchAll(/\$\('\.(gn-[a-z-]+)'\)|q\('\.(gn-[a-z-]+)'\)/g)].map((m) => m[1] || m[2]))) {
      const times = [...built.matchAll(new RegExp('(?:class="|[\' ]|pick\\(\'|when\\(\')' + c + '(?=[" \'])', 'g'))].length;
      if (times !== 1) return c + ' is on ' + times + ' elements';
    }
    return true;
  });
  return fails;
}

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(ROOT);
    for (const f of fails) console.error('✗ ' + f);
    console.log(fails.length ? 'gm-notices-page: ' + fails.length + ' rule(s) red' : 'gm-notices-page: every rule green');
    process.exit(fails.length ? 1 : 0);
  }
  let red = 0;
  for (const [id, file, find, put] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'gm-notices-page-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true }); cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
      cpSync(join(ROOT, 'supabase/migrations/2071-gm-notices.sql'), join(dir, 'supabase/migrations/2071-gm-notices.sql'));
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r/g, '');
      if (!text.includes(find)) { console.error('✗ mutant ' + id + ': anchor not found in ' + file); red++; continue; }
      writeFileSync(join(dir, file), text.replace(find, () => put));
      const fails = await rules(dir);
      if (!fails.length) { console.error('✗ mutant ' + id + ' stayed green'); red++; } else console.log('✓ ' + id + ' goes red: ' + fails[0].slice(0, 140));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(red ? 'gm-notices-page --mutate: ' + red + ' survived' : 'gm-notices-page --mutate: every mutant killed');
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
