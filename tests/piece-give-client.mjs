#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/piece-give-client.mjs — THE BROWSER'S HALF OF GIVING A RARE: IT READS WHO THE SERVER SAYS MAY HAVE IT, ASKS BEFORE IT GIVES, SENDS ONLY
// IDS, AND TELLS THE RECEIVER ONCE (lane/k9778z-give, backend-architect, 2026-12-14; 1267-piece-give.sql).
//
//   node tests/piece-give-client.mjs            the rules
//   node tests/piece-give-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Give a Rare in the browser - the section's heroes, the press asks then gives, ids only, the gift said once
// ci-run: node tests/piece-give-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/piece-give-client.mjs --mutate
//
// mutant-anchors: src/session/piece-sections.js src/session/piece-intents.js src/shell/windows/inventory/piece-give.js src/shell/piece-words.js src/shell/windows/inventory/doll.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   PG-C1 THE READERS (src/session/piece-sections.js): a piece's `give` reads its deadline and each hero the server names (a malformed
//         one dropped; none left reads no give at all), `given` reads who gave it and when, the section's gives left read as sent and a
//         section that sends none reads 0 (no press is on); a piece the server names nobody for reads no give
//   PG-C2 THE PRESS (src/shell/windows/inventory/piece-give.js, doll.js pieceFitHtml): a free Rare's row holds the presses' place; one
//         "Give to <name>" a hero the section names whose account is on the friend list the server sent (src/social/friends.js), none
//         for a seated stranger, none while that list is unread, none for a piece the section names nobody for; once asked it reads
//         "Give to <name>?"; off while an answer is out, and off saying why once the day's gives are spent
//   PG-C3 ONE INTENT, ONLY TO A HERO THE SERVER NAMED (piece-give.js actGive, piece-intents.js givePiece): the first press asks and sends
//         nothing; the second sends ONE hr_piece_give with the slot, the piece's id, the hero's account and slot and a fresh key, nothing
//         else; a press naming a hero the section does not list, or one of an account off the friend list, sends nothing; nothing is
//         sent with the day's gives spent; a malformed
//         hero is never sent; an ok answer IS the character (rule 11); a refusal re-reads once
//   PG-C4 THE GIFT IS NEWS ONCE (src/shell/piece-words.js pieceNewsOf): a piece a friend just gave this hero raises one `rare` line
//         naming the giver, never for another hero's, never twice, never once it is old; it is never said as this hero's find
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', C = '33333333-3333-4333-8333-333333333333';
const FRIEND = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', STRANGER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
/* the account's friend list as src/social/friends.js holds it (hr_social_state): FRIEND only; `read` false until the server answered */
const SOCIAL = (read = true) => ({ friends: { read, isFriend: (id) => id === FRIEND } });
const NOW = 1_800_000_000_000;
const row = (id, o) => Object.assign({ id, base: 'steel_platebody', slot: 'body', rarity: 'rare', traits: [{ id: 'first_rank', rank: 1 }], signature: null, il: 60,
  ground: 'muster_barrows', depth: 3, found_by: 0, session: 's1', at_ms: NOW - 60000, worn: null, escrow: null, sell: 26184, give: null, given: null }, o);
const GIVE = { until_ms: NOW + 47 * 3600000, to: [{ user: FRIEND, slot: 1, name: 'Wenna' }, { user: 'not-a-uuid', slot: 0, name: 'X' }, { user: OTHER, slot: 9, name: 'Y' },
  { user: STRANGER, slot: 0, name: 'Hob' }] };
const SECTION = {
  pieces: [
    row(A, { give: GIVE }),                                                                      // this account's find, one friend's hero may have it
    row(B, { give: { until_ms: NOW, to: [{ user: 'nope', slot: 0, name: 'Z' }] } }),             // names nobody well-formed
    row(C, { session: 'theirs', found_by: 0, at_ms: NOW - 120000, given: { by: 'Bram', at_ms: NOW - 30000 } }),   // a friend gave it to hero 0
  ],
  sell_left: 20, give_left: 2,
};
const csOf = (data, slot = 0) => ({ slot, status: 'ready', read: (k) => data[k], record: { residue: {} } });

