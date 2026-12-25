#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/player-report-client.mjs — THE CLIENT HALF OF REPORTING A PLAYER (server: supabase/migrations/1326-player-reports.sql).
//
//   node tests/player-report-client.mjs            the rules
//   node tests/player-report-client.mjs --mutate   every planted defect must turn a rule RED
//
// mutant-anchors: src/social/player-report.js src/social/social-session.js src/shell/context-menu.js src/shell/windows/chat.js src/data/report-reasons.js src/session/gm-intents.js src/shell/windows/game-master-reports.js
//
// Node, no browser: a fake server link records every RPC.
//   PRC-1  the reasons the window lists are the server's own list, in both places 1326 names them
//   PRC-2  the player menu offers Report on another player's name only: never on this account, a name with no account, or a
//          Game Master; pressing it keeps who and which line for the window and sends nothing
//   PRC-3  a chat name carries its server line (id and chat or whisper) into the menu's target; a line this page made carries none
//   PRC-4  sendReport sends ONE hr_report_player with exactly the slot, the target and its hero slot, the reason, the line's kind and
//          id, the note and a fresh key: never a line's text; a reason off the list sends nothing; a refusal reads as the report's
//          words, never naming the other player
//   PRC-5  the Game Master's asks: the list, Close with a note and a key, the rename with the hero's slot and a key; the window offers
//          Rename beside Mute and Ban and holds a report the GM is part of shut
//   PRC-6  every element the Game Master window's patch finds by a class carries a class no other element of the window carries:
//          the Reports section sits first, so a shared class there took Who's playing's list and the hero's lines (seen in the
//          local-world screenshots: two reports, an empty list)
//   PRC-7  a Stop, Mute, Ban or Rename waiting on its confirm ends when another hero is looked at: the next press acts on nobody
//          else, and a confirm answered at once reaches the hero it named
//   PRC-8  Report on another player, or again on one already reported, opens an empty form (no note, no Block tick) in both drawings; a
//          chat line once sent stays sent, and a late answer leaves the next player's note alone
// ci-step: client-guards | Report a player - the menu entry, the server's own line, one intent, the Game Master's asks
// ci-run: node tests/player-report-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/player-report-client.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ME = '11111111-2222-4333-8444-555555555555';
const THEM = '66666666-7777-4888-9999-000000000000';
const LINE = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MUTANTS = [
  ['line-text-sent', 'src/social/player-report.js',
    "    p_note: n || null, p_idem: globalThis.crypto.randomUUID(),",
    "    p_note: n || null, p_idem: globalThis.crypto.randomUUID(), p_body: target.text || null,"],
  ['any-reason', 'src/social/player-report.js',
    "!Number.isInteger(slot) || !target || !REPORT_REASONS.some((r) => r.id === reason)) {",
    "!Number.isInteger(slot) || !target) {"],
  ['line-dropped', 'src/social/player-report.js',
    "    p_line_kind: target.line ? target.line.kind : null, p_line: target.line ? target.line.id : null,",
    "    p_line_kind: null, p_line: null,"],
  ['report-self', 'src/social/social-session.js',
    "      reports: { report: { when: (t) => other(t) && !!t.id, run:",
    "      reports: { report: { when: (t) => t.kind === 'player', run:"],
  ['menu-line-lost', 'src/shell/context-menu.js',
    "  const line = lineId && UUID.test(lineId) && (lineKind === 'chat' || lineKind === 'whisper') ? { kind: lineKind, id: lineId } : null;",
    "  const line = null;"],
  ['chat-no-line', 'src/shell/windows/chat.js',
    "+ lineAttrs(l) + '>' + esc(l.name) + '</button>';",
    "+ '>' + esc(l.name) + '</button>';"],
  ['reason-extra', 'src/data/report-reasons.js',
    "  Object.freeze({ id: 'other', label: 'Something else' }),",
    "  Object.freeze({ id: 'other', label: 'Something else' }),\n  Object.freeze({ id: 'rude', label: 'Rude' }),"],
  ['close-unkeyed', 'src/session/gm-intents.js',
    "{ p_report: id, p_note: note, p_idem: key() }",
    "{ p_report: id, p_note: note }"],
  ['own-open', 'src/shell/windows/game-master-reports.js',
    "'disabled', st.pending || r.own || r.status === 'closed');",
    "'disabled', st.pending || r.status === 'closed');"],
  ['form-kept', 'src/shell/windows/report-player.js',
    "f.state === 'sent' && !!r && !r.line;",
    "false;"],
  ['note-kept', 'src/shell/windows/report-player.js',
    "prop(noteIn(root), 'value', ''); prop(blockIn(root), 'checked', false);",
    ""],
  ['confirm-moves', 'src/shell/windows/game-master-players.js',
    "  st.confirm = null;   // a confirm waits on the hero it names: looking at any hero ends it\n",
    ""],
  ['shared-class', 'src/shell/windows/game-master-reports.js',
    '<ul class="gm-reports"></ul>',
    '<ul class="gm-reports gm-lines"></ul>'],
];

