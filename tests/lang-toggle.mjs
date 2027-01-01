#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lang-toggle.mjs — THE LANGUAGE TOGGLE: PICKED ONCE, KEPT ON THE DEVICE AND BY THE ACCOUNT (lane/pt-br, Tyler 2026-12-17).
//
//   node tests/lang-toggle.mjs             the gate
//   node tests/lang-toggle.mjs --selftest  each planted fault must turn its rule red
//
//   LT-1  THE DEVICE (src/platform/language.js, run in a vm): the saved pick, else the language the browser is set to (Portuguese, Polish), else English; a
//         spoiled save is no pick; a device nobody picked on follows the account signed in on it; a press on a [data-lang] button keeps the pick with its time and reloads, a press on the one that stands does nothing;
//         the page's words and <html lang> change in the picked language, to its own words; the tables are left open in any but English.
//   LT-2  THE ACCOUNT (src/session/language-pick.js languageStep): the newer of the device's and the heroes' pick wins, one reload at most, and a
//         settled page asks for nothing.
//   LT-3  THE LETTERS (src/net/auth.js): a sign-up from a Portuguese or a Polish page says so to the auth server, from an English one says nothing; a signed-in
//         page tells it only when the account's letters would come in another language.
//   LT-4  tools/lang/mail.mjs: every language in one letter, each read by its own account, its English word for word, every {{ }} field and address kept,
//         twice is once (over a letter that held Portuguese alone too), and the way back gives the English alone; a sentence a language lacks is named.
//   LT-5  THE REST: the search for an item elsewhere asks the server in words it knows; the server notice and the password reset screen.
//   LT-6  A HERO'S NAME IS ITS PLAYER'S: on the Burning Tower's board (the field, the party, whom a climb passed) a hero named with a word the game
//         translates reads as it was written, in every language; the game's own key names beside it are translated.
// The same pick played in a browser, on a second device too: tests/lang-world.mjs.
// Exit: 0 green · 1 a rule red · 2 harness error.
// ci-step: client-guards | Language toggle - picked once, kept on the device and by the account, the emails follow
// ci-run: node tools/mutant-gate.mjs node tests/lang-toggle.mjs --selftest
// ci-run: node tests/lang-toggle.mjs
// mutant-anchors: none — every mutant edits source text in memory; LT-0 refuses one that does not apply
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createAuth } from '../src/net/auth.js';
import { setLang, LANGUAGE_PICK } from '../src/data/lang.js';
import { switchWord } from '../src/session/player-switch.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const SOURCES = Object.freeze({ device: src('src/platform/language.js'), pick: src('src/session/language-pick.js'), auth: src('src/net/auth.js'), mail: src('tools/lang/mail.mjs'), status: src('src/net/site-status.js'), sign: src('src/app/sign-in.js'), notices: src('src/shell/release-notes.js'), elsewhere: src('src/shell/windows/inventory/elsewhere.js') });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ── LT-1 ── */
function device(code, { saved = null, browser = 'en-US', tables = true, blocked = false, late = false } = {}) {
  const kept = {}, on = {}, wrote = [];
  if (saved !== null) kept['hr.lang'] = saved;
  const el = (attrs, text = '') => ({ attrs, textContent: text, getAttribute: (a) => (a in attrs ? attrs[a] : null), setAttribute: (a, v) => { attrs[a] = v; }, removeAttribute: (a) => { delete attrs[a]; }, hasAttribute: (a) => a in attrs });
  const word = el({ 'data-pt': 'Carregando…', 'data-pl': 'Wczytywanie…' }, 'Loading…'), meta = el({ 'data-pt-content': 'Um jogo', 'data-pl-content': 'Gra', content: 'A game' });
  const buttons = ['en', 'pt-BR', 'pl-PL'].map((l) => el({ 'data-lang': l }));
  const doc = { documentElement: { lang: 'en' }, currentScript: el(Object.assign({ src: 'src/platform/language.js?v=9.9.9' }, tables ? { 'data-tables': '' } : {})), readyState: late ? 'complete' : 'loading', write: (h) => { wrote.push(h); }, addEventListener: (n, f) => { on[n] = f; },
    querySelectorAll: (q) => { const own = /^\[(data-(?:pt|pl)(?:-[a-z-]+)?)\]$/.exec(q); return own ? [word, meta].filter((e) => own[1] in e.attrs) : buttons; } };
  let reloads = 0;
  const win = { document: doc, navigator: { language: browser }, location: { reload: () => { reloads++; } },
    HearthriseStorage: { get: (k) => (k in kept ? kept[k] : null), set: (k, v) => { if (blocked) return false; kept[k] = v; return true; } } };
  const box = vm.createContext({ window: win, Date, Object: undefined });
  const inner = vm.runInContext('Object = ({}).constructor; Object', box);
  const was = inner.freeze;
  vm.runInContext(code, box);
  on.DOMContentLoaded();
  return { kept, buttons, word, meta, wrote: wrote.join(), lang: doc.documentElement.lang, code: win.HearthriseLanguage.code, at: win.HearthriseLanguage.at, open: inner.freeze !== was, page: win.HearthriseLanguage,
    press: (l) => { on.click({ target: { closest: () => buttons.find((b) => b.attrs['data-lang'] === l) } }); return reloads; } };
}
function lt1(code) {
  const bad = [], want = (why, ok) => { if (!ok) bad.push('LT-1 ' + why); };
  want('a browser set to Portuguese opens in Portuguese', device(code, { browser: 'pt-BR' }).code === 'pt-BR' && device(code, { browser: 'pt-PT' }).code === 'pt-BR' && device(code, { browser: 'pt' }).code === 'pt-BR');
  want('a browser set to Polish opens in Polish', ['pl-PL', 'pl', 'PL-pl'].every((b) => device(code, { browser: b }).code === 'pl-PL'));
  want('any other browser opens in English', ['en-US', 'es-MX', 'ptx', 'plt', ''].every((b) => device(code, { browser: b }).code === 'en'));
  want('a saved pick beats the browser', device(code, { browser: 'pt-BR', saved: 'en@5' }).code === 'en' && device(code, { saved: 'pt-BR@5' }).code === 'pt-BR' && device(code, { saved: 'pt-BR@5' }).at === 5);
  want('a spoiled save is no pick', ['xx@5', 'pt-BR', 'pl@5', '{"v":1}'].every((s) => { const d = device(code, { saved: s }); return d.code === 'en' && d.at === 0; }));
  const pt = device(code, { saved: 'pt-BR@5' }), en = device(code), pl = device(code, { saved: 'pl-PL@5' });
  want('Polish writes the page', pl.lang === 'pl-PL' && pl.word.textContent === 'Wczytywanie…' && pl.meta.attrs.content === 'Gra' && pl.open);
  want('each page script says its own words', [pl, pt, en].map((d) => d.page.say('e', 'pt', 'pl')).join() === 'pl,pt,e');
  want('Portuguese writes the page', pt.lang === 'pt-BR' && pt.word.textContent === 'Carregando…' && pt.meta.attrs.content === 'Um jogo');
  const tag = (l) => '<script type="module" src="src/data/text/' + l + '/sign-in.js?v=9.9.9"></script>';
  want('a page loads the sign-in words of its own language and no other’s', pt.wrote === tag('pt-BR') && pl.wrote === tag('pl-PL') && en.wrote === '');
  want('a page with no tables, or one already up, is never written to', !device(code, { saved: 'pt-BR@5', tables: false }).wrote && !device(code, { saved: 'pt-BR@5', late: true }).wrote);
  want('English leaves the page alone', en.lang === 'en' && en.word.textContent === 'Loading…' && en.meta.attrs.content === 'A game');
  want('the tables stay open in Portuguese alone', pt.open && !en.open && !device(code, { saved: 'pt-BR@5', tables: false }).open);
  want('the switch shows the one that stands', eq([en, pt, pl].map((d) => d.buttons.map((b) => b.attrs['aria-pressed'] === 'true').indexOf(true)), [0, 1, 2]));
  want('a press on the standing one does nothing', en.press('en') === 0 && !('hr.lang' in en.kept));
  const t = Date.now();
  want('a press keeps the pick with its time and reloads', en.press('pt-BR') === 1 && /^pt-BR@\d+$/.test(en.kept['hr.lang'] || '') && Number(en.kept['hr.lang'].split('@')[1]) >= t && device(code, { saved: en.kept['hr.lang'] }).code === 'pt-BR');
  want('a device nobody picked on follows the account', (() => { const d = device(code); d.page.mine('u1'); return d.page.follow('pt-BR') === true && d.kept['hr.lang'] === 'pt-BR@1@u1'; })() && device(code).page.follow('pl-PL') === true);
  const at = (saved, id, o) => { const d = device(code, { saved, ...o }); d.page.mine(id); return d; };
  want('a pick made signed out is the next player’s', (() => { const d = at('pt-BR@50', 'u1'); return d.at === 50 && d.kept['hr.lang'] === 'pt-BR@50@u1' && d.page.tells(null); })());
  want('another player’s pick is not this one’s', (() => { const d = at('pt-BR@50@u1', 'u2'); return d.code === 'pt-BR' && d.page.at === 0 && !d.page.tells(null) && !d.page.follow(null) && d.page.follow('en') === true && d.kept['hr.lang'] === 'en@1@u2'; })());
  want('a press after a sign-out is nobody’s yet', (() => { const d = at('pt-BR@50@u1', 'u1'); d.page.mine(''); d.press('en'); return /^en@\d+$/.test(d.kept['hr.lang']); })());
  want('the account is told a pick, or a browser’s language where it has none', at('pt-BR@50@u1', 'u1').page.tells('x') && !at('pt-BR@1@u1', 'u1').page.tells(null) && at(null, 'u1', { browser: 'pt-BR' }).page.tells(null) && !at(null, 'u1').page.tells('pt-BR'));
  want('a refused save is no pick', (() => { const d = device(code, { blocked: true }); d.page.follow('pt-BR'); return d.page.at === 0; })());
  want('a press is newer than a pick stamped ahead of the clock', (() => { const d = at('pt-BR@' + (Date.now() + 9e7) + '@u1', 'u1'); const was = d.page.at; d.press('en'); return d.page.at === was + 1; })());
  want('a Polish pick is kept with its account like any other', (() => { const d = at('pl-PL@50', 'u1'); return d.code === 'pl-PL' && d.kept['hr.lang'] === 'pl-PL@50@u1' && device(code, { saved: 'pl-PL@50@u1' }).code === 'pl-PL'; })());
  want('...a picked one does not, nor one already in it, nor an account with none', [device(code, { saved: 'en@5' }).page.follow('pt-BR'), device(code, { browser: 'pt-BR' }).page.follow('pt-BR'), device(code).page.follow(null), device(code).page.follow('xx'), device(code).page.follow('toString')].every((v) => v === false));
  want('a browser that keeps nothing is never reloaded in circles', device(code, { blocked: true }).page.follow('pt-BR') === false && device(code, { blocked: true }).press('pt-BR') === 0);
  return bad;
}