/* A DOM small enough for one row's presses (render/paint.js rows/text/attr/cls/prop and element()'s template) */
function fakeEl(tag, attrs = {}) {
  const cl = new Set();
  const el = { tag, attrs: { ...attrs }, kids: [], parent: null, textContent: '', disabled: false,
    getAttribute: (k) => (Object.hasOwn(el.attrs, k) ? el.attrs[k] : null), setAttribute: (k, v) => { el.attrs[k] = String(v); },
    removeAttribute: (k) => { delete el.attrs[k]; }, hasAttribute: (k) => Object.hasOwn(el.attrs, k),
    classList: { contains: (c) => cl.has(c), toggle: (c, on) => (on ? cl.add(c) : cl.delete(c)) },
    get firstElementChild() { return el.kids[0] || null; },
    get nextElementSibling() { const k = el.parent ? el.parent.kids : []; return k[k.indexOf(el) + 1] || null; },
    insertBefore: (n, ref) => { if (n.parent) n.remove(); n.parent = el; const i = ref ? el.kids.indexOf(ref) : -1; if (i < 0) el.kids.push(n); else el.kids.splice(i, 0, n); return n; },
    remove: () => { if (el.parent) { el.parent.kids.splice(el.parent.kids.indexOf(el), 1); el.parent = null; } } };
  return el;
}
const parse = (markup) => {
  const m = /^<([a-z]+)([^>]*)>/.exec(String(markup).trim());
  return fakeEl(m[1], Object.fromEntries([...m[2].matchAll(/([a-z-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])));
};
const DOC = { createElement: () => { const tp = { content: { firstElementChild: null } }; Object.defineProperty(tp, 'innerHTML', { set: (v) => { tp.content.firstElementChild = parse(v); } }); return tp; } };
const rowLi = () => { const host = fakeEl('span'); return { host, querySelector: (s) => (s === '.hw-fit-give' ? host : null) }; };

async function pure(base) {
  const out = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const PS = await u('src/session/piece-sections.js'), PI = await u('src/session/piece-intents.js'), PW = await u('src/shell/piece-words.js');
  const GV = await u('src/shell/windows/inventory/piece-give.js'), DL = await u('src/shell/windows/inventory/doll.js');
  const lit = csOf({ pieces: SECTION, hunt: { session_id: 's1', ended: false } });

  /* PG-C1 */
  const sec = PS.piecesOf(lit);
  const a = sec && sec.pieces.find((p) => p.id === A), b = sec && sec.pieces.find((p) => p.id === B), c = sec && sec.pieces.find((p) => p.id === C);
  if (!a || !a.give || a.give.untilMs !== GIVE.until_ms || JSON.stringify(a.give.to) !== JSON.stringify([{ user: FRIEND, slot: 1, name: 'Wenna' }, { user: STRANGER, slot: 0, name: 'Hob' }])) out.push('PG-C1 a piece\'s give reads ' + JSON.stringify(a && a.give));
  if (!b || b.give !== null) out.push('PG-C1 a give naming nobody well-formed reads ' + JSON.stringify(b && b.give));
  if (!c || c.give !== null || !c.given || c.given.by !== 'Bram' || c.given.atMs !== NOW - 30000) out.push('PG-C1 a given piece reads ' + JSON.stringify(c && { give: c.give, given: c.given }));
  if (!a || a.given !== null) out.push('PG-C1 a found piece reads as given: ' + JSON.stringify(a && a.given));
  if (!sec || sec.giveLeft !== 2) out.push('PG-C1 the gives left read ' + JSON.stringify(sec && sec.giveLeft));
  const bare = PS.piecesOf(csOf({ pieces: { pieces: [row(A, {})], sell_left: 20 } }));
  if (!bare || bare.giveLeft !== 0 || bare.pieces[0].give !== null) out.push('PG-C1 a section that sends no gives reads ' + JSON.stringify(bare && { left: bare.giveLeft, give: bare.pieces[0].give }));

  /* PG-C2 (the hero the server named, as the fixture sent it, so a reader that lost it is PG-C1's catch and no throw here) */
  const T = Object.freeze({ user: FRIEND, slot: 1, name: 'Wenna' });
  const html = DL.pieceFitHtml({}, { id: A, base: 'steel_platebody', rarity: 'rare', signature: null, traits: [] });
  if (!/class="hw-fit-acts"[\s\S]*class="hw-fit-give"/.test(html)) out.push('PG-C2 a free Rare\'s row has no place for its Give presses: ' + html.slice(0, 300));
  const sc = { pending: false, givePiece: null, sellPiece: null };
  const isFriend = GV.friendsOf({ social: SOCIAL() });
  const li = rowLi();
  GV.patchGive(li, a, sc, 2, DOC, isFriend);
  const btn = li.host.kids[0] || fakeEl('button');   // none drawn: PG-C2's own line says so below, never a throw
  if (li.host.kids.length !== 1 || !btn || btn.textContent !== 'Give to Wenna' || btn.getAttribute('data-hs-act') !== 'give-piece' || btn.getAttribute('data-to') !== FRIEND + ':1'
      || btn.disabled || btn.hasAttribute('data-off-why')) out.push('PG-C2 the row\'s presses read ' + JSON.stringify(li.host.kids.map((k) => [k.textContent, k.attrs, k.disabled])));
  sc.givePiece = GV.giveKey(a, T);
  GV.patchGive(li, a, sc, 2, DOC, isFriend);
  if (btn.textContent !== 'Give to Wenna?' || !btn.classList.contains('is-primary')) out.push('PG-C2 an asked press reads ' + JSON.stringify([btn.textContent, btn.classList.contains('is-primary')]));
  sc.givePiece = null; sc.pending = true;
  GV.patchGive(li, a, sc, 2, DOC, isFriend);
  if (!btn.disabled) out.push('PG-C2 the press is on while an answer is out');
  sc.pending = false;
  GV.patchGive(li, a, sc, 0, DOC, isFriend);
  if (!btn.disabled || btn.textContent !== 'Daily gift limit reached' || btn.getAttribute('data-off-why') !== 'Daily gift limit reached') out.push('PG-C2 with the day\'s gives spent the press reads ' + JSON.stringify([btn.textContent, btn.disabled, btn.getAttribute('data-off-why')]));
  const none = rowLi();
  GV.patchGive(none, b, sc, 2, DOC, isFriend);
  if (none.host.kids.length) out.push('PG-C2 a piece the server names nobody for offers ' + none.host.kids.length + ' press(es)');
  /* the seats are the server's; whose account is a friend's is the friend list's (rule 11 keeps friendship off the envelope) */
  const unread = rowLi();
  GV.patchGive(unread, a, sc, 2, DOC, GV.friendsOf({ social: SOCIAL(false) }));
  if (unread.host.kids.length) out.push('PG-C2 a press stands before the friend list was read: ' + unread.host.kids.map((k) => k.textContent).join(', '));
  if (GV.friendsOf(null)(FRIEND) || GV.friendsOf({ social: null })(FRIEND)) out.push('PG-C2 an account with no friend list reads a friend');

  /* PG-C3 */
  const sent = [];
  let loaded = null, resynced = 0;
  const env = { ok: true, version: 9, pieces: SECTION };
  const server = (ans) => ({ rpc: async (name, args) => { sent.push([name, args]); return ans; } });
  const hero = (ans) => Object.assign(csOf({ pieces: SECTION }, 2), { load: async (held) => { loaded = held === undefined ? 'read' : held; return true; }, resync: async () => { resynced++; return true; } });
  const press = (to) => ({ getAttribute: (k) => (k === 'data-piece' ? A : k === 'data-to' ? to : null) });
  const st = (ans, s = { pending: false, givePiece: null, sellPiece: null }) => ({ sc: s, cs: hero(ans), account: { server: server(ans), social: SOCIAL() } });
  let jobs = [];
  const send = (fn) => { jobs.push(fn()); };
  const s1 = st({ ok: true, body: env });
  GV.actGive(s1, press(FRIEND + ':1'), () => {}, send);
  if (sent.length || jobs.length || s1.sc.givePiece !== GV.giveKey(a, T)) out.push('PG-C3 the first press sent ' + sent.length + ' and asked ' + JSON.stringify(s1.sc.givePiece));
  GV.actGive(s1, press(FRIEND + ':1'), () => {}, send);
  const r1 = await Promise.all(jobs);
  const [gn, ga] = sent[0] || [];
  if (sent.length !== 1 || gn !== 'hr_piece_give' || JSON.stringify(Object.keys(ga || {}).sort()) !== JSON.stringify(['p_idem', 'p_piece', 'p_slot', 'p_to_slot', 'p_to_user'])
      || ga.p_slot !== 2 || ga.p_piece !== A || ga.p_to_user !== FRIEND || ga.p_to_slot !== 1 || !/^[0-9a-f-]{36}$/.test(String(ga.p_idem))) out.push('PG-C3 the give sent ' + JSON.stringify(sent));
  if (!r1[0] || !r1[0].ok || loaded !== env) out.push('PG-C3 an ok give did not take its answer as the character (' + JSON.stringify(loaded) + ')');
  sent.length = 0; jobs = [];
  for (const to of [OTHER + ':0', FRIEND + ':0', STRANGER + ':0']) {
    const s2 = st({ ok: true, body: env });
    GV.actGive(s2, press(to), () => {}, send); GV.actGive(s2, press(to), () => {}, send);
    await Promise.all(jobs);
    if (sent.length || s2.sc.givePiece) out.push('PG-C3 a press naming ' + to + ', a hero the section does not list, sent ' + JSON.stringify(sent));
    sent.length = 0; jobs = [];
  }
  const spent = st({ ok: true, body: env });
  spent.cs = Object.assign(csOf({ pieces: { ...SECTION, give_left: 0 } }, 2), { load: async () => true, resync: async () => true });
  GV.actGive(spent, press(FRIEND + ':1'), () => {}, send); GV.actGive(spent, press(FRIEND + ':1'), () => {}, send);
  await Promise.all(jobs);
  if (sent.length) out.push('PG-C3 a give went with the day\'s gives spent: ' + JSON.stringify(sent));
  sent.length = 0; jobs = [];
  for (const to of [{ user: 'not-a-uuid', slot: 0 }, { user: FRIEND, slot: 6 }, { user: FRIEND, slot: '1' }]) {
    const r = await PI.givePiece({ server: server({ ok: true, body: env }) }, hero(), a, to);
    if (r.ok || sent.length) out.push('PG-C3 a malformed hero ' + JSON.stringify(to) + ' was sent');
    sent.length = 0;
  }
  const refused = await PI.givePiece({ server: server({ ok: true, body: { ok: false, error: 'not_shared' } }) }, hero(), a, T);
  if (refused.ok || resynced !== 1) out.push('PG-C3 a refused give answered ' + JSON.stringify(refused) + ' after ' + resynced + ' re-read(s)');

  /* PG-C4 */
  const told = new Set();
  const news = PW.pieceNewsOf(lit, (id) => told.has(id), 'Rook', NOW);
  const gift = news.find((n) => n.id === 'gift:' + C);
  if (!gift || gift.kind !== 'rare' || !/^Rare from Bram for Rook: Steel Platebody/.test(gift.text) || gift.item !== 'steel_platebody') out.push('PG-C4 the gift reads ' + JSON.stringify(gift || news.map((n) => n.id)));
  if (news.some((n) => n.id === 'piece:' + C)) out.push('PG-C4 a given piece is said as this hero\'s find');
  for (const n of news) told.add(n.id);
  if (PW.pieceNewsOf(lit, (id) => told.has(id), 'Rook', NOW).some((n) => n.id === 'gift:' + C)) out.push('PG-C4 a gift said twice');
  /* a gift that came while the player was away for the night is still told, four days on it is not (review 2026-12-28) */
  if (!PW.pieceNewsOf(lit, () => false, 'Rook', NOW + 10 * 3600000).some((n) => n.id === 'gift:' + C)) out.push('PG-C4 a gift that came overnight is never told');
  if (PW.pieceNewsOf(lit, () => false, 'Rook', NOW + 4 * 86400000).some((n) => n.id === 'gift:' + C)) out.push('PG-C4 a four-day-old gift is news');
  if (PW.pieceNewsOf(csOf({ pieces: SECTION, hunt: { session_id: 's1', ended: false } }, 1), () => false, 'Kell', NOW).some((n) => n.id === 'gift:' + C)) out.push('PG-C4 another hero\'s gift is news here');
  return out;
}

/* [name, file, find, replace]: each must turn a rule RED */
const MUTANTS = [
  ['a piece reads no give', 'src/session/piece-sections.js', 'give: giveOf(r.give), given', 'give: null, given'],
  ['a give keeps a malformed hero', 'src/session/piece-sections.js', "typeof x.user === 'string' && ID.test(x.user) &&", "typeof x.user === 'string' &&"],
  ['a give naming nobody still reads', 'src/session/piece-sections.js', 'return to.length ? Object.freeze({ untilMs: g.until_ms, to: Object.freeze(to) }) : null;', 'return Object.freeze({ untilMs: g.until_ms, to: Object.freeze(to) });'],
  ['a piece reads no given', 'src/session/piece-sections.js', 'given: givenOf(r.given),', 'given: null,'],
  ['no gives sent reads as three', 'src/session/piece-sections.js', 'giveLeft: whole(raw.give_left) ? raw.give_left : 0', 'giveLeft: whole(raw.give_left) ? raw.give_left : 3'],
  ['the row has no place for Give', 'src/shell/windows/inventory/doll.js', "    + giveHtml() + '</span></li>';", "    + '</span></li>';"],
  ['the press never says it is spent', 'src/shell/windows/inventory/piece-give.js', '  if (!(left > 0)) return', '  if (false) return'],
  ['the press is on while an answer is out', 'src/shell/windows/inventory/piece-give.js', "prop(b, 'disabled', sc.pending || !!w.off);", "prop(b, 'disabled', !!w.off);"],
  ['an asked press reads its first words', 'src/shell/windows/inventory/piece-give.js', "t(asking ? 'bag.piece_give_ask' : 'bag.piece_give_to', { name })", "t('bag.piece_give_to', { name })"],
  ['the first press gives', 'src/shell/windows/inventory/piece-give.js', '  if (sc.givePiece !== key) { sc.givePiece = key; repaint(); return true; }\n', ''],
  ['the press trusts the button\'s hero', 'src/shell/windows/inventory/piece-give.js',
    "const to = targetsOf(p, friendsOf(st.account)).find((x) => x.user + ':' + x.slot === el.getAttribute('data-to')) || null;",
    "const to = p ? (([user, slot]) => ({ user, slot: Number(slot), name: '' }))(String(el.getAttribute('data-to')).split(':')) : null;"],
  ['a seated stranger is offered', 'src/shell/windows/inventory/piece-give.js', 'p.give.to.filter((x) => isFriend(x.user))', 'p.give.to'],
  ['the friend list counts before it is read', 'src/shell/windows/inventory/piece-give.js', '!!f && f.read === true && typeof f.isFriend', '!!f && typeof f.isFriend'],
  ['the press gives past the day\'s three', 'src/shell/windows/inventory/piece-give.js', ' || !sec || !(sec.giveLeft > 0)) return true;', ' || !sec) return true;'],
  ['the give sends the giver\'s slot as the receiver\'s', 'src/session/piece-intents.js', 'p_to_slot: to.slot,', 'p_to_slot: cs.slot,'],
  ['the give sends a malformed hero', 'src/session/piece-intents.js', '|| !to || !ID.test(String(to.user)) || !Number.isInteger(to.slot)', '|| !to || !Number.isInteger(to.slot)'],
  ['a gift is never news', 'src/shell/piece-words.js', '  return [...found, ...gifts];', '  return found;'],
  ['another hero\'s gift is news', 'src/shell/piece-words.js', 'sec.pieces.filter((p) => p.given && p.foundBy === cs.slot && !p.worn', 'sec.pieces.filter((p) => p.given && !p.worn'],
  ['a gift is said twice', 'src/shell/piece-words.js', "\n    && !told('gift:' + p.id))", ')'],
  ['an old gift is news', 'src/shell/piece-words.js', ' && nowMs - p.given.atMs <= GIFT_NEWS_MS', ''],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/piece-give-client.mjs', pure, mutants: MUTANTS,
  green: 'giving a Rare in the browser: the server\'s heroes only, asked before it goes, ids only, the gift said once' });
