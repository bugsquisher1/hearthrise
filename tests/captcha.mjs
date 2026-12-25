#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/captcha.mjs — THE SECURITY CHECK BEFORE A SIGN-IN (src/net/captcha.js, src/net/auth.js, captchaFor).
//
//   node tests/captcha.mjs                          the rules
//   node tests/captcha.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Security check at sign-in - one pass a press, off without a key, never a locked door
// ci-run: node tests/captcha.mjs
// ci-run: node tools/mutant-gate.mjs node tests/captcha.mjs --mutate
//
// mutant-anchors: src/net/captcha.js src/net/auth.js src/net/supabase-bootstrap.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   CT-OFF     no Site Key: nothing is made, no file is asked for, and no call carries a pass
//   CT-EACH    signing in, signing up, the confirmation email again and a password reset each carry a pass of their own
//   CT-SENT    Cloudflare out of reach, refusing or silent: the press is sent without a pass, and the box is gone
//   CT-ASKED   someone asked to press the box is not timed out
//   CT-WORDS   the auth server's refusal reads as the check, never as a wrong password or a sent email
//   CT-CSP     play.html lets Cloudflare in exactly when there is a Site Key
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/captcha.mjs';
const KEY = '1x00000000000000000000AA';   // Cloudflare's published always-pass test key

/* a page with no DOM library: what captcha.js touches. `how(opts)` is Cloudflare's part, or null for a file that never comes. */
function page(how) {
  const seen = { scripts: [], boxes: [], removed: 0, renders: 0 }, timers = new Map();
  let ids = 0;
  const win = {
    setTimeout: (fn, ms) => { timers.set(++ids, { fn, ms }); return ids; },
    clearTimeout: (id) => { timers.delete(id); },
  };
  const el = (tag) => ({ tag, className: '', remove() { seen.boxes = seen.boxes.filter((b) => b !== this); } });
  win.document = { documentElement: { lang: 'en' }, createElement: el, querySelector: () => null, body: { appendChild: (b) => seen.boxes.push(b) },
    head: { appendChild: (s) => { seen.scripts.push(s.src);
      queueMicrotask(() => { if (!how) { s.onerror(); return; }
        win.turnstile = { render: (box, o) => { seen.renders++; queueMicrotask(() => how(o, seen.renders)); return 'w' + seen.renders; }, remove: () => { seen.removed++; } }; s.onload(); }); } } };
  /** run what waits, as if its time had come */
  seen.elapse = () => { for (const [id, t] of [...timers]) { timers.delete(id); t.fn(); } };
  seen.waiting = () => timers.size;
  return { win, seen };
}
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