/* ── LT-2 ── */
const hero = (pick) => ({ record: { residue: pick ? { language: pick } : {} } });
function lt2(code) {
  const bad = [], want = (why, got, exp) => { if (!eq(got, exp)) bad.push('LT-2 ' + why + ': ' + JSON.stringify(got)); };
  const step = new Function('LANGUAGE_PICK', 'switchWord', code.slice(code.indexOf('/* Whether a hero'), code.indexOf('/** Follow the pick')).replace('export function', 'function') + '\nreturn languageStep;')(LANGUAGE_PICK, switchWord);
  const pt = { v: 'pt-BR', at: 10 }, en = { v: 'en', at: 20 };
  want('no hero read yet', step([{ record: null, residue: { language: pt } }], { code: 'en', at: 0 }), null);
  want('no pick anywhere', step([hero()], { code: 'pt-BR', at: 0 }), null);
  want('a new device takes the account’s pick and reloads', step([hero(pt)], { code: 'en', at: 0 }), { keep: 'pt-BR', at: 10, reload: true });
  want('already in it: kept, no reload', step([hero(pt)], { code: 'pt-BR', at: 0 }), { keep: 'pt-BR', at: 10, reload: false });
  want('the newest of two heroes’ picks', step([hero(pt), hero(en)], { code: 'pt-BR', at: 10 }), { keep: 'en', at: 20, reload: true });
  want('a newer pick made signed out goes to the heroes', step([hero(en)], { code: 'pt-BR', at: 30 }), { tell: 'pt-BR', at: 30 });
  want('...and to a hero that never had one', step([hero(en), hero()], { code: 'en', at: 20 }), { tell: 'en', at: 20 });
  want('a hero’s pick from a fast clock does not undo a press', step([hero({ v: 'pt-BR', at: 9e6 })], { code: 'en', at: 1000 }, 2000), { tell: 'en', at: 9e6 + 1 });
  want('...and is followed where nobody pressed', step([hero({ v: 'pt-BR', at: 9e6 })], { code: 'en', at: 1 }, 2000), { keep: 'pt-BR', at: 9e6, reload: true });
  want('what the account set is told to no hero', step([hero()], { code: 'pt-BR', at: 1 }), null);
  want('a settled page asks for nothing', step([hero(en), hero(en)], { code: 'en', at: 20 }), null);
  /* a press in the game carries the server's time: on a device ten minutes slow it is a press all the same (town review T141) */
  const follow = new Function('LANGUAGE_PICK', 'switchWord', 'observeSessions', 'serverNowOf', code.slice(code.indexOf('/* Whether a hero')).replaceAll('export function', 'function') + '\nreturn followLanguage;');
  const kept = [], server = Date.now() + 600000, cs = Object.assign(hero({ v: 'pt-BR', at: server - 1000 }), { subscribe: (f) => { cs.hears = f; }, setResidue: () => {}, flushResidue: () => true });
  follow(LANGUAGE_PICK, switchWord, (f) => f(cs), () => server)({ HearthriseLanguage: { code: 'en', at: 20, keep: (v) => { kept.push(v); return false; } } });
  cs.hears(cs, 'residue');
  want('a press on a device whose clock is slow', kept, ['pt-BR']);
  return bad;
}

