// ════════════════════════════════════════════════════════════════════════
// src/net/captcha.js — THE SECURITY CHECK BEFORE A SIGN-IN, A SIGN-UP OR AN ACCOUNT EMAIL (Cloudflare Turnstile, checked by Supabase Auth).
//
// Asked at the press, never before: most people see nothing, and one Cloudflare is unsure of sees its box over the button (interaction-only).
//   createCaptcha(win, siteKey)   { warm(), token() }; made by captchaFor (./supabase-bootstrap.js), which has none without a Site Key
//   warm()    fetches Cloudflare's file while the form is being filled in
//   token()   one pass, good for one call; null when Cloudflare could not be reached. The caller sends its press all the same: the auth server
//             decides, so a page with the check goes live before the server asks for it, and nobody is locked out in between
//
// SWITCHING IT ON, in this order (the other way round refuses every sign-in):
//   1. a Turnstile widget (Managed) for hearthrise.net and www.hearthrise.net; its Site Key is SUPABASE_CONFIG.captchaSiteKey (public by design)
//   2. play.html's Content-Security-Policy: https://challenges.cloudflare.com in script-src, and in a frame-src of its own (tests/captcha.mjs CT-CSP)
//   3. Cloudflare named in legal/PRIVACY_POLICY.md and its two translations
//   4. that release live, and `node tools/live-login.local.mjs` run once, so the live tools hold a login of their own
//   5. Supabase: Authentication, Bot and Abuse Protection, Turnstile, with the Secret Key (never in this repo). Off again is the same switch
// A login already held renews without the check. A page older than step 1 is told to reload.
// ════════════════════════════════════════════════════════════════════════
export const CAPTCHA_ORIGIN = 'https://challenges.cloudflare.com';
const SCRIPT = CAPTCHA_ORIGIN + '/turnstile/v0/api.js?render=explicit';
/** How long the file, and then a check nobody has to touch, may take before the press goes on without it. */
const CAPTCHA_WAIT_MS = 12000;

export function createCaptcha(win, siteKey) {
  const doc = win.document;
  let loading = null;

  function load() {
    if (win.turnstile) return Promise.resolve(win.turnstile);
    if (!loading) loading = new Promise((done) => {
      const s = doc.createElement('script');
      const end = () => { win.clearTimeout(late); if (!win.turnstile) { s.remove(); loading = null; } done(win.turnstile || null); };
      const late = win.setTimeout(end, CAPTCHA_WAIT_MS);
      s.src = SCRIPT;
      s.onload = end;
      s.onerror = end;
      doc.head.appendChild(s);
    });
    return loading;
  }

  async function token() {
    const api = await load();
    if (!api) return null;
    /* over the form's own button; with no form on screen (Delete Account asks for the password again), at the foot of the page */
    const box = doc.createElement('div'), press = doc.querySelector('.id-main, .auth-submit, [data-id-resend]');
    box.className = 'captcha-box' + (press ? '' : ' is-alone');
    if (press) press.before(box); else doc.body.appendChild(box);
    let id = null;
    const pass = await new Promise((done) => {
      let late = win.setTimeout(() => done(null), CAPTCHA_WAIT_MS);
      const hold = () => { win.clearTimeout(late); late = 0; };
      const no = () => { done(null); return true; };
      try {
        id = api.render(box, { sitekey: siteKey, appearance: 'interaction-only', size: 'flexible', theme: 'dark', retry: 'never',
          language: (doc.documentElement.lang || 'auto').toLowerCase(), callback: (v) => { hold(); done(v); },
          'before-interactive-callback': hold, 'error-callback': no, 'unsupported-callback': no });
      } catch (e) { no(); }
    });
    try { if (id !== null && id !== undefined) api.remove(id); } catch (e) { /* the box goes either way */ }
    box.remove();
    return pass;
  }

  return { warm: () => { load(); }, token };
}