async function pure(base) {
  const fails = [], imp = (p) => import(pathToFileURL(join(base, p)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const { createCaptcha, CAPTCHA_ORIGIN } = await imp('src/net/captcha.js'), { captchaFor, SUPABASE_CONFIG } = await imp('src/net/supabase-bootstrap.js');
  const { createAuth, AUTH_COPY } = await imp('src/net/auth.js');
  const store = () => ({ get: () => null, set() {}, remove() {}, forEach() {}, keys: () => [] });
  const authWith = (captcha, error = null) => {
    const sent = [], take = (name) => async (a, b) => { sent.push([name, ((b || a).options || b || {}).captchaToken || null]); return { data: { session: null }, error }; };
    const client = { auth: { signInWithPassword: take('sign-in'), signUp: take('sign-up'), resend: take('resend'), resetPasswordForEmail: take('reset'), onAuthStateChange: () => ({ data: {} }) } };
    return { sent, auth: createAuth({ client, device: store(), tab: store(), redirectTo: 'https://x/', captcha }) };
  };
  const presses = (auth) => [() => auth.signIn('a@b.co', 'password-1'), () => auth.signUp('a@b.co', 'password-1', 'password-1'), () => auth.resendConfirmation('a@b.co'), () => auth.requestReset('a@b.co')];
  const NAMES = ['sign-in', 'sign-up', 'resend', 'reset'];

  { // CT-OFF
    const { win, seen } = page(null);
    is('CT-OFF', captchaFor(win, ''), null, 'no Site Key');
    const { auth, sent } = authWith(null);
    auth.warm();
    for (const p of presses(auth)) await p();
    is('CT-OFF', [seen.scripts, sent], [[], NAMES.map((n) => [n, null])], 'with no check');
  }
  { // CT-EACH
    const { win, seen } = page((o, n) => o.callback('pass-' + n));
    const { auth, sent } = authWith(captchaFor(win, KEY));
    auth.warm();
    for (const p of presses(auth)) await p();
    is('CT-EACH', sent, NAMES.map((n, i) => [n, 'pass-' + (i + 1)]), 'the four calls');
    is('CT-EACH', [seen.scripts.length, seen.scripts[0].startsWith(CAPTCHA_ORIGIN + '/'), seen.boxes.length, seen.removed, seen.waiting()], [1, true, 0, 4, 0], 'the file asked for once, and what is left on the page');
  }
  for (const [what, how] of [['out of reach', null], ['refusing', (o) => o['error-callback']?.('600010')], ['on an old browser', (o) => o['unsupported-callback']?.()], ['silent', () => {}]]) { // CT-SENT
    const { win, seen } = page(how);
    const { auth, sent } = authWith(createCaptcha(win, KEY));
    const p = auth.signIn('a@b.co', 'password-1');
    await settle();
    if (what === 'silent') { seen.elapse(); await settle(); }   // the others say so themselves: nobody waits out the time
    is('CT-SENT', [sent, seen.boxes.length], [[['sign-in', null]], 0], 'Cloudflare ' + what);
    if (sent.length) await p;
  }
  { // CT-ASKED
    let asked = null;
    const { win, seen } = page((o) => { asked = o; o['before-interactive-callback']?.(); });
    const { auth, sent } = authWith(createCaptcha(win, KEY));
    const p = auth.signIn('a@b.co', 'password-1');
    await settle();
    seen.elapse();
    await settle();
    is('CT-ASKED', [sent.length, seen.boxes.length], [0, 1], 'while the box waits for a press');
    if (!asked) return fails.concat('CT-ASKED no box came up');
    asked.callback('pressed');
    await p;
    is('CT-ASKED', sent, [['sign-in', 'pressed']], 'once it is pressed');
  }
  for (const error of [{ code: 'captcha_failed', status: 400, message: 'captcha protection: request disallowed (timeout-or-duplicate)' }, { status: 500, message: 'captcha verification process failed' }]) { // CT-WORDS
    const said = [];
    for (const p of presses(authWith(null, error).auth)) said.push((await p()).message);
    is('CT-WORDS', said, NAMES.map(() => AUTH_COPY.captcha), error.code || 'an answer with no code');
  }
  { // CT-CSP
    const csp = (/http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"/.exec(readFileSync(join(ROOT, 'play.html'), 'utf8')) || ['', ''])[1];
    const lets = (d) => (csp.split(';').map((x) => x.trim()).find((x) => x.startsWith(d + ' ')) || '').includes(CAPTCHA_ORIGIN);
    is('CT-CSP', [lets('script-src'), lets('frame-src')], Array(2).fill(!!SUPABASE_CONFIG.captchaSiteKey), 'Cloudflare let in');
  }
  return fails;
}

const C = 'src/net/captcha.js', A = 'src/net/auth.js', B = 'src/net/supabase-bootstrap.js';
const MUTANTS = [
  ['CT-OFF the check runs with no key', B, '  if (!siteKey) return null;\n', ''],
  ['CT-EACH a sign-in carries no pass', A, 'password, options: await checked() }', 'password }'],
  ['CT-EACH a reset carries no pass', A, 'redirectTo: o.redirectTo, ...(await checked()) });', 'redirectTo: o.redirectTo });'],
  ['CT-EACH the box stays on the page', C, '    box.remove();\n', ''],
  ['CT-SENT a silent check holds the press for ever', C, 'win.setTimeout(() => done(null), CAPTCHA_WAIT_MS)', '0'],
  ['CT-SENT a refused check holds the press for ever', C, "'error-callback': no,", ''],
  ['CT-ASKED the box is timed out under the player\'s hand', C, "'before-interactive-callback': hold,", ''],
  ['CT-WORDS a refused check reads as a wrong password', A, "SIGN_IN_SAYS = new Set(['network', 'captcha',", "SIGN_IN_SAYS = new Set(['network',"],
  ['CT-WORDS a refused check reads as an email on its way', A, "if (key === 'network' || key === 'rateLimited' || key === 'captcha') return", "if (key === 'network' || key === 'rateLimited') return"],
  ['CT-CSP a key without the page letting Cloudflare in', B, "captchaSiteKey: ''", "captchaSiteKey: 'k'"],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'one pass a press, off without a key, never a locked door', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