function fakeServer(answer) {
  const calls = [];
  return { calls, rpc: async (name, args) => { calls.push([name, args]); return { ok: true, status: 200, body: answer(name, args) }; } };
}

async function rules(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  const RR = await import(u('src/data/report-reasons.js'));
  const PR = await import(u('src/social/player-report.js'));
  const RT = await import(u('src/social/report-target.js'));
  const SS = await import(u('src/social/social-session.js'));
  const CM = await import(u('src/shell/context-menu.js'));
  const IW = await import(u('src/shell/intent-words.js'));
  const GI = await import(u('src/session/gm-intents.js'));
  const fails = [];
  const t = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(id + ': threw ' + (e && e.message)); } };

  await t('PRC-1', () => {
    const sql = readFileSync(join(base, 'supabase', 'migrations', '1326-player-reports.sql'), 'utf8');
    const ids = RR.REPORT_REASONS.map((r) => r.id);
    /* every list in the file that names a reason: the table's check and the verb's own */
    const lists = [...sql.matchAll(/\(([^()]*'harassment'[^()]*)\)/g)].map((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1])).filter((l) => l[0] === 'harassment' && l.length > 2);
    if (lists.length < 2) return 'the migration names its reasons ' + lists.length + ' times, expected the table and the verb';
    for (const l of lists) if (JSON.stringify(l) !== JSON.stringify(ids)) return 'the window lists ' + JSON.stringify(ids) + ', the server ' + JSON.stringify(l);
    return RR.REPORT_REASONS.every((r) => r.label && r.label.length <= 20 && !/[;—]/.test(r.label)) || 'a reason reads as a sentence';
  });

  /* A SocialSession's providers over a stand-in: this account, its blocks and friends. */
  const fake = { _account: { userId: ME }, blocks: { has: () => false }, friends: { read: true, isFriend: () => false, asked: () => false },
    whispers: { open: () => null }, reporting: null, changed: 0, _changed() { this.changed++; } };
  fake.isSelf = SS.SocialSession.prototype.isSelf;
  const providers = { ...SS.SocialSession.prototype.menuProviders.call(fake) };
  const ids = (tg) => CM.entriesFor(tg, providers).map((e) => e.id);
  await t('PRC-2', async () => {
    const other = { kind: 'player', id: THEM, name: 'Kell', slot: 1, line: { kind: 'chat', id: LINE } };
    if (!ids(other).includes('report')) return 'no Report on another player: ' + JSON.stringify(ids(other));
    for (const [why, tg] of [['this account', { kind: 'player', id: ME, name: 'Wren', slot: 0 }], ['no account', { kind: 'player', id: null, name: 'Kell', slot: null }],
      ['a Game Master', { kind: 'player', id: THEM, name: 'Game Master', slot: 0, gm: true }]]) {
      if (ids(tg).includes('report')) return 'Report offered on ' + why;
    }
    const opened = [];
    const e = CM.entriesFor(other, providers).find((x) => x.id === 'report');
    await e.run(other, { open: (w) => opened.push(w) });
    const r = fake.reporting;
    return (opened.join() === 'report-player' && r && r.id === THEM && r.slot === 1 && r.name === 'Kell' && r.line && r.line.id === LINE && r.line.kind === 'chat')
      || 'the press kept ' + JSON.stringify(r) + ' and opened ' + JSON.stringify(opened);
  });

  await t('PRC-3', () => {
    const el = (attrs) => ({ closest: () => ({ getAttribute: (k) => (k in attrs ? attrs[k] : null), hasAttribute: (k) => k in attrs }) });
    const named = { 'data-hs-player': '', 'data-hs-player-id': THEM, 'data-hs-player-name': 'Kell', 'data-hs-player-slot': '1' };
    const w = CM.playerTargetOf(el({ ...named, 'data-hs-line': LINE, 'data-hs-line-kind': 'whisper' }));
    if (!w || !w.line || w.line.id !== LINE || w.line.kind !== 'whisper') return 'a whisper name carried ' + JSON.stringify(w);
    const bad = CM.playerTargetOf(el({ ...named, 'data-hs-line': 'local-3', 'data-hs-line-kind': 'chat' }));
    if (!bad || bad.line !== null) return 'a line with no server id carried ' + JSON.stringify(bad);
    const chat = readFileSync(join(base, 'src/shell/windows/chat.js'), 'utf8').replace(/\r/g, '');
    return (/\+ lineAttrs\(l\) \+ '>' \+ esc\(l\.name\) \+ '<\/button>';/.test(chat) && /const lineAttrs = \(l\) => \(typeof l\.id === 'string' && LINE_ID\.test\(l\.id\) && l\.fromId/.test(chat))
      || 'the chat name button does not carry its server line';
  });

  await t('PRC-4', async () => {
    const srv = fakeServer(() => ({ ok: true }));
    const account = { server: srv };
    const target = RT.reportTargetOf({ kind: 'player', id: THEM, name: 'Kell', slot: 1, line: { kind: 'whisper', id: LINE }, text: 'the words on screen' });
    target.text = 'the words on screen';
    let r = await PR.sendReport(account, 0, target, 'nonsense', 'x');
    if (r.ok !== false || srv.calls.length) return 'a reason off the list reached the server: ' + JSON.stringify(srv.calls);
    r = await PR.sendReport(account, 0, target, 'harassment', '  keeps   at it ');
    if (!r || r.ok !== true || srv.calls.length !== 1 || srv.calls[0][0] !== 'hr_report_player') return 'sendReport answered ' + JSON.stringify(r) + ' after ' + JSON.stringify(srv.calls);
    const a = srv.calls[0][1];
    const keys = ['p_idem', 'p_line', 'p_line_kind', 'p_note', 'p_reason', 'p_slot', 'p_target', 'p_target_slot'];
    if (JSON.stringify(Object.keys(a).sort()) !== JSON.stringify(keys) || a.p_slot !== 0 || a.p_target !== THEM || a.p_target_slot !== 1 || a.p_reason !== 'harassment'
      || a.p_line_kind !== 'whisper' || a.p_line !== LINE || a.p_note !== 'keeps at it' || !UUID.test(a.p_idem)) return 'sent ' + JSON.stringify(a);
    if (JSON.stringify(a).includes('words on screen')) return 'the line\'s text was sent';
    const no = await PR.sendReport({ server: fakeServer(() => ({ ok: false, error: 'no_player' })) }, 0, target, 'spam', '');
    const words = IW.refusalText(no);
    if (no.verb !== 'report_player' || words !== 'Can\'t report that' || /Kell/.test(words)) return 'a refusal reads ' + JSON.stringify(words) + ' from ' + JSON.stringify(no);
    const cap = IW.refusalText(await PR.sendReport({ server: fakeServer(() => ({ ok: false, error: 'day_limit', per_day: 10 })) }, 0, target, 'spam', ''));
    return cap === 'Report limit reached for today' || 'the cap reads ' + JSON.stringify(cap);
  });

  await t('PRC-5', async () => {
    const srv = fakeServer((name) => (name === 'hr_gm_reports' ? { ok: true, open: 1, reports: [] } : { ok: true }));
    const account = { server: srv };
    await GI.gmReports(account, true);
    await GI.gmReportClose(account, 7, 'warned');
    await GI.gmRename(account, THEM, 2, 'offensive name');
    const [l, c, n] = srv.calls;
    if (!l || l[0] !== 'hr_gm_reports' || l[1].p_open !== true) return 'the list asked ' + JSON.stringify(l);
    if (!c || c[0] !== 'hr_gm_report_close' || c[1].p_report !== 7 || c[1].p_note !== 'warned' || !UUID.test(c[1].p_idem || '')) return 'Close asked ' + JSON.stringify(c);
    if (!n || n[0] !== 'hr_gm_rename' || n[1].p_target !== THEM || n[1].p_slot !== 2 || n[1].p_reason !== 'offensive name' || !UUID.test(n[1].p_idem || '')) return 'the rename asked ' + JSON.stringify(n);
    const page = (f) => readFileSync(join(base, 'src/shell/windows/' + f), 'utf8').replace(/\r/g, ''), body = page('game-master-reports.js'), players = page('game-master-players.js');
    if (!/act\('gm-rename', 'gmtools\.pl_rename'\)/.test(players) || !/'gm-rename': \(n\) => \(\{ ask:/.test(players)) return 'the window offers no Rename that asks first';
    return /prop\(root\.querySelector\('\[data-hs-act="' \+ a \+ '"\]'\), 'disabled', st\.pending \|\| r\.own \|\| r\.status === 'closed'\);/.test(body)
      || 'a report the GM is part of is not held shut';
  });
  await t('PRC-6', () => {
    const body = readFileSync(join(base, 'src/shell/windows/game-master-reports.js'), 'utf8').replace(/\r/g, '');
    const count = {};
    for (const m of body.matchAll(/class="([^"]*)"/g)) for (const c of m[1].split(/\s+/).filter(Boolean)) count[c] = (count[c] || 0) + 1;
    const found = [...new Set([...body.matchAll(/root\.querySelector(?:All)?\('\.([a-z0-9-]+)'\)/g)].map((m) => m[1]))];
    if (found.length < 10) return 'HARNESS: the patch finds only ' + found.length + ' classes';
    const shared = found.filter((c) => count[c] !== 1).map((c) => c + ' x' + (count[c] || 0));
    return !shared.length || 'the patch finds these by a class more than one element carries: ' + shared.join(', ');
  });
  await t('PRC-7', async () => {
    const GM = await import(u('src/shell/windows/game-master-players.js'));
    const HERO = { A: { id: 'A', slot: 0, name: 'Aldric', level: 5 }, B: { id: 'B', slot: 1, name: 'Brann', level: 9 } };
    /* one stand-in element answers for every element of the page: only what is sent is judged. '60' is the mute's length and the name typed */
    const node = { value: '60', checked: false, firstChild: {}, children: [], style: {}, isConnected: true, textContent: '',
      classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, getAttribute: () => null, setAttribute() {}, removeAttribute() {}, hasAttribute: () => false,
      append() {}, appendChild() {}, insertBefore() {}, remove() {}, querySelectorAll: () => [], querySelector: () => node };
    for (const k of ['content', 'firstElementChild', 'lastChild']) node[k] = node;
    const press = async (ctx, act, id) => {
      GM.actPlayers(ctx, node, act, { type: 'click' }, { getAttribute: (k) => (k === 'data-id' ? id : String(HERO[id].slot)) });
      await new Promise((r) => setTimeout(r, 5));
    };
    for (const [act, rpc] of [['gm-stop', 'hr_gm_stop'], ['gm-mute', 'hr_gm_mute'], ['gm-ban', 'hr_gm_ban'], ['gm-rename', 'hr_gm_rename']]) {
      for (const moved of ['', 'gm-pick', 'gm-look']) {
        const srv = fakeServer((name, a) => (name === 'hr_gm_hero' ? { ok: true, hero: HERO[a.p_target] || HERO.B }
          : name === 'hr_gm_account' ? { ok: true, account: { id: a.p_target, heroes: [HERO[a.p_target]] } } : { ok: true, jobs: [], heroes: [] }));
        const ctx = { account: { server: srv, userId: 'me' }, doc: { createElement: () => node },
          character: { edgeIntent: async (verb, a) => { srv.calls.push(['hr_' + verb, { p_target: a.gm.target }]); return { ok: true, body: { ok: true } }; } } };
        await press(ctx, 'gm-pick', 'A');
        await press(ctx, act);
        if (moved) await press(ctx, moved, 'B');
        await press(ctx, 'gm-yes');
        const hit = srv.calls.filter(([n]) => n === rpc).map(([, a]) => a.p_target).join();
        if (hit !== (moved ? '' : 'A')) return act + (moved ? ' asked on Aldric, then Brann looked at by ' + moved : ' asked and answered on Aldric') + ': reached ' + JSON.stringify(hit);
      }
    }
    return true;
  });
  await t('PRC-8', async () => {
    const RP = await import(u('src/shell/windows/report-player.js')), NEW = await import(u('src/shell/windows/small-iron/report.js'));
    /* one stand-in per selector, in both drawings */
    const stage = () => {
      const at = {};
      const node = () => { const a = {}; return { a, value: '', checked: false, textContent: '', innerHTML: '', isConnected: true, classList: { toggle() {}, contains: () => false },
        getAttribute: (k) => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = v; }, removeAttribute: (k) => { delete a[k]; }, hasAttribute: (k) => k in a, contains: () => false }; };
      const find = (s) => { const k = /note/.test(s) && /rp/.test(s) ? 'note' : /block-on/.test(s) ? 'block' : s; if (s === '.sm-host') return null; return at[k] || (at[k] = Object.assign(node(), { querySelector: find, querySelectorAll: () => [] })); };
      const body = Object.assign(node(), { querySelector: find, querySelectorAll: () => [] });
      return { body, host: { firstChild: body, querySelector: find }, find };
    };
    const target = (id, line = null) => RT.reportTargetOf({ kind: 'player', id, name: 'Kell', slot: 1, line });
    const play = () => {
      let hold = null;
      const srv = fakeServer((name) => (name === 'hr_report_player' ? (hold ? hold.then(() => ({ ok: true })) : { ok: true }) : { ok: false }));
      const social = { reporting: null, blocks: { has: () => false, set: async () => ({ ok: true }) }, chat: { lines: () => [] }, whispers: { lines: () => [] } };
      const ctx = { doc: null, account: { server: srv, social }, character: { slot: 0 } };
      const s = stage();
      const press = (id, line) => { social.reporting = target(id, line); RP.renderReportPlayer.patch(s.body, ctx); };
      const state = () => s.find('.rpp').getAttribute('data-state');
      const fill = () => { RP.renderReportPlayer.act(ctx, s.body, 'report-reason', { type: 'change' }, { value: 'spam' }); s.find('note').value = 'at it again'; s.find('block').checked = true; };
      const send = () => RP.renderReportPlayer.act(ctx, s.body, 'report-send', { type: 'click' }, null);
      const wait = () => new Promise((r) => setTimeout(r, 10));
      return { s, press, state, fill, send, wait, hold: (p) => { hold = p; } };
    };
    const w = play();
    w.press(THEM); w.fill(); w.press(ME);
    if (w.s.find('note').value || w.s.find('block').checked) return 'the note and the Block tick for one player stayed for the next';
    w.fill(); w.send(); await w.wait();
    if (w.state() !== 'sent') return 'HARNESS: the report reads ' + w.state();
    w.press(ME);
    if (w.state() !== 'edit' || w.s.find('block').checked) return 'a second report on the same player opens ' + w.state();
    w.press(ME, { kind: 'chat', id: LINE }); w.fill(); w.send(); await w.wait(); w.press(ME, { kind: 'chat', id: LINE });
    if (w.state() !== 'sent') return 'a chat line reported twice opens ' + w.state();
    let open; w.hold(new Promise((r) => { open = r; }));
    w.press(THEM); w.fill(); w.send(); w.press(ME); w.fill(); open(); await w.wait();
    if (w.s.find('note').value !== 'at it again') return 'a report answered late emptied the next player\'s note';
    /* the new drawing empties by the form's own number, not by the player */
    const s = stage(), draw = (n) => NEW.patchReport(s.host, { doc: { querySelectorAll: () => [] }, account: { server: fakeServer(() => ({ ok: false })) }, character: {} },
      { social: { blocks: { has: () => false }, inspected: null, chat: { lines: () => [] } }, r: target(THEM), f: { key: 'same', n, reason: null, state: 'edit', said: '', seen: null } }, () => {});
    draw(1); s.find('note').value = 'x'; s.find('block').checked = true; draw(1);
    if (s.find('note').value !== 'x') return 'the new drawing empties a note while it is written';
    draw(2);
    return (!s.find('note').value && !s.find('block').checked) || 'the new drawing keeps the last report\'s note';
  });
  return fails;
}

const argv = process.argv.slice(2);
if (argv.includes('--mutate')) {
  let slipped = 0;
  for (const [id, file, from, to] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-report-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      mkdirSync(join(dir, 'supabase', 'migrations'), { recursive: true });
      cpSync(join(ROOT, 'supabase', 'migrations', '1326-player-reports.sql'), join(dir, 'supabase', 'migrations', '1326-player-reports.sql'));
      const p = join(dir, file);
      const src = readFileSync(p, 'utf8').replace(/\r/g, '');
      if (src.split(from).length !== 2) { console.log(`  STALE   ${id}: the anchor is not in ${file} exactly once`); slipped++; continue; }
      writeFileSync(p, src.replace(from, to));
      const f = await rules(dir);
      if (f.length) console.log(`  CAUGHT  ${id}: ${f[0]}`); else { slipped++; console.log(`  SLIPPED ${id}`); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(slipped ? `player-report-client --mutate: ${slipped} SLIPPED` : `player-report-client --mutate: all ${MUTANTS.length} caught`);
  process.exit(slipped ? 1 : 0);
}
const fails = await rules(ROOT);
if (fails.length) { console.log('player-report-client: RED\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('player-report-client: PRC-1..PRC-8 green (the server\'s reasons, Report on others only, the line id carried, one intent with no text, the Game Master\'s asks, one class per patched element, a confirm bound to its hero, a fresh form a report)');
process.exit(0);