/* ── LT-3 ── */
const ids = { sess: (meta) => ({ access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1', user_metadata: meta } }) };
const store = () => { const m = new Map(); return { get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => { m.set(k, v); return true; }, remove: (k) => m.delete(k), keys: () => [...m.keys()] }; };
async function lt3(make) {
  const bad = [], want = (why, got, exp) => { if (!eq(got, exp)) bad.push('LT-3 ' + why + ': ' + JSON.stringify(got)); };
  const run = async (lang, meta) => {
    const sent = { up: undefined, told: [] };
    setLang(lang);
    const auth = { signUp: async (a) => { sent.up = a.options.data; return { data: {}, error: null }; }, getSession: async () => ({ data: { session: meta === null ? null : ids.sess(meta) } }),
      updateUser: async (a) => { sent.told.push(a); return { error: null }; }, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) };
    const au = make({ client: { auth }, device: store(), tab: store(), redirectTo: 'https://x/' });
    await au.signUp('a@b.co', 'abcdefghij', 'abcdefghij');
    await au.refresh();
    await au.tellMailLanguage();
    return sent;
  };
  try {
    want('a Portuguese sign-up says so', (await run('pt-BR', null)).up, { language: 'pt-BR' });
    want('a Polish sign-up says so', (await run('pl-PL', null)).up, { language: 'pl-PL' });
    want('an account moves from Portuguese letters to Polish', (await run('pl-PL', { language: 'pt-BR' })).told, [{ data: { language: 'pl-PL' } }]);
    want('an English sign-up says nothing', (await run('en', null)).up, undefined);
    want('signed out, nobody is told', (await run('pt-BR', null)).told, []);
    want('an account whose letters are English is told', (await run('pt-BR', {})).told, [{ data: { language: 'pt-BR' } }]);
    want('an account told already is not told again', (await run('pt-BR', { language: 'pt-BR' })).told, []);
    want('back to English, the letters follow', (await run('en', { language: 'pt-BR' })).told, [{ data: { language: null } }]);
    want('an English account is never written', (await run('en', {})).told, []);
  } finally { setLang('en'); }
  return bad;
}

/* ── LT-4 ── */
const LETTER = '<html><body style="margin:0"><p>Reset your password</p><a href="{{ .ConfirmationURL }}">Choose a new password</a><p>Hearthrise &middot; <a href="https://hearthrise.net">hearthrise.net</a></p>'
  + '<p>You got this email because a password reset was asked for {{ .Email }} on hearthrise.net. If you did not ask for this, you can ignore this email. Nothing changes on your account.</p></body></html>';
async function lt4(code) {
  const bad = [], want = (why, ok) => { if (!ok) bad.push('LT-4 ' + why); };
  const body = code.slice(code.indexOf('/** The letters the game'), code.indexOf('async function main')).replace(/^export /gm, '');
  const WORDS = { 'pt-BR': JSON.parse(src('tools/lang/mail.pt-BR.json')), 'pl-PL': JSON.parse(src('tools/lang/mail.pl-PL.json')) };
  const M = new Function('WORDS', body + '\nreturn { englishOf, everyLanguage, patchFor };')(WORDS);
  /* the letter as the auth server writes it for an account in `language` (Go's if, eq, else, end) */
  const readBy = (letter, language) => { const m = /^\{\{ if \.Data\.language \}\}\{\{ if eq \.Data\.language "([^"]+)" \}\}([\s\S]*?)\{\{ else \}\}([\s\S]*?)\{\{ end \}\}\{\{ else \}\}([\s\S]*)\{\{ end \}\}$/.exec(letter) || []; return !language ? m[4] : language === m[1] ? m[2] : m[3]; };
  const live = { mailer_subjects_recovery: 'Reset your Hearthrise password', mailer_templates_recovery_content: LETTER, mailer_subjects_password_changed_notification: 'Your password has been changed', site_url: 'x' };
  const { patch, missing } = M.patchFor(live);
  const letter = patch.mailer_templates_recovery_content || '';
  want('every sentence has its words', missing.length === 0);
  want('the subject and the letter are written, and nothing else', eq(Object.keys(patch).sort(), ['mailer_subjects_recovery', 'mailer_templates_recovery_content']));
  want('each account reads its own language', /Redefina sua senha/.test(readBy(letter, 'pt-BR')) && /Ustaw nowe hasło/.test(readBy(letter, 'pl-PL')) && !/Redefina/.test(readBy(letter, 'pl-PL')) && readBy(letter, null) === LETTER);
  want('fields, addresses and tags are kept', ['{{ .ConfirmationURL }}', '{{ .Email }}', 'https://hearthrise.net', '<'].every((s) => letter.split(s).length === 3 * (LETTER.split(s).length - 1) + 1));
  const laid = { ...live, ...patch };
  want('twice is once', eq(M.patchFor(laid).patch, {}));
  want('a letter that held Portuguese alone takes the Polish', eq(M.patchFor({ ...live, mailer_templates_recovery_content: '{{ if .Data.language }}<p>x</p>{{ else }}' + LETTER + '{{ end }}' }).patch, patch));
  want('the way back is the English, word for word', eq(M.patchFor(laid, { english: true }).patch, { mailer_subjects_recovery: live.mailer_subjects_recovery, mailer_templates_recovery_content: LETTER }));
  want('a sentence a language lacks is named', M.patchFor({ mailer_subjects_invite: 'A new sentence' }).missing.length === 2);
  want('both languages hold the same sentences', eq(Object.keys(WORDS['pt-BR']), Object.keys(WORDS['pl-PL'])));
  for (const [en, pt] of Object.values(WORDS).flatMap((w) => Object.entries(w))) want('the fields of "' + en.slice(0, 40) + '"', eq((en.match(/\{\{[^}]*\}\}/g) || []).sort(), (pt.match(/\{\{[^}]*\}\}/g) || []).sort()) && pt !== en && !/[<>"]/.test(pt));
  return bad;
}

/* ── LT-5 ── */
async function lt5(status, sign, notices, elsewhere) {
  const bad = [], want = (why, ok) => { if (!ok) bad.push('LT-5 ' + why); };
  const { serverSearch } = await import('../src/shell/windows/inventory/elsewhere.js');
  const s = serverSearch('sword'), wide = serverSearch('bronze');
  want('the search for items elsewhere asks for the words its items share', s.ids.size > 3 && s.all && s.words[0] === 'sword' && wide.all && wide.words[0] === 'bronze');
  want('...finds nothing for a name nothing has', serverSearch('zzqq').ids.size === 0 && serverSearch('zzqq').all);
  want('...and covers every item it names', Array.from(s.ids).every((id) => s.words.some((w) => id.includes(w))));
  want('a notice read before the tables are in the language is in it', !/\bLANG\(\)|whenLocale\(\)/.test(status));
  want('the Patch Notes date is written in the language', /const dayOf = .*\.toLocaleDateString\(whenLocale\(\),/.test(notices));
  want('both places an item is found in are said in the language', /const WHERE = Object\.freeze\(\{ bag: t\('satchel\.in_the_bag'\), worn: t\('satchel\.worn'\)/.test(elsewhere));
  want('a password reset shows no switch', sign.includes("(mode === 'set-password' ? AUTH_BRAND.replace(TONGUES, '') : AUTH_BRAND)"));
  return bad;
}

/* ── LT-6 ── */
async function lt6(tower) {
  const bad = [], want = (why, got, exp) => { if (!eq(got, exp)) bad.push('LT-6 ' + why + ': ' + JSON.stringify(got)); };
  const { say } = await import('../src/data/lang.js');
  const NAMES = ['Wolf', 'Storm', 'Iron'];
  try {
    for (const code of ['pt-BR', 'pl-PL']) {
      setLang(code, (await import('../src/data/text/' + code + '/pack.js')).PACK);
      if (NAMES.every((n) => say(n) === n)) bad.push('LT-6 CONTROL: ' + code + ' translates none of ' + NAMES.join());
      want(code + ' heroes beside yours', tower.fieldOf({ rank: 2, above: NAMES.map((name) => ({ name, floor: 9 })), below: [{ name: ' Wolf ', floor: 3 }] })?.above.map((h) => h.name), NAMES);
      want(code + ' whom a climb passed', NAMES.map((name) => tower.climbPlaceOf({ rank: 2, passed: 1, name })?.passedName), NAMES);
      const key = tower.chestOf({ keys: [{ key: 'k', item: 'i', name: 'Wolf', from: 1, held: { bag: 0, storage: 0, ring: 0 } }] }).keys[0];
      want(code + ' the game\'s own names', key && key.name, say('Wolf'));
    }
  } finally { setLang('en'); }
  return bad;
}

const all = async (s, make = createAuth) => [...(await lt6(await import('../src/session/tower-sections.js'))), ...(await lt5(s.status, s.sign, s.notices, s.elsewhere)), ...lt1(s.device), ...lt2(s.pick), ...(await lt3(make)), ...(await lt4(s.mail))];

/* the auth module with one edit, its imports written back as absolute addresses */
async function authWith(from, to) {
  if (SOURCES.auth.split(from).length !== 2) throw new Error('LT-0 the mutation does not apply: ' + from);
  const { pathToFileURL } = await import('node:url');
  const text = SOURCES.auth.replace(from, () => to).replace(/from '(\.\.?\/[^']+)'/g, (_, p) => "from '" + new URL(p, pathToFileURL(join(ROOT, 'src/net/auth.js'))).href + "'");
  return (await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'))).createAuth;
}

async function selftest() {
  const standing = await all(SOURCES);
  if (standing.length) { console.error('✗ the gate itself is red: ' + standing[0]); return 1; }
  const edit = (key, from, to) => { if (SOURCES[key].split(from).length !== 2) throw new Error('LT-0 the mutation does not apply: ' + from); return { ...SOURCES, [key]: SOURCES[key].replace(from, () => to) }; };
  const plants = [
    ['LT-5', 'the Patch Notes date follows the browser', all(edit('notices', 'whenLocale(), {', 'undefined, {'))],
    ['LT-5', 'an equipped item is found in English', all(edit('elsewhere', "t('satchel.worn').toLowerCase()", "'worn'"))],
    ['LT-1', 'the browser’s language is ignored', all(edit('device', "set === 'pt' ? 'pt-BR' : set === 'pl' ? 'pl-PL' : 'en'", "'en'"))],
    ['LT-1', 'a press forgets to keep the pick', all(edit('device', 'if (win.HearthriseLanguage.keep(to))', 'if (true)'))],
    ['LT-1', 'the account’s language is not followed', all(edit('device', 'this.keep(to, 1)', 'false'))],
    ['LT-1', 'another player’s pick is taken for this one’s', all(edit('device', 'if (of) this.at = 0; else', ''))],
    ['LT-1', 'a fast clock beats a press', all(edit('device', 'Math.max(Date.now(), this.at + 1)', 'Date.now()'))],
    ['LT-1', 'a refused save counts as a pick', all(edit('device', "=== false) return false;", "=== false) { this.at = when; return false; }"))],
    ['LT-2', 'a fast clock undoes a press', all(edit('pick', 'held.at > now + 60000', 'false'))],
    ['LT-2', 'a slow clock undoes a press', all(edit('pick', 'Math.max(Date.now(), ...all.map((cs) => serverNowOf(cs) || 0))', 'Date.now()'))],
    ['LT-2', 'every player of a device is told its language', all(edit('pick', 'if (page.at > 1 && read', 'if (page.at && read'))],
    ['LT-1', 'a refused save reloads anyway', all(edit('device', 'if (win.HearthriseLanguage.keep(to)) { win.location.reload(); return; }', 'win.HearthriseLanguage.keep(to); win.location.reload(); return;'))],
    ['LT-1', 'the page keeps its English lang', all(edit('device', '    doc.documentElement.lang = code;\n', ''))],
    ['LT-1', 'Polish reads the Portuguese words', all(edit('device', "'pl-PL': 'pl'", "'pl-PL': 'pt'"))],
    ['LT-1', 'no page asks for its sign-in words', all(edit('device', "doc.write('<script", "void ('<script"))],
    ['LT-1', 'a page already up is written over', all(edit('device', " && doc.readyState === 'loading'", ''))],
    ['LT-1', 'the tables are opened in English too', all(edit('device', "if (mark && tag && tag.hasAttribute('data-tables'))", "if (tag && tag.hasAttribute('data-tables'))"))],
    ['LT-2', 'the older pick wins', all(edit('pick', 'if (held && held.at > page.at)', 'if (held && held.at < page.at)'))],
    ['LT-2', 'every open reloads', all(edit('pick', 'reload: held.v !== page.code', 'reload: true'))],
    ['LT-2', 'a pick made signed out is not told', all(edit('pick', 'if (page.at > 1 && read.some((cs) => lacks(cs, page.at)))', 'if (false)'))],
    ['LT-3', 'the sign-up says nothing', authWith(", ...(mailWord() && { data: { language: mailWord() } })", '').then((m) => all(SOURCES, m))],
    ['LT-3', 'the account is told on every sign-in', authWith("this.mailLanguage() === want", "this.mailLanguage() === 'x'").then((m) => all(SOURCES, m))],
    ['LT-4', 'the English is dropped', all(edit('mail', 'OPEN + POLISH + pl + MID + pt + END + MID + english + END', 'OPEN + POLISH + pl + MID + pt + END + MID + END'))],
    ['LT-4', 'Polish accounts are sent Portuguese', all(edit('mail', "pl = inLanguage('pl-PL'", "pl = inLanguage('pt-BR'"))],
    ['LT-4', 'a second run lays it twice', all(edit('mail', '  if (a < 0) return s;\n', '  return s;\n'))],
    ['LT-5', 'a password reset shows the switch', all(edit('sign', "(mode === 'set-password' ? AUTH_BRAND.replace(TONGUES, '') : AUTH_BRAND)", 'AUTH_BRAND'))],
    ['LT-5', 'the notice asks before the tables stand', all(edit('status', "pageLang() === 'en' && typeof", "LANG() === 'en' && typeof"))],
    ['LT-4', 'a missing sentence goes unnamed', all(edit('mail', "missing.push(code + ': ' + said); ", ''))],
  ];
  let red = 0;
  for (const [id, why, run] of plants) {
    const got = await run.catch((e) => [String(e.message)]);
    const ok = got.some((b) => b.startsWith(id));
    if (!ok) red++;
    console.log((ok ? '  caught  ' : '  MISSED  ') + id + ' ' + why + (ok ? '' : ' → ' + JSON.stringify(got).slice(0, 200)));
  }
  console.log(red ? `✗ lang-toggle --selftest: ${red} planted faults went unseen` : `✓ lang-toggle --selftest: ${plants.length} planted faults caught`);
  return red ? 1 : 0;
}

try {
  if (process.argv.includes('--selftest')) process.exitCode = await selftest();
  else {
    const bad = await all(SOURCES);
    for (const b of bad) console.error('✗ ' + b);
    if (!bad.length) console.log('✓ lang-toggle: one pick, the device and the account agree, the emails follow');
    process.exitCode = bad.length ? 1 : 0;
  }
} catch (e) { console.error('harness error: ' + (e && e.stack || e)); process.exitCode = 2; }
