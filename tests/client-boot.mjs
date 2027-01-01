#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/client-boot.mjs — THE TWO PAGES, BOOTED IN A REAL CHROMIUM.
//
//   node tests/client-boot.mjs           the boot checks
//   node tests/client-boot.mjs --mutate  every planted defect must turn a check RED
//     [--shard=K/N]  every Nth mutant from the Kth (smoke.yml's in-page-41..43); [--only <fragment>]  the mutants whose name holds it
//   node tests/client-boot.mjs --selftest  the sweep itself: a thrown or hung arm is HARNESS and never ends the sweep (no browser)
//
// mutant-anchors: src/app/sign-in.js src/app/hero-create.js src/app/legal-reader.js src/styles/app.css src/data/outfits.js src/platform/load-shell.js play.html src/app/boot.js src/app/character-list.js src/app/world-pane.js src/net/auth.js src/world/world-boot.js src/world/view-sheets.js src/world/atlas.js src/world/render/canvas-backend.js src/world/prewarm.js src/render/images.js index.html src/app/closed-notice.js src/session/account-session.js src/app/auth-backdrop.js
//
// THE PURE HALF RUNS IN NODE (lane/c-rules-in-node 2026-11-20, architecture audit item 8): tests/client-boot-pure.mjs proves the logic
// half of B-7, B-11, B-17 and B-20 (the slot offer, the admission read, the keepalive put, the legal pages) and holds the 8 mutants
// planted in those modules, each caught there by the rule id that caught it here. Every rule below still runs in the page.
//
// The server is stubbed at the edges the client really uses: supabase-js (the
// vendored UMD is replaced by a fake whose auth keeps its session in the
// storage the client hands it, and whose channels a test can push frames
// into) and the two REST paths (/rest/v1/rpc/*, /functions/v1/hr-accrue).
// Nothing reaches the network.
//
//   N-1  hearthrise.net/ (index.html) is the static front page: open beta, Play, a real screenshot, Discord and the legal links, no app
//        script, one quiet way in that reaches the sign-in screen, and /prototypes/hunt-sim/ still serves
//   B-16 a slow first visit paints a loading shell (crest, line, a bar that moves) before the page's modules run; the first
//        screen takes over from it; a module that cannot load says so
//   B-19 ONE FILE NEVER DECIDES THE PAGE (live v0.2.83: float-menu.js answered 503 once and the page stopped until a reload): one 503 on a
//        file of the entry's graph, or on a preload nothing else imports yet, and the page boots with no press; a file that always fails ends
//        on the words and a Reload press after exactly two reloads, then stays there (the press is one more try, never a loop); a third
//        party's script reloads nothing; the World's module failing behind the first screen gets the same second go, and so does a
//        file of the game half (src/app/game-half.js, lane b-first-load) on the sign-in press, the form never waiting for one
//   B-1  play.html boots to the sign-in screen with zero console errors
//   B-2  sign in -> the characters screen lists the server's owned slots
//   B-3  Play -> the World pane (a canvas) and the shell mount for that character;
//        a pushed frame reaches that character's pane without an error; the World
//        downloads exactly the sheets the Common draws from (src/world/scene-sets.js),
//        never a hunting ground's (10-23: every sheet on Play, 2.32 MB)
//   B-12 A SCENE SWITCHES WHOLE: a hero in town starts hunting the Mill Cellar while
//        the one sheet the cellar adds is still on its way; the World keeps the
//        Common on screen until that sheet has arrived, then shows the cellar
//   B-13 A SHEET THAT LANDS AFTER ITS PANE IS GONE DOES NOTHING: a hero back from the
//        cellar waits on the Common's sheet, the pane is closed (Characters), the sheet
//        lands: the closed pane never wakes the hero's town presence (no walkers read)
//   B-14 THE TOWN'S SHEETS COME WITH THE ACCOUNT (perf lane 10-29: a cold Play waited 1.56 s
//        for them): none on the sign-in screen, the town's own sets on the characters screen
//        before any Play (src/world/prewarm.js), and the World never fetches one again
//   B-21 THE TOWN OPENS ON ITS VIEW (phone, first visit: Play waited 6.5 s for six sheets, the view drew two): with the other sheets held the
//        town opens and is painted, asks for nothing the view does not draw until the server has named its stand, then asks for all the others;
//        a view that draws a held sheet waits for it, a shadow falling off it does not (v0.2.97); a failed sheet, a read that never
//        answers and a sheet whose decode() never settles (v0.2.106) do not hold it shut (judged under a 10-minute hold, so never by the
//        limit); a view sheet that never comes (report #81) keeps it shut under SHEET_HOLD_MS and opens it, with placeholders, after. Its pixels: PB-VIEW
//   B-22 THE FACTION LOOKS COME WITH THE HERO WHO WEARS ONE (v0.2.142: `factionwear` loaded for everyone): a hero in colors and no
//        faction look fetches no file of the worn set (its manifest, sheet or masks) on the characters screen, in town, in the
//        Character window or its Outfit tab; the same hero puts the Flamebearer on (an envelope) and the World fetches the set and
//        draws the hero from it, no hero ever a stub box on the way (src/world/worn-sets.js, src/data/world/atlas-sets.js WORN_SETS)
//   B-25 THE HUNTING GROUNDS COME BEHIND THE TOWN (lane/town-perf-1217: 34 manifests and every ground's map ahead of the town's own art): with
//        one of the town's manifests held, no hunting ground's manifest or map is asked for; the town stands, they come; one the line
//        loses holds the Mill Cellar (an envelope) until it is asked for again, and the cellar opens with no stub box (hunt-door.js;
//        its rules one by one: tests/hunt-door.mjs)
//   B-15 A SESSION THAT ENDS WHILE THE TOWN PREWARM RUNS STOPS IT (v0.2.71 merge; run 41045835796: 6 sheets):
//        signed out with the atlas manifests still held, the page asks for no sheet afterwards
//   B-17 "WHILE YOU WERE AWAY" IS WRITTEN ON THE WAY OUT (beta cost 11-01: a put a minute per hero): a hunt on screen with a young
//        stamp writes nothing; hiding the page writes every open hero's stamp once, on a fetch that outlives the page; a page
//        flickering in and out of view writes no more; a page closed with no hide event (pagehide alone) still gets it out;
//        a hunt this page has not stamped yet is stamped at once, so a tab killed with no goodbye still has an answer
//   B-18 RESIDUE IN THE DEBOUNCE SURVIVES A RELOAD (coach's Got it, lost for 1.5 s after every press): Got it, reload at once, over a real
//        server (a real page's way out; Playwright's routes never see it): the server holds the read and the card stays dismissed. Since
//        the reads are the account's (1039, sent at once), the write a reload can lose is the residue's: Got it on the card that teaches
//        keeps the card it would raise quiet (coach.quiet, QA pass 16 A), and the reload at once must not lose it
//   B-23 THE HEARTH BEHIND THE ACCOUNT SCREENS (art audit 2026-11-19 §5: the sign-in stood on a black void): at Windows' 125 % the sign-in
//        and the characters screens stand on Hearth Square (assets/brand/hearth-square.png, 1024x640 art px) drawn at a whole number of
//        device px an art px, pixelated, fixed, under the scrim; it is asked for once, only after the crest has arrived, and Play leaves it
//   B-4  a second character opens beside the first (two topics, one strip)
//   B-24 A KEY AS THE HERO'S SCREEN COMES UP (QA pass 15): B pressed with the tab's press opens that hero's Bag once its screen is up
//   B-5  sign out -> the sign-in screen, and no copy of the session is left in
//        localStorage or sessionStorage (auth key, sb-*, the tab id, the heroes it had open)
//   B-6  a password-reset link (#type=recovery) opens the set-new-password screen; an email link that came back with an error (expired, used
//        twice, opened first by a mail scanner) lands on sign-in and says what to do, and its error does not stay in the address
//   B-7  A 403 hr_closed ANSWER SHOWS THE CLOSED NOTICE, NOT THE GAME, AND A NEXT STEP (an invitee's first screen, 2026-11-03): invite-only, signed
//        up, their own id and nothing else of the account, Copy puts it on the clipboard (a refused clipboard says so and leaves it selected);
//        Check again is off while it asks, says why on a no or on no answer, and once the server admits the account the page goes on to their
//        characters with no second sign-in; Sign out works; every press fits at 1366x768 and on a landscape phone
//   B-20 THE PRIVACY POLICY AND THE TERMS CAN BE READ FROM THE SIGN-IN SCREENS (2026-11-04), at 1366x768 and 667x375: the sign-in offers both;
//        Create account says "By creating an account you agree to the Terms of Service and the Privacy Policy." with both as links, every word
//        12 px or more and on the screen, without pushing Create account or Back off it; each opens OVER the screen (what was typed stays typed),
//        shows its own page (the wipe, and for the Privacy Policy the recording switch and "on by default") with no note to the owner in it, fits
//        the screen and scrolls, closes with Escape or Close and gives the focus back (the reader's Markdown escaping and https-only links, and the
//        server link's list of legal pages, are pure: tests/client-boot-pure.mjs B-20)
//   B-8  a hunting character (tests/fixtures/hunt-envelope.json) mounts the hunt
//        screen's panels (top bar, party, analyzer, bottom bar) with zero console
//        errors; the rules of each panel are tests/hunt-screen.mjs
//   B-9  ONE HERO FIRST (Tyler RD-Q6 a, 2026-11-22): an account with a hero lists it
//        and no empty slot (the rest come as recruits at Level 5); a RETURNING one-hero account (held session, new tab) plays it, no list (R-24). The screen names the hero and its
//        Level; a hero the server holds unnamed is listed beside it with Name hero, which opens the creation
//        step (Tyler 2026-10-20: a name and four colours, the hero enters town only
//        on Confirm; GR-24: a way to fight, none picked for the player): nothing is
//        sent until a way is picked and Enter town pressed, then ONE hr_create_hero for
//        that slot with the typed name, the picked colours and the set plays it. A RELOAD REOPENS
//        THE TAB'S HEROES (designer 10-30 #8: a hero picked once is never re-picked):
//        the shown hero is shown again and the other plays beside it, nothing pressed;
//        a fresh tab reopens the heroes the device played last (critic 12-21 P2-11), a device
//        with no record lists both heroes by name; once the server no longer holds the
//        shown hero a reload falls back to the characters screen. EVERY HERO IN THE
//        STRIP (Andy 2026-11-09: "refreshed ... only showed 3 chars"): a reload of a
//        tab that had only Tester open lists Fennick beside it as not open (Level from
//        the server, no bars, Play), one press plays and shows Fennick, and a reload
//        that reopens both never shows either as not open on the way; at the server's
//        play-at-once limit Fennick has no Play, and a press says why in one plain
//        line (12 px or more, on screen) and asks the server nothing
//   B-11b each hero row shows the hero's own figure at a whole 2x or more, at 1440x900, 922x423 and 667x375 (UI audit 2026-11-18)
//   B-11 FOUR HERO SLOTS FROM THE START (Tyler 2026-11-21), TWO HEROES IN THEM: the line over the roster says how many play at once,
//        nothing is for sale, and no empty slot is listed (Tyler RD-Q6 a: the company comes in one recruit press, in the game)
//   B-10 A SESSION THAT ENDS UNDER THE GAME (live 2026-10-20: a dead token sent 805 times):
//        every call answers 401 and the refresh is refused -> the sign-in screen with
//        "You were signed out. Sign in again.", no session copy left, and the dead
//        session sends no more than a handful of calls
//   B-25 A LOGIN THE AUTH SERVER CANNOT RENEW IS NOT A SIGN-OUT (audit 2026-12-17 client #1): an expired stored login with the auth
//        server out of reach shows Reconnecting and never the sign-in form; the network back, it goes on to the characters with no
//        password; a login the auth server refuses lands on sign-in with "You were signed out. Sign in again."
// ════════════════════════════════════════════════════════════════════════
// mutant-rule-functions: checks
// mutant-runner-functions: main sweep bounded selftest
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page, step "Client boot (play.html, index.html)"):
//  THE NEW CLIENT, BOOTED (2026-10-17). play.html in a real Chromium with
//  supabase-js and the two REST paths stubbed: sign-in, the characters
//  screen, the World pane + shell for a character, a second character
//  beside it, sign-out clearing every session copy, the reset link and the
//  closed-game notice; plus the static notice page at /. Its --mutate
//  (98 planted defects) runs in in-page-41..43, a third each.
// screen: tablet (the old sign-in card and hero list; a computer's are read by iron-entry and iron-entry-world)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, UID, serve, SDK_STUB, waitWin } from './_client-harness.mjs';
import { TOWN_NAME } from '../src/data/world/town/plan.js';
import { SHEET_HOLD_MS } from '../src/world/view-sheets.js';
import { seasonAt } from '../src/world/town-season.js';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { pressBar, rowIcon, pressAccount } from './_bar.mjs';
import { judge, verdict, report, exitOf, harnessFail, HARNESS } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { openManifest } from '../src/data/world/art-budget.js';
/* Level 10's total on the shipped curve (src/core/xp.js), never typed: the curve is data (lane/b-level-curve). */
const LEVEL_10_XP = (await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href)).charXpForLevel(10);
/* B-18's hero is past its first days: under Level 25 a Got it in town quiets nothing (src/shell/coach-rest.js firstTownOf, 2026-12-25), so nothing would wait
   in the debounce */
const LEVEL_26_XP = (await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href)).charXpForLevel(26);

/* account.max_concurrent is the server's concurrent limit (AccountSession.limit): without it one character plays. */
/* The server states the Level itself (hr_state_of's `level` block): stated for the XP a case names (./_server-level.mjs). */
function envelope(slot, version, extra) {
  return withServerLevel(Object.assign({ ok: true, version, now: '2026-10-17T00:00:00Z', state: { active_kind: 'idle', gold: 0 }, skills: {}, inventory: {}, hero_slots: [0, 1], account: { max_concurrent: 4 } }, extra || {}));
}

const HUNT = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));

/* The sheets a scene draws from, as the client derives them (src/world/scene-sets.js over the shipped manifests). */
async function sheetsOf(mapId) {
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const [{ ATLAS_SETS }, { WORLD_MAPS }, bookm, mapc, ter, ss] = await Promise.all(['src/data/world/atlas-sets.js', 'src/data/world/maps/index.js',
    'src/world/core/book.js', 'src/world/core/map-compile.js', 'src/data/world/drawn.js', 'src/world/scene-sets.js'].map(imp));
  const manifests = {};
  for (const s of ATLAS_SETS) manifests[s] = openManifest(JSON.parse(await readFile(join(ROOT, 'assets/world/atlas-' + s + '.json'), 'utf8')));
  const book = bookm.createBook(manifests);
  const tables = { materials: ter.MATERIALS, sprites: new Proxy(book.sprites, { get: (t, k) => t[k] || bookm.STUB_SPRITE }), openClasses: ter.OPEN_CLASSES, lights: ter.LIGHTS };
  const row = WORLD_MAPS.find((m) => m.id === mapId);
  const order = ss.sceneSets(mapc.compileMap(row, tables), row, book, tables);
  return { sets: order.slice().sort(), order, all: ATLAS_SETS };
}
const TOWN_SHEETS = await sheetsOf('town_common');
const CELLAR_SHEETS = await sheetsOf('mill_cellar');

/* Two stands for B-21, from what the shipped map draws around them: a quiet stand (below) with its
   sheets read over a little more than a phone's 422x195, so no camera detail can add one, and a stand whose small view is sure to draw the Havora sheet. */
/* THE PHONE'S WORLD FRAME in B-21's page (844x390): the canvas in device px, the zoom, and the bottom inset the HUD leaves in CSS px, as
   window.__world.stats() says there (dpr 1). B-21 reads the page's own and says so when it moves: re-pin it here then. */
/* H 290 -> 338 (UI audit 2026-11-18 #10): the place's row went into the top bar, so the phone's World is 48 px taller. */
const PHONE_FRAME = Object.freeze({ W: 826, H: 338, z: 2, bottom: 93 });
async function townStands() {
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const [{ ATLAS_SETS }, { WORLD_MAPS }, bookm, mapc, ter, comp, { STATIONS }, { FOLK }, { castBox }, cam] = await Promise.all(['src/data/world/atlas-sets.js', 'src/data/world/maps/index.js',
    'src/world/core/book.js', 'src/world/core/map-compile.js', 'src/data/world/drawn.js', 'src/world/core/compose.js', 'src/data/world/stations.js',
    'src/data/world/town/folk.js', 'src/world/core/shadows.js', 'src/world/core/camera.js'].map(imp));
  const manifests = {};
  for (const s of ATLAS_SETS) manifests[s] = openManifest(JSON.parse(await readFile(join(ROOT, 'assets/world/atlas-' + s + '.json'), 'utf8')));
  const book = bookm.createBook(manifests);
  const tables = { materials: ter.MATERIALS, sprites: new Proxy(book.sprites, { get: (t, k) => t[k] || bookm.STUB_SPRITE }), openClasses: ter.OPEN_CLASSES, lights: ter.LIGHTS };
  const map = mapc.compileMap(WORLD_MAPS.find((m) => m.id === 'town_common'), tables);
  const T = map.T || 32, ground = comp.groundOf(map, book, tables, T).tiles;
  const viewAt = (x, y, w, h) => ({ ox: Math.max(0, Math.min(map.w * T - w, Math.round(x * T - w / 2))), oy: Math.max(0, Math.min(map.h * T - h, Math.round(y * T - h / 2))), w, h });
  const drawn = (x, y, w, h) => {
    const view = viewAt(x, y, w, h);
    const f = comp.composeFrame(map, book, { hero: { x, y } }, view, tables, T);
    const out = new Set([book.frame('outfit_knight').set]);
    /* the townsfolk walk on the clock (src/world/town-folk.js) and any of them may stand in a first view: their sheets, as the hero's */
    for (const p of FOLK.town_common || []) out.add(book.frame(p.body).set);
    const meets = (d) => d.x < view.ox + w && d.x + d.w > view.ox && d.y < view.oy + h && d.y + d.h > view.oy;
    for (const l of [f.decals, f.sprites, f.raised]) for (const d of l) if (d.set && meets(d)) out.add(d.set);
    for (const sh of f.shadows) if (sh.type === 'cast') out.add(sh.sprite.set);
    for (const t of ground) if (t.x < view.ox + w && t.x + T > view.ox && t.y < view.oy + h && t.y + T > view.oy) out.add(t.set);
    return Array.from(out);
  };
  /* THE v0.2.97 CASE: a Havora sprite whose shadow the World's first frame lists but casts off the view, which must not hold the town for
     its sheet. Judged on the World's own frame (src/world/render/canvas-backend.js missing(): core/camera.js frameView over PHONE_FRAME,
     the view it sees, compose's list over the overscan), so only the shadow's fall decides it. */
  const shadowOff = (x, y) => {
    const F = PHONE_FRAME, k = 1 / F.z;
    const { view, plan } = cam.frameView({ x, y }, F.W / F.z, F.H / F.z, map, F.z, T, { inset: { left: 0, right: 0, top: 0, bottom: F.bottom * k }, keep: { x, y } });
    const seen = { ox: view.ox - plan.dx / F.z, oy: view.oy - plan.dy / F.z, w: F.W / F.z, h: F.H / F.z };
    const meets = (b) => b.x < seen.ox + seen.w && b.x + b.w > seen.ox && b.y < seen.oy + seen.h && b.y + b.h > seen.oy;
    return comp.composeFrame(map, book, { hero: { x, y } }, view, tables, T).shadows.some((sh) => sh.type === 'cast' && sh.sprite.set === 'havora' && !meets(castBox(sh.sprite, sh.m)));
  };
  const stand = (s, i) => ({ station: s.id, no: i + 1, x: s.stands[i][0], y: s.stands[i][1] });
  /* THE QUIET STAND: the first stand of the new hero's own station whose view leaves the Havora sheet out, so that sheet can be held behind it,
     and meets the v0.2.97 case. The stand a new hero takes (hearth_square #1) must leave the sheet out too (`first`): a new player's first phone
     view would wait for it. v0.2.138's ragged Hearth laid Havora scree in that view (sites.js (111, 45)); hearth-wings-139 took it out. Until
     2026-12-22 one stand was both; the front row before the fire (stations.js HEARTH_FRONT) has no Havora shadow just off its view, so the
     shadow is judged on the west flank, the new hero's stand until then. */
  const idle = STATIONS.filter((s) => s.kind === 'idle');
  const fits = (s, i) => { const [x, y] = s.stands[i], d = drawn(x, y, 440, 210); return !d.includes('havora') && shadowOff(x, y) ? Object.assign(stand(s, i), { drawn: d }) : null; };
  const first = Object.assign(stand(idle[0], 0), { drawn: drawn(idle[0].stands[0][0], idle[0].stands[0][1], 440, 210) });
  let quiet = null;
  for (let i = 0; i < idle[0].stands.length && !quiet; i++) quiet = fits(idle[0], i);
  if (!quiet) {
    let other = null;
    for (const s of STATIONS) { for (let i = 0; i < (s.stands || []).length && !other; i++) other = fits(s, i); if (other) break; }
    quiet = Object.assign({}, first, { off: true, other });
  }
  let onHavora = null;
  for (const s of STATIONS) { for (let i = 0; i < (s.stands || []).length && !onHavora; i++) if (drawn(s.stands[i][0], s.stands[i][1], 120, 80).includes('havora')) onHavora = stand(s, i); if (onHavora) break; }
  return { first, quiet, onHavora };
}
const TOWN_VIEWS = await townStands();
/* a set name may carry a hyphen (havora-floor: the first such set the town draws) */
const sheetOf = (url) => (/\/assets\/world\/atlas-([a-z0-9_-]+(?:\.\d+)?)\.png/.exec(url) || [])[1] || null;

async function stubServer(page, o) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const url = r.request().url();
    const body = JSON.parse(r.request().postData() || '{}');
    if (o.down) return r.abort();
    if (o.loadDown && (url.endsWith('/rpc/hr_load') || url.endsWith('/rpc/hr_boot'))) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' });   // B-9: the roster's read unanswered
    /* one put an account a burst (1183-presence-batch.sql): kept one row a hero, as each hero's patch rode it */
    if (o.puts && url.endsWith('/rpc/hr_put_client_states')) { for (const [slot, patch] of Object.entries(body.p_puts || {})) o.puts.push({ p_slot: Number(slot), p_patch: patch }); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); }
    if (o.revoked) { o.dead++; (o.deadNames || (o.deadNames = [])).push(url.split('?')[0].split('/').pop()); return r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'UNAUTHORIZED_ASYMMETRIC_JWT' }) }); }
    if (o.closed) return r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 'hr_closed', message: 'closed' }) });
    if (o.heroes) {   // a stateful account: { slot: name } heroes; hr_create_hero adds one, named (or names an `unnamed` one)
      const name = url.split('?')[0].split('/').pop();
      if (name === 'hr_create_hero') {
        o.created.push({ slot: body.p_slot, name: body.p_name, colors: body.p_colors, set: body.p_set });
        o.heroes[body.p_slot] = body.p_name;
        if (o.unnamed) delete o.unnamed[body.p_slot];
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, slot: body.p_slot, name: body.p_name, created: true }) });
      }
      if (o.slowReread) await new Promise((res) => setTimeout(res, o.slowReread));
      const slot = name === 'hr_load' ? body.p_slot : body.slot;
      const slots = o.slots || [0, 1];
      if (o.asked) o.asked.push(name + ':' + slot);   // B-9: what a press on a hero not open asked the server
      const account = { max_concurrent: o.maxConcurrent || 4, hero_slots_max: 4, hero_slot_offer: null };
      /* the start read (hr_boot, 1183-boot-one-read.sql): each owned slot's hr_load answer below, in one */
      if (name === 'hr_boot') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(bootAnswer(body, (at) => heroBody(at))) });
      if (name === 'hr_load' || name === 'hr-accrue') {
        const b = heroBody(slot);
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify(name === 'hr-accrue' ? Object.assign({ accrued: true }, b) : b) });
      }
      function heroBody(slot) {
        return o.heroes[slot] ? envelope(slot, 1, { name: o.heroes[slot], hero_slots: slots, account,
          /* THE ACCOUNT PURSE (one per account): every hero states it; a lagging hero states an older version. */
          state: { active_kind: 'idle', gold: o.purse !== undefined ? (o.lag && o.lag[slot] ? o.lag[slot].gold : o.purse) : 0,
            gold_v: o.purse !== undefined ? (o.lag && o.lag[slot] ? o.lag[slot].v : o.goldV) : 0, level_xp: LEVEL_10_XP },
          /* B-9h: a hero the server holds in an open hunt ({ slot: hunt id }) */
          ...(o.hunting && o.hunting[slot] ? { hunt: { session_id: '5d1c0f2e-0000-4000-8000-00000000000' + slot, hunt_id: o.hunting[slot], ended: false } } : {}),
          /* B-17: a hunt this page stamped before, so it also holds the hunt's start the end card reads (summary-recorder.js stampStart, v0.2.138):
             without it every load writes that start, a put the first hide then falls inside the debounce of (CharacterSession.flushResidue) */
          ...(o.stamped ? { client_state: { awaySeen: { s: '5d1c0f2e-0000-4000-8000-00000000000' + slot, at: Date.parse('2026-10-17T00:00:00Z') - (o.stampedMin || 5) * 60000, xp: LEVEL_10_XP },
            huntStart: { s: '5d1c0f2e-0000-4000-8000-00000000000' + slot, lv: 10, sk: {} } } } : {}) })
          /* B-9: a hero the server holds with no claimed name (hr_load needs_name): the roster lists it, its press names it */
          : o.unnamed && o.unnamed[slot] ? { ok: false, error: 'needs_name', slot, hero_slots: slots, account }
          : { ok: false, error: 'no_character', hero_slots: slots };
      }
    }
    /* B-22: what the hero wears ({ worn, base, owned }, the `outfit` section), when a case names it */
    const worn = o.outfit ? { outfit: o.outfit } : undefined;
    /* the start read (hr_boot, 1183-boot-one-read.sql): each slot's hr_load answer below, in one */
    if (url.endsWith('/rpc/hr_boot')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(bootAnswer(body, (at) => (o.hunt ? Object.assign({}, HUNT, { version: 1 }) : envelope(at, 1, worn)))) });
    if (url.endsWith('/rpc/hr_load')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(o.hunt ? Object.assign({}, HUNT, { version: 1 }) : envelope(body.p_slot, 1, worn)) });
    if (url.split('?')[0].endsWith('/functions/v1/hr-accrue')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(Object.assign({ accrued: true }, o.hunt ? Object.assign({}, HUNT, { version: 2 }) : envelope(body.slot, 2, worn))) });
    /* the chat's history, empty: an answer without `lines` is one the chat asks for again, 3 s, 6 s, 12 s later (chat-store.js _oweSoon), and B-5
       counted a retry that fell just before its press (run 51938242877) */
    if (url.endsWith('/rpc/hr_chat_recent')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, lines: [] }) });
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await pinFonts(page);
}

/* HOW SLOW THIS MACHINE IS NOW, 1 on a quiet one: every game file fetched once more, and a fixed piece of work, against their time on a quiet 4-core cloud machine
   (1.0 to 1.3 s; 1.4 to 2.0 s with two other suites beside it). What a game file does when it runs can't slow this, only its weight can, and weight has its own
   ceilings (module-preload MP-6, build-site SITE-10). Never under 1. */
const QUIET_FETCH_MS = 1100, FRESH_TAB_MS = 4000;
const slowness = async (page) => Math.max(1, await page.evaluate(async () => {
  const t = performance.now(), { GAME_MODULES } = await import('/src/app/game-modules.js');
  await Promise.all(GAME_MODULES.map((f) => fetch('/' + f + '?slow=' + t).then((r) => r.text())));
  for (let i = 0, x = 1; i < 3e6; i++) x = (x * 1103515245 + 12345) % 2147483648;
  return performance.now() - t;
}) / QUIET_FETCH_MS);
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
/* a window by its hotkey, every open one closed first: true once it is built */
async function openPane(page, key, id) {
  for (let i = 0; i < 4 && await page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])').length > 0); i++) {
    await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);
  }
  await page.keyboard.press(key);
  return waitWin(page, id, 3000);
}
/* wait, for a page that reloads itself: a navigation under a waitForFunction answers false at once. */
const until = async (page, fn, arg, ms = 60000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((k) => setTimeout(k, 200))) {
    try { if (await page.evaluate(fn, arg)) return true; } catch (e) { /* the page is on its way to the next load */ }
  }
  return false;
};

/* `leaving`: run B-17 and B-18 too. Together about 20 s a run: --mutate runs them for their own mutants and the clean control only, or
   36 mutants add 12 minutes to a 30-minute CI job (smoke.yml in-page, measured 14.2). `notice`: B-7's whole walk, the same way (with no flag, the notice's arrival only).
   `reloads`: B-19, the same way. */
/* A mutant needs ONE red rule: its run stops at the first. 61 mutants ran every rule, 57 of the 70 minutes v0.2.84's whole run took (41697486160). */
const STOP = Symbol('first red');
async function checks(overrides, leaving = true, notice = true, reloads = true, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) fails.push = function (...a) { Array.prototype.push.apply(this, a); throw STOP; };
  const { server, port } = await serve(overrides);
  const base = 'http://127.0.0.1:' + port;
  const browser = armLease = await leaseBrowser(chromium);   // bounded() closes it when the arm outlives ARM_DEADLINE_MS
  try {
    const fresh = async (o = {}, viewport = { width: 1280, height: 720 }) => {
      const ctx = await browser.newContext({ viewport });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      await stubServer(page, o);
      return { ctx, page, errors };
    };

    /* mutant-rules-start */
    { // N-1
      const { ctx, page, errors } = await fresh();
      await page.goto(base + '/', { waitUntil: 'load' });
      const n = await page.evaluate(() => ({ link: !!document.querySelector('a[href="https://discord.gg/NH44eMUYDK"]'),
        text: document.body.innerText, scripts: Array.from(document.scripts).map((s) => s.getAttribute('src')) }));
      if (!n.link || !/open beta/i.test(n.text) || !/Anyone can make an account/.test(n.text)) fails.push('N-1 the front page lost its copy or Discord link');
      /* audit 2026-12-17 launch #14: sign-up is open, so the front page never says it is closed or coming */
      if (/coming soon|have an invite|opening date|\$\d/i.test(n.text)) fails.push('N-1 the front page says something untrue (coming soon, invites, a date or a price): ' + JSON.stringify(n.text.slice(0, 200)));
      const fp = await page.evaluate(() => ({ shot: (() => { const i = document.querySelector('img.front-shot'); return !!i && i.complete && i.naturalWidth > 0; })(),
        legal: ['legal/PRIVACY_POLICY.md', 'legal/TERMS_OF_SERVICE.md'].every((h) => !!document.querySelector('a[href^="' + h + '"]')) }));
      if (!/© \d{4} Hearthrise\. All rights reserved\./.test(n.text)) fails.push('N-1 the front page lost its rights line');
      if (!fp.shot) fails.push('N-1 the front page\'s screenshot of the game did not load');
      if (!fp.legal) fails.push('N-1 the front page has no Privacy Policy or Terms link');
      /* the picture is the party of four a new player starts with, said so in every language (2026-12-27: it showed one hero in the old interface) */
      const alts = await page.evaluate(() => ['alt', 'data-pt-alt', 'data-pl-alt'].map((k) => (document.querySelector('img.front-shot') || document.body).getAttribute(k) || ''));
      if (![/party of four/, /quatro heróis/, /czterech bohaterów/].every((want, i) => want.test(alts[i]))) fails.push('N-1 the front page\'s picture is not described as a party of four: ' + JSON.stringify(alts));
      const nf = await page.request.get(base + '/404.html');
      const nfText = nf.status() === 200 ? await nf.text() : '';
      if (!/Page not found/.test(nfText) || !/href="\/play\.html"/.test(nfText)) fails.push('N-1 the site has no 404 page of its own with a way in (' + nf.status() + ')');
      if (n.scripts.some((s) => !/^src\/platform\/(https-upgrade|sw-killswitch|storage|language|front-day)\.js\?v=\d[\d.]*$/.test(String(s)))) fails.push('N-1 the notice page loads an app script: ' + n.scripts.join(', '));
      /* the way in is read off the page (the rule); a press on a link that is there and still throws is the harness's */
      if (!(await page.isVisible('a[href="play.html?new"]'))) fails.push('N-1 someone who typed the bare domain has no Play button');
      else await page.click('a[href="play.html?new"]').catch((e) => fails.push(harnessFail('N-1 the press on the way in', e)));
      /* The client page itself answers; its boot is B-1's and B-16's rule, and how long 372 modules take on a busy disk is the machine's. */
      if (!(await wait(page, () => /\/play\.html$/.test(location.pathname) && document.querySelector('form[data-auth="create"]'), null, 60000))) fails.push('N-1 Play does not open Create Account for a new visitor: ' + page.url());
      /* ...and Sign In on a device that has signed in before (third party audit 69) */
      await page.evaluate(() => globalThis.HearthriseStorage.set('hr-signed-in-here', '1')); await page.reload();
      if (!(await wait(page, () => document.querySelector('form[data-auth="sign-in"]'), null, 60000))) fails.push('N-1 Play does not open Sign In for a returning player');
      const hs = await page.request.get(base + '/prototypes/hunt-sim/');
      if (hs.status() !== 200) fails.push('N-1 /prototypes/hunt-sim/ answered ' + hs.status());
      if (errors.length) fails.push('N-1 console errors: ' + errors.join(' | '));
      await ctx.close();
    }

    { // B-16 A SLOW FIRST VISIT SEES A SHELL (old-laptop player 10-31: plain black until all 346 modules had arrived): with the page's
      // entry module held on the wire, the crest, the line and the bar are on screen and the page has painted; the bar
      // moves as modules land; the sign-in screen takes over from it. A module that cannot load says so.
      const { ctx, page, errors } = await fresh();
      let free = null;
      const held = new Promise((r) => { free = r; });
      await page.route('**/src/app/boot.js*', async (r) => { await held; return r.fallback(); });
      await page.goto(base + '/play.html', { waitUntil: 'commit' });
      const shown = await wait(page, () => { const s = document.querySelector('.boot-shell'), l = s && s.querySelector('.boot-shell-line'), i = s && s.querySelector('img');
        return s && l && /Loading Hearthrise/.test(l.textContent) && s.getBoundingClientRect().width > 0 && i && getComputedStyle(s).display !== 'none'
          && performance.getEntriesByName('first-contentful-paint').length > 0; });
      if (!shown) fails.push('B-16 with the modules still on their way nothing was painted: no crest and no "Loading Hearthrise" on screen');
      const bar = await wait(page, () => { const f = document.querySelector('.boot-shell-fill'); return f && parseFloat(f.style.width) > 0; });
      if (!bar) fails.push('B-16 the loading bar never moved as the modules landed');
      /* THE BAR TELLS THE TRUTH (QA pass 14: it read full at 20 s and 40 s while nothing could be used): with the entry held, every other
         file of the page in, the bar stays inside the page's own share (load-shell.js SIGN_IN_SHARE), never near full */
      await wait(page, () => performance.getEntriesByType('resource').some((e) => /\/src\/platform\/storage\.js/.test(e.name)) && document.readyState !== 'loading' || performance.now() > 4000);
      await page.waitForTimeout(500);
      const width = await page.evaluate(() => parseFloat((document.querySelector('.boot-shell-fill') || { style: {} }).style.width) || 0);
      if (width >= 50) fails.push('B-16 with the entry still on its way the loading bar read ' + width + '% (nothing can be used yet)');
      if (await page.$('form[data-auth="sign-in"]')) fails.push('B-16 the sign-in screen came before its module');
      free();
      /* 372 modules on a busy disk: how fast they land is the machine's, not this rule's (read red twice with other lanes running) */
      if (!(await wait(page, () => document.querySelector('form[data-auth="sign-in"]') && !document.querySelector('.boot-shell'), null, 30000))) fails.push('B-16 the shell did not give way to the sign-in screen');
      if (errors.length) fails.push('B-16 console errors: ' + errors.join(' | '));
      await ctx.close();
      /* a module that cannot load says so (the wait never runs for ever), once the page's own second goes are spent (B-19) */
      const dead = await fresh();
      await dead.page.route('**/src/app/boot.js*', (r) => r.abort());
      await dead.page.goto(base + '/play.html', { waitUntil: 'commit' });
      if (!(await until(dead.page, () => /could not finish loading/.test((document.querySelector('.boot-shell-line') || {}).textContent || '')))) fails.push('B-16 a module that could not load left the shell saying it is still loading');
      await dead.ctx.close();
    }

    if (reloads) { // B-19
      const FAILS = (s) => '**/' + s + '*';
      const answer503 = (r) => r.fulfill({ status: 503, contentType: 'text/plain', body: 'Service Unavailable' });
      /* The page's own document loads, counted off the wire. */
      const docsOf = (page) => { const seen = { n: 0 }; page.on('request', (q) => { if (q.isNavigationRequest() && q.frame() === page.mainFrame()) seen.n++; }); return seen; };
      const atSignIn = (page) => until(page, () => document.querySelector('form[data-auth="sign-in"]') && !document.querySelector('.boot-shell'));
      /* A file of the entry's graph (the entry's own script fails), and a classic script from before the tab store has loaded (the verdict waits for the parse). */
      for (const [tag, file] of [['a file of the entry\'s graph', 'src/app/legal-reader.js'], ['a classic script', 'src/vendor/supabase-js-']]) {
        const s = await fresh();
        const docs = docsOf(s.page);
        let hits = 0, healed = false;
        /* Chrome 158 (Chromium build 1243) asks again for a module whose preload failed (build 1234, Playwright's pin, keeps the failure in the module map): the page's import got
           the file in the same document, so the page needed no reload and must take none (want 1); a file only a new load can bring, 2 */
        await s.page.route(FAILS(file), (r) => { if (++hits > 1 && docs.n === 1) healed = true; return hits === 1 ? answer503(r) : r.fallback(); });
        await s.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
        if (!(await atSignIn(s.page))) fails.push('B-19 [' + tag + '] one 503 on ' + file + ' stopped the page: ' + JSON.stringify((await s.page.evaluate(() => document.body.innerText)).slice(0, 120)));
        else {
          if (healed) await s.page.waitForTimeout(1500);   // past the first reload's pause (load-shell.js RETRY_PAUSES): none may come under the player
          const want = healed ? 1 : 2;
          if (docs.n !== want) fails.push('B-19 [' + tag + '] the page took ' + docs.n + ' document load(s), want ' + want);
        }
        if (!hits) fails.push('B-19 [' + tag + '] CONTROL: the route never answered');
        await s.ctx.close();
      }
      /* A stylesheet, lost twice (QA 2026-12-17: one lost windows.css and every window stood unstyled until a reload by hand): asked for again in
         its own place, the page never reloaded. */
      {
        const s = await fresh();
        const docs = docsOf(s.page);
        let hits = 0;
        await s.page.route(FAILS('src/styles/windows.css'), (r) => (++hits === 1 ? answer503(r) : hits === 2 ? r.abort('connectionreset') : r.fallback()));
        await s.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
        const order = () => Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((l) => { let n = 0; try { n = l.sheet.cssRules.length; } catch (e) { /* not landed */ } return (n ? '' : '!') + l.href.replace(/^.*\/|\?.*$/g, ''); });
        const back = await until(s.page, () => Array.from(document.querySelectorAll('link[href*="styles/windows.css"]')).some((l) => { try { return l.sheet.cssRules.length > 0; } catch (e) { return false; } }));
        const got = (await s.page.evaluate(order)).join(' ');
        if (!back) fails.push('B-19 [a stylesheet] a lost windows.css never comes back: ' + got);
        else if (!/hunt\.css windows\.css app\.css/.test(got)) fails.push('B-19 [a stylesheet] the sheets changed order: ' + got);
        if (docs.n !== 1) fails.push('B-19 [a stylesheet] the page reloaded under the player (' + docs.n + ' document loads)');
        if (hits < 2) fails.push('B-19 [a stylesheet] CONTROL: the route answered ' + hits + ' time(s)');
        await s.ctx.close();
      }
      /* A preload nothing has imported yet, failing with the shell up (the entry held, so the link's own error is the only word of it):
         one of the sign-in screen's, the only preloads the page itself names (the game's are boot.js's to ask for). */
      {
        const s = await fresh();
        const docs = docsOf(s.page);
        let go = null;
        const shellUp = new Promise((k) => { go = k; });
        await s.page.route(FAILS('src/app/boot.js'), async (r) => { if (docs.n > 1) return r.fallback(); await new Promise(() => {}); });
        await s.page.route(FAILS('src/app/legal-reader.js'), async (r) => { if (docs.n > 1) return r.fallback(); await shellUp; return answer503(r).catch(() => {}); });
        await s.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
        await until(s.page, () => document.querySelector('.boot-shell') && document.readyState !== 'loading');
        go();
        if (!(await atSignIn(s.page))) fails.push('B-19 [a preload] one 503 on a preload stopped the page');
        else if (docs.n !== 2) fails.push('B-19 [a preload] the page took ' + docs.n + ' document load(s), want 2');
        await s.ctx.close();
      }
      /* A file lost while the shell is up, and the form there all the same: nothing reloads under the player, and no go is spent (v0.3.60's full run,
         2026-12-31: a busy machine cancelled the game half's preloads, and the form came and then the page reloaded). One of the game half's (added after
         the page's own) never plans a reload; one the page names itself plans it, and gives the go back. The pause is drawn out, so a slow machine's form is in time. */
      for (const own of [false, true]) {
        const tag = 'B-19 [a lost file ' + (own ? 'the page names' : 'of the game half') + ']';
        const s = await fresh();
        const docs = docsOf(s.page);
        let lost = null;
        const gone = new Promise((k) => { lost = k; });
        await s.page.addInitScript((own) => {
          const later = window.setTimeout;
          window.setTimeout = (f, ms, ...a) => later(f, ms === 800 ? 6000 : ms, ...a);
          const add = () => { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = '/src/lost-on-the-way.js'; l.addEventListener('error', () => { later(() => { document.title = 'lost'; }, 50); }); document.head.appendChild(l); };
          if (own) { const seen = new MutationObserver(() => { if (document.head) { seen.disconnect(); add(); } }); seen.observe(document, { childList: true, subtree: true }); }
          else document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') add(); });
        }, own);
        let up = null;
        const shellUp = new Promise((k) => { up = k; });   // the shell's script listens by then
        await s.page.route(FAILS('src/lost-on-the-way.js'), async (r) => { await shellUp; return answer503(r).catch(() => {}); });
        await s.page.route(FAILS('src/app/boot.js'), async (r) => { await gone; return r.fallback(); });
        await s.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
        await until(s.page, () => document.querySelector('.boot-shell') && document.readyState !== 'loading');
        up();
        if (!(await until(s.page, () => document.title === 'lost' && !!document.querySelector('.boot-shell') && document.readyState !== 'loading'))) fails.push(tag + ' CONTROL: it was never lost with the shell up');
        const spent = () => s.page.evaluate(() => Object.keys(sessionStorage).filter((k) => /loadRetry/.test(k)).map((k) => sessionStorage.getItem(k)).join());
        if (own && !(await until(s.page, () => Object.keys(sessionStorage).some((k) => /loadRetry/.test(k) && /:1\b/.test(sessionStorage.getItem(k)))))) fails.push(tag + ' CONTROL: no reload was on its way');
        if (!own && await spent()) fails.push(tag + ' a reload was planned for a file no screen waits for: ' + await spent());
        lost();
        if (!(await atSignIn(s.page))) fails.push(tag + ' the form never came');
        await s.page.waitForTimeout(6500);
        if (docs.n !== 1) fails.push(tag + ' the page reloaded under the player (' + docs.n + ' document loads)');
        else if (/:[1-9]/.test(await spent())) fails.push(tag + ' the reload that never ran still counts: ' + await spent());
        await s.ctx.close();
      }
      /* Always down: exactly two reloads, then the words and the press, and it stays there. */
      const down = await fresh();
      const docs = docsOf(down.page);
      await down.page.route(FAILS('src/app/legal-reader.js'), answer503);
      await down.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
      const said = (page) => page.evaluate(() => { const b = document.querySelector('.boot-shell-again');
        return { words: /could not finish loading/.test((document.querySelector('.boot-shell-line') || {}).textContent || ''), press: !!b, seen: !!b && getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)' }; });
      if (!(await until(down.page, () => !!document.querySelector('.boot-shell-again')))) fails.push('B-19 a file that always fails never ended on the Reload press: ' + JSON.stringify(await said(down.page)) + ' after ' + docs.n + ' loads');
      else {
        const first = await said(down.page);
        if (!first.words) fails.push('B-19 the Reload press stands without the words');
        /* The images may be what is not arriving: the press draws itself (read off the screenshot: the gold plate's text alone was dark on dark). */
        if (!first.seen) fails.push('B-19 the Reload press has no fill of its own');
        const after = docs.n;
        await down.page.waitForTimeout(4000);
        if (after !== 3 || docs.n !== 3) fails.push('B-19 a file that always fails took ' + after + ' then ' + docs.n + ' document loads, want exactly 3 and no more');
        const box = await down.page.locator('.boot-shell-again').boundingBox();
        await down.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        for (let i = 0; i < 60 && docs.n < 4; i++) await down.page.waitForTimeout(250);
        if (docs.n < 4) fails.push('B-19 the Reload press did not reload the page');
        else {
          await until(down.page, () => !!document.querySelector('.boot-shell-again'));
          await down.page.waitForTimeout(4000);
          if (docs.n !== 4) fails.push('B-19 the press took ' + docs.n + ' document loads in all, want 4: one press, one try');
        }
      }
      await down.ctx.close();
      /* A third party's script failing reloads nothing. */
      const other = await fresh();
      const otherDocs = docsOf(other.page);
      let letBoot = null;
      const bootHeld = new Promise((k) => { letBoot = k; });
      await other.page.route('https://cdn.example.test/**', (r) => r.fulfill({ status: 503, body: '' }));
      /* The entry held, so the shell is up and listening when the third party's script fails. */
      await other.page.route(FAILS('src/app/boot.js'), async (r) => { await bootHeld; return r.fallback(); });
      await other.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
      await until(other.page, () => document.querySelector('.boot-shell') && document.readyState !== 'loading');
      const refused = await other.page.evaluate(() => new Promise((k) => { const x = document.createElement('script'); x.onerror = () => k(true); x.onload = () => k(false); x.src = 'https://cdn.example.test/tracker.js'; document.head.appendChild(x); }));
      if (!refused) fails.push('B-19 CONTROL: the third party\'s script did not fail');
      await other.page.waitForTimeout(3500);
      if (otherDocs.n !== 1) fails.push('B-19 a third party\'s failing script reloaded the page: ' + otherDocs.n + ' document loads');
      letBoot();
      if (!(await atSignIn(other.page))) fails.push('B-19 a third party\'s script stopped the page');
      await other.ctx.close();
      /* A file of the game half (the incident's own float-menu.js; src/app/game-half.js), held past the sign-in screen and then
         down for this first page: the form waits for none of the game's files, and the sign-in press gets the page's own
         second go, which signs back in to the characters screen. */
      {
        const s = await fresh();
        const docs = docsOf(s.page);
        let hits = 0, free = null, downAt = 1;
        const held = new Promise((k) => { free = k; });
        await s.page.route(FAILS('src/shell/windows/float-menu.js'), async (r) => { if (docs.n !== downAt) return r.fallback(); hits++; await held; return answer503(r).catch(() => {}); });
        await s.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
        if (!(await atSignIn(s.page))) fails.push('B-19 [the game half] the sign-in screen waited on a file of the game');
        else {
          free();
          await s.page.fill('input[name=email]', 'qa@example.test');
          await s.page.fill('input[name=password]', 'not-a-real-password');
          await s.page.click('.auth-submit');
          if (!(await until(s.page, () => document.querySelector('[data-app="play"], [data-app="create"]')))) fails.push('B-19 [the game half] a game file failing once left the page off the characters screen: ' + JSON.stringify((await s.page.evaluate(() => document.body.innerText)).slice(0, 160)));
          else if (docs.n !== 2) fails.push('B-19 [the game half] a game file failing once took ' + docs.n + ' document load(s), want 2');
          else {
            /* the same loss on a signed-in player's reload, where the shell does wait for the game: one second go, back to the characters */
            downAt = 3; const before = hits;
            await s.page.reload({ waitUntil: 'commit', timeout: 60000 });
            for (let i = 0; i < 240 && docs.n < 4; i++) await s.page.waitForTimeout(250);
            if (!(await until(s.page, () => document.querySelector('[data-app="play"], [data-app="create"]')))) fails.push('B-19 [the game half, signed in] a game file failing once left a reload off the characters screen: ' + JSON.stringify((await s.page.evaluate(() => document.body.innerText)).slice(0, 160)));
            else if (docs.n !== 4) fails.push('B-19 [the game half, signed in] a game file failing once took ' + (docs.n - 2) + ' document load(s), want 2');
            if (hits === before) fails.push('B-19 [the game half, signed in] CONTROL: the route never answered');
          }
        }
        if (!hits) fails.push('B-19 [the game half] CONTROL: the route never answered');
        free();
        await s.ctx.close();
      }
      /* The World's module, failing behind the first screen: the hero's Play reloads by itself, and the hero stands in the World. */
      const late = await fresh({ heroes: { 0: 'Tester' }, created: [] });
      const lateDocs = docsOf(late.page);
      let free = null;
      const held = new Promise((k) => { free = k; });
      /* Held past the first screen, then down for as long as this first page lasts: the preload and the import alike. */
      await late.page.route(FAILS('src/world/world-boot.js'), async (r) => { if (lateDocs.n > 1) return r.fallback(); await held; return answer503(r); });
      await late.page.goto(base + '/play.html', { waitUntil: 'commit', timeout: 60000 });
      if (!(await atSignIn(late.page))) fails.push('B-19 the sign-in screen waited on the World\'s module');
      else {
        await late.page.fill('input[name=email]', 'qa@example.test');
        await late.page.fill('input[name=password]', 'not-a-real-password');
        await late.page.click('.auth-submit');
        await wait(late.page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
        free();
        await late.page.waitForTimeout(2500);   // past the first reload's pause (load-shell.js RETRY_PAUSES), or a reload under the player would still be on its way
        if (lateDocs.n !== 1) fails.push('B-19 a preload failing behind the first screen reloaded the page under the player');
        await late.page.click('[data-app="play"][data-slot="0"]');
        if (!(await until(late.page, () => document.querySelector('#panel-world canvas')))) fails.push('B-19 the World\'s module failing once left the hero out of the World: ' + JSON.stringify((await late.page.evaluate(() => document.body.innerText)).slice(0, 160)));
        else if (lateDocs.n !== 2) fails.push('B-19 the World\'s module took ' + lateDocs.n + ' document load(s), want 2');
      }
      free();
      await late.ctx.close();
    }

    { // B-1 .. B-5
      const { ctx, page, errors } = await fresh();
      const sheets = new Set(), asks = new Map();
      page.on('request', (q) => { const s = sheetOf(q.url()); if (s) { sheets.add(s); asks.set(s, (asks.get(s) || 0) + 1); } });
      /* every image the page points at a sheet (an image cache hit makes no request, so the network alone cannot tell
         a held sheet from one loaded again): render/images.js loads each sheet once per page */
      await page.addInitScript(() => {
        const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        const loads = window.__sheetLoads = {};
        Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); },
          set(v) { const m = /\/assets\/world\/atlas-([a-z0-9_-]+(?:\.\d+)?)\.png/.exec(String(v)); if (m) loads[m[1]] = (loads[m[1]] || 0) + 1; d.set.call(this, v); } });
      });
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      if (!(await wait(page, () => document.querySelector('form[data-auth="sign-in"]')))) fails.push('B-1 no sign-in screen');
      const atSignIn = [...sheets].sort().join();
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      if (!(await wait(page, () => document.querySelectorAll('[data-app="play"]').length === 2))) fails.push('B-2 the characters screen did not list the two owned slots');
      /* B-14 (perf lane 10-29): the town's sheets are asked for on the characters screen, before any Play (src/world/prewarm.js) */
      for (let i = 0; i < 300 && sheets.size < TOWN_SHEETS.sets.length; i++) await page.waitForTimeout(50);   // a loaded runner: up to 15 s
      const beforePlay = [...sheets].sort().join();
      if (atSignIn) fails.push('B-14 the sign-in screen already asked for the sheets ' + atSignIn + ' (only an account fetches art)');
      if (beforePlay !== TOWN_SHEETS.sets.join()) fails.push('B-14 on the characters screen the page had asked for the sheets "' + beforePlay + '", not the town\'s ' + TOWN_SHEETS.sets.join() + ' (src/world/prewarm.js)');
      await page.click('[data-app="play"][data-slot="0"]');
      if (!(await wait(page, () => document.querySelector('#panel-world[data-slot="0"] .world-stage canvas') && document.querySelector('.hs-shell')))) fails.push('B-3 the World pane or the shell did not mount');
      const pushed = await page.evaluate((uid) => { const t = 'hr:' + uid + ':0'; const c = window.__hub.channels[t];
        if (!c) return 'no topic ' + t;
        return c.events && c.events.frame && c.status ? 'ok' : 'topic ' + t + ' has no frame handler or status callback'; }, UID);
      if (pushed !== 'ok') fails.push('B-3 ' + pushed);
      await page.waitForTimeout(300);
      const now = seasonAt(Date.now());   // the season's one small sheet comes behind the first view, in its dates only
      const got = [...sheets].filter((s) => !(now && s === now.set)).sort().join(), want = TOWN_SHEETS.sets.join();
      if (got !== want || TOWN_SHEETS.sets.length >= TOWN_SHEETS.all.length) fails.push('B-3 in the Common the World downloaded the sheets ' + got + ' (it draws from ' + want + ' of ' + TOWN_SHEETS.all.length + ')');
      const twice = [...asks].filter(([, n]) => n > 1).map(([s, n]) => s + ' x' + n);
      if (twice.length) fails.push('B-14 a sheet asked for before Play was fetched again by the World: ' + twice.join(', '));
      const loads = await page.evaluate(() => window.__sheetLoads || {});
      const again = Object.entries(loads).filter(([, n]) => n > 1).map(([k, n]) => k + ' x' + n);
      if (again.length) fails.push('B-14 a sheet the prewarm loaded was loaded again by the World (an image per load, not the held one): ' + again.join(', '));
      /* B-4 SIGN OUT STAYS WHERE IT WAS PRESSED (Andy 2026-11-06: "sometimes I sign out and it brings me to my character list"): on a
         desktop the strip's tools rode behind the hero tabs, so a tab arriving or a hero's status changing slid Characters under a
         pointer aimed at Sign Out. They stand against the icon row the strip keeps clear of (its padding), at one tab and at two, on
         a 1920 px screen (at 1280 the icon row leaves the strip no room to slide in). Sign Out and Character list are the Menu's now
         (8b.4, lane/ux-first-screen-2), so the strip's one press, All characters, is the one measured. */
      const toolsAt = async () => {
        await wait(page, () => document.querySelector('.hs-launchers') && document.querySelector('nav.char-strip').style.paddingRight);
        await page.setViewportSize({ width: 1920, height: 1080 });
        const read = () => page.evaluate(() => {
          const gap = Math.round(document.querySelector('.hs-launchers').getBoundingClientRect().left - document.querySelector('nav.char-strip .char-strip-tools').getBoundingClientRect().right);
          return gap >= 0 && gap <= 16 ? 'against the icon row' : 'the strip\'s tools end ' + gap + ' px left of the icon row';
        });
        /* the strip reads the icon row's new width a frame or more after the resize: a busy machine took longer than 100 ms (full run 51891152351) */
        let at = '';
        for (let k = 0; k < 30 && at !== 'against the icon row'; k++) { await page.waitForTimeout(100); at = await read(); }
        await page.setViewportSize({ width: 1280, height: 720 });
        return at;
      };
      const oneTab = await toolsAt();
      if (oneTab !== 'against the icon row') fails.push('B-4 with one hero tab, ' + oneTab + ': the tools ride the tabs, and a press aimed at one lands on another when a tab grows');
      if (await page.$('nav.char-strip [data-app="sign-out"], nav.char-strip [data-app="characters"]')) fails.push('B-4 Sign Out or Character list stands in the strip again, beside the hero tabs (8b.4: the Menu\'s)');
      await pressAccount(page, 'characters');
      if (!(await wait(page, () => document.querySelector('[data-app="play"][data-slot="1"]')))) fails.push('B-4 no way back to the characters screen');
      else {
        await page.click('[data-app="play"][data-slot="1"]');
        const two = await wait(page, (uid) => document.querySelectorAll('.char-tab[data-app="show"]').length === 2
          && window.__hub.channels['hr:' + uid + ':0'] && window.__hub.channels['hr:' + uid + ':1']
          && document.querySelector('#panel-world[data-slot="1"]'), UID);
        if (!two) fails.push('B-4 a second character did not open beside the first');
        else { const twoTabs = await toolsAt(); if (twoTabs !== 'against the icon row') fails.push('B-4 with two hero tabs, ' + twoTabs + ': the tools moved with the tabs'); }
        /* B-4 ON A PHONE EACH HERO HAS A TAB YOU CAN PRESS (first-hour play 2026-10-31: at 922x423 the tools and the icon row
           left each tab 12 px; no hero could be seen or switched to, and Invite to party starts on that tab). */
        await page.setViewportSize({ width: 922, height: 423 });
        const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('.char-tab[data-app="show"]')).map((b) => Math.round(b.getBoundingClientRect().width)));
        await page.setViewportSize({ width: 1280, height: 720 });
        if (tabs.length !== 2 || tabs.some((w) => w < 44)) fails.push('B-4 on a 922x423 phone the hero tabs are ' + tabs.join(' and ') + ' px wide, too narrow to press');
      }
      /* B-5 SIGN OUT PLAYS NO HERO ON ITS WAY OUT: with hero 0 shown and closed first, the next hero was shown in its place (a
         settle) and the chat re-read for it, after the press. Only the heroes' leaves and their last residue belong to a sign-out. */
      /* Hero 0 is shown through the strip's own click handler (boot.js's one listener on the page root), and B-5 waits for it to be
         shown, not for a sleep. A trusted mouse press here, straight after B-4's seven window resizes, waited 30 s for the renderer to
         take it with the tab visible, stable and hit-tested (run 44379537315, the clean control; 506 presses at up to 8x CPU never
         took a second locally). B-5 is the sign-out, not the press: the strip's presses are B-9's. */
      /* B-24 A KEY AS THE HERO'S SCREEN COMES UP (QA pass 15: the first hotkey within about a second of a switch was lost, 2 of 3): B pressed
         in the same breath as the tab opens that hero's Bag once its screen is up; Escape shuts it again for B-5 */
      await page.dispatchEvent('.char-tab[data-app="show"][data-slot="0"]', 'click').catch(() => {});
      await page.keyboard.press('b');
      if (!(await wait(page, () => document.querySelector('#panel-world[data-slot="0"] [data-hs-win="inventory"]:not(.is-leaving)'), null, 8000))) fails.push('B-24 B pressed as hero 0\'s screen came up was lost: no Bag');
      await page.keyboard.press('Escape');
      await wait(page, () => !document.querySelector('[data-hs-win="inventory"]'), null, 3000);
      if (!(await wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.char-tab[data-app="show"][data-slot="0"].is-shown'))))
        fails.push('HARNESS B-5: a press on hero 0\'s tab did not show hero 0, so the sign-out below would start from the other hero');
      const asked = [];
      let out = 0;
      const onAsk = (q) => { const m = /\/rest\/v1\/rpc\/([a-z_]+)|\/functions\/v1\/(hr-accrue)/.exec(q.url()); if (m) asked.push({ n: m[1] || m[2], late: out > 0 }); };
      page.on('request', onAsk);
      /* hero 0's own reads on being shown (its settle, and the chat's catch-up as its topics join) are over before B-5 counts: quiet for
         1.2 s, not a fixed 400 ms, which a loaded runner outlasted (run 51910674927) */
      for (let seen = -1, i = 0; i < 12 && seen !== asked.length; i++) { seen = asked.length; await page.waitForTimeout(1200); }
      asked.length = 0;
      await page.evaluate(() => { window.__hub.left = []; });   // the topics this press leaves, in order
      await pressAccount(page, 'sign-out');
      if (!(await wait(page, () => document.querySelector('form[data-auth="sign-in"]')))) fails.push('B-5 sign-out did not return to sign-in');
      out = 1;
      await page.waitForTimeout(2500);   // past a town keepalive's pollMs (2 s): a hero still standing would ask again
      page.off('request', onAsk);
      const shown = asked.filter((a) => a.n === 'hr-accrue' || a.n === 'hr_chat_recent').map((a) => a.n);
      const later = asked.filter((a) => a.late).map((a) => a.n);
      if (shown.length) fails.push('B-5 a Sign Out press showed the next hero on its way out: ' + shown.join(', '));
      if (later.length) fails.push('B-5 after the sign-in screen the page still asked the server ' + later.join(', '));
      const left = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]
        .filter((k) => k === 'hr-auth' || k.startsWith('hr-auth-') || k.startsWith('sb-') || k === 'hr-tab-id' || k === 'hr-open' || k === 'hearthrise:supabaseSession'));
      if (left.length) fails.push('B-5 session copies left after sign-out: ' + left.join(', '));
      const topics = await page.evaluate(() => Object.keys(window.__hub.channels));
      if (topics.length) fails.push('B-5 character topics still joined after sign-out: ' + topics.join(', '));
      /* ...and the social side (the whispers inbox, any chat channel) leaves before the first hero does, so nothing social follows a
         hero while every hero closes. Read from the order the stub saw the topics left (__hub.left), not from the network. */
      const order = await page.evaluate(() => window.__hub.left || []);
      const firstHero = order.findIndex((t) => /^hr:/.test(t)), social = order.filter((t) => !/^hr:/.test(t));
      if (firstHero < 0 || !social.length) fails.push('B-5 harness: the sign-out left ' + (order.join(', ') || 'no topic') + ' (a hero topic and a social one are needed to read the order)');
      else if (order.slice(firstHero).some((t) => !/^hr:/.test(t))) fails.push('B-5 a hero closed before the social side ended: topics left in the order ' + order.join(', '));
      if (errors.length) fails.push('B-1 console errors in B-1..B-5: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-23 THE HEARTH BEHIND THE ACCOUNT SCREENS (art audit 2026-11-19 §5: the sign-in stood on a black void). At Windows' 125 %.
      const c2 = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25 });
      const p2 = await c2.newPage();
      const errors = [];
      p2.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      p2.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      await stubServer(p2, {});
      /* the crest held on the wire for 2 s (a slow phone's first visit): the loading shell and the sign-in screen are up without it, and
         the picture must still wait for it. Unheld, the shell's own crest has arrived before the sign-in screen and the order proves nothing. */
      await p2.route('**/assets/brand/hearthrise-crest.png*', async (r) => { await new Promise((k) => setTimeout(k, 2000)); await r.fallback(); });
      /* A GC BETWEEN THE PICTURE'S LOAD AND ITS DRAW (next run 44891464929, clean control: "backdrop asked, backdrop asked"): an Image the
         page let go was collected before the stylesheet drew its url(), and the stylesheet fetched the picture again, on GC timing alone.
         Pinned, not retried: the page's first --auth-backdrop is held, a full GC runs (CDP), then it is set, so every run meets the
         worst order and the picture must still be asked for once (auth-backdrop.js holds it for the page's life). */
      await p2.addInitScript(() => {
        const set = CSSStyleDeclaration.prototype.setProperty;
        CSSStyleDeclaration.prototype.setProperty = function (name, value, prio) {
          if (name === '--auth-backdrop' && !window.__applyBackdrop) { const self = this; window.__applyBackdrop = () => set.call(self, name, value, prio); return; }
          return set.call(this, name, value, prio);
        };
      });
      const seen = [];   // the crest's arrival and the picture's ask, in the order the page made them
      /* a slow line: the crest is on its way until the form has stood 1.5 s, so a picture asked for too early is asked before it */
      await p2.route(/hearthrise-crest\.png/, async (r) => { await wait(p2, () => document.querySelector('form[data-auth="sign-in"]')); await new Promise((k) => { setTimeout(k, 1500); }); await r.continue().catch(() => {}); });
      p2.on('requestfinished', (q) => { if (/hearthrise-crest\.png/.test(q.url())) seen.push('crest in'); });
      p2.on('request', (q) => { if (/hearth-square\.png/.test(q.url())) seen.push('backdrop asked'); });
      /* what an account screen's backdrop draws: the picture, its size in DEVICE px over the art's 1024 x 640, under a scrim */
      const drawn = () => p2.evaluate(() => {
        const app = document.getElementById('app'), b = getComputedStyle(app, '::before'), s = getComputedStyle(app, '::after');
        const [w, h] = b.backgroundSize.split(',')[0].split(' ').map((v) => parseFloat(v) * devicePixelRatio);
        return { url: /hearth-square\.png/.test(b.backgroundImage), k: [w / 1024, h / 640], pixelated: b.imageRendering === 'pixelated',
          fixed: b.position === 'fixed', scrim: s.content !== 'none' && s.backgroundColor !== 'rgba(0, 0, 0, 0)', state: app.dataset.backdrop || '' };
      });
      const whole = (d) => d.url && d.k[0] === d.k[1] && Number.isInteger(d.k[0]) && d.k[0] >= 1 && d.pixelated && d.fixed && d.scrim;
      /* the worst order, every run: a full GC while the picture is loaded and not yet drawn, then the draw and two frames, so any second
         ask is on the wire before the count is read (answers nothing) */
      const gcThenDraw = async () => {
        const cdp = await c2.newCDPSession(p2);
        await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); await cdp.detach();
        await p2.evaluate(() => new Promise((k) => { window.__applyBackdrop(); requestAnimationFrame(() => requestAnimationFrame(k)); }));
      };
      await p2.goto(base + '/play.html', { waitUntil: 'load' });
      if (!(await wait(p2, () => document.querySelector('form[data-auth="sign-in"]')))) fails.push('B-23 no sign-in screen');
      else if (!(await wait(p2, () => typeof window.__applyBackdrop === 'function'))) fails.push('B-23 the sign-in screen stands on a black void: the Hearth picture never loaded (src/app/auth-backdrop.js)');
      else if ((await gcThenDraw()) || !(await wait(p2, () => document.getElementById('app').dataset.backdrop === 'shown'))) fails.push('B-23 the sign-in screen stands on a black void: no Hearth Square behind the crest and the card (src/app/auth-backdrop.js)');
      else {
        const d = await drawn();
        if (!whole(d)) fails.push('B-23 the Hearth behind the sign-in is not drawn whole: ' + JSON.stringify(d) + ' (a whole number of device px an art px, pixelated, fixed, under the scrim)');
        if (seen[0] !== 'crest in' || seen.filter((x) => x === 'backdrop asked').length !== 1) fails.push('B-23 the backdrop was asked for before the crest had arrived, or more than once: ' + seen.join(', '));
        const size = await p2.evaluate(async () => { const i = new Image(); i.src = getComputedStyle(document.getElementById('app'), '::before').backgroundImage.match(/url\("([^"]+)"\)/)[1]; await i.decode(); return i.naturalWidth + 'x' + i.naturalHeight; });
        if (size !== '1024x640') fails.push('B-23 the backdrop picture is ' + size + ', not the 1024x640 art px app.css draws it at');
        await p2.fill('input[name=email]', 'qa@example.test');
        await p2.fill('input[name=password]', 'not-a-real-password');
        await p2.click('.auth-submit');
        if (!(await wait(p2, () => document.querySelectorAll('[data-app="play"]').length === 2))) fails.push('B-23 the characters screen did not come');
        else {
          const c = await drawn();
          if (!whole(c)) fails.push('B-23 the characters screen lost the Hearth behind it: ' + JSON.stringify(c));
          if (seen.filter((x) => x === 'backdrop asked').length !== 1) fails.push('B-23 the characters screen asked for the backdrop again: ' + seen.join(', '));
          await p2.click('[data-app="play"][data-slot="0"]');
          if (!(await wait(p2, () => document.querySelector('#panel-world[data-slot="0"] .world-stage canvas')))) fails.push('B-23 Play did not open the World');
          else if ((await drawn()).url) fails.push('B-23 the still picture of the Hearth stays behind the live World after Play');
        }
      }
      if (errors.length) fails.push('B-23 console errors: ' + errors.slice(0, 3).join(' | '));
      await c2.close();
    }

    { // B-6
      const { ctx, page } = await fresh();
      await page.goto(base + '/play.html#access_token=x&type=recovery', { waitUntil: 'load' });
      if (!(await wait(page, () => document.querySelector('form[data-auth="set-password"]')))) fails.push('B-6 a reset link did not open the set-new-password screen');
      await ctx.close();
      /* The link that did not work: what the auth server sends back for one expired, used twice, or opened first by a mail scanner. */
      const dead = await fresh();
      await dead.page.goto(base + '/play.html#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired', { waitUntil: 'load' });
      await wait(dead.page, () => document.querySelector('form[data-auth="sign-in"]'));
      const said = await dead.page.evaluate(() => ({ line: document.querySelector('.auth-message')?.textContent || '', hash: location.hash }));
      if (!/expired or was already used/.test(said.line) || !/Forgot password\?/.test(said.line)) fails.push('B-6 a dead email link lands on sign-in with ' + JSON.stringify(said.line));
      if (said.hash) fails.push('B-6 a dead email link stays in the address: ' + JSON.stringify(said.hash));
      /* The email typed once stays typed: a wrong password, then Forgot your password, never asks for it again. */
      await dead.page.fill('input[name=email]', 'stranger@example.test');
      await dead.page.click('[data-auth-go="forgot"]');
      const onForgot = await dead.page.inputValue('form[data-auth="forgot"] input[name=email]');
      await dead.page.click('[data-auth-go="sign-in"]');
      const onSignIn = await dead.page.inputValue('form[data-auth="sign-in"] input[name=email]');
      if (onForgot !== 'stranger@example.test' || onSignIn !== 'stranger@example.test') fails.push('B-6 the typed email did not follow the screens: ' + JSON.stringify([onForgot, onSignIn]));
      /* "Not confirmed" is not a circle: a confirmation link lasts an hour, so the screen offers a new one, and only then. */
      const again = await dead.page.evaluate(async () => {
        const { renderAuthScreen } = await import(location.origin + '/src/app/sign-in.js');
        const box = document.createElement('div'); document.body.append(box);
        const tick = () => new Promise((r) => setTimeout(r, 0));
        const asked = [];
        let answer = { ok: false, message: 'wrong password' };
        renderAuthScreen(box, { signIn: async () => answer, resendConfirmation: async (e) => { asked.push(e); return { ok: true, message: 'on its way' }; } }, 'sign-in', {}, 'a@b.co');
        const form = box.querySelector('form'), press = () => box.querySelector('[data-auth-resend]');
        const shown = () => !!press() && press().getClientRects().length > 0;
        const out = { first: shown() };
        form.dispatchEvent(new Event('submit', { cancelable: true })); await tick();
        out.wrong = shown();
        answer = { ok: false, unconfirmed: true, message: 'not confirmed' };
        form.dispatchEvent(new Event('submit', { cancelable: true })); await tick();
        out.unconfirmed = shown();
        if (out.unconfirmed) press().click();
        await tick();
        out.asked = asked.slice(); out.said = box.querySelector('.auth-message').textContent;
        /* SENT AGAIN FROM THE SCREEN A SIGN-UP ENDS ON (2026-12-18: offered only after a failed sign-in): there at once, off for the server's minute, then on */
        const now0 = Date.now; let ahead = 0; Date.now = () => now0() + ahead;
        const ask = async (signUp, resend) => { asked.length = 0; renderAuthScreen(box, { signUp: async () => signUp, resendConfirmation: async (e) => { asked.push(e); return resend; } }, 'create', { signedIn() {} }, 'c@d.co');
          box.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await tick(); };
        const state = () => (shown() ? press().textContent + (press().disabled ? ' off' : ' on') : 'none');
        const turn = async (s) => { ahead += s * 1000; await new Promise((r) => setTimeout(r, 1100)); };
        out.up = [];
        await ask({ ok: false, message: 'refused' }, null); out.up.push(state());
        await ask({ ok: true, signedIn: true, message: '' }, null); out.up.push(state());
        await ask({ ok: true, message: 'sent' }, { ok: true, message: 'again' }); out.up.push(state());
        press()?.click(); await tick(); out.up.push(asked.length);
        await turn(60); out.up.push(state());
        press()?.click(); await tick(); out.up.push(asked.join(), box.querySelector('.auth-message').textContent, state());
        await ask({ ok: true, message: 'sent' }, { ok: false, message: 'too soon', wait: 42 }); await turn(60);
        press()?.click(); await tick(); out.up.push(state());
        await ask({ ok: true, message: 'sent' }, { ok: false, message: 'an hour' }); await turn(60);
        press()?.click(); await tick(); out.up.push(state(), box.querySelector('.auth-message').textContent);
        Date.now = now0;
        box.remove();
        return out;
      });
      if (again.first || again.wrong || !again.unconfirmed || again.asked.join() !== 'a@b.co' || again.said !== 'on its way') fails.push('B-6 a new confirmation link: ' + JSON.stringify(again));
      const R = 'Send the email again', WANT = ['none', 'none', R + ' (60s) off', 0, R + ' on', 'c@d.co', 'again', R + ' (60s) off', R + ' (42s) off', R + ' on', 'an hour'];
      if (JSON.stringify(again.up) !== JSON.stringify(WANT)) fails.push('B-6 the email again after a sign-up: ' + JSON.stringify(again.up));
      await dead.ctx.close();
    }

    { // B-20 THE PRIVACY POLICY AND THE TERMS CAN BE READ FROM THE SIGN-IN SCREENS (2026-11-04: no screen linked them)
      for (const [w, h] of [[1366, 768], [667, 375]]) {
        const tag = '[' + w + 'x' + h + '] ';
        const { ctx, page, errors } = await fresh({}, { width: w, height: h });
        try {
        await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
        await wait(page, () => document.querySelector('form[data-auth="sign-in"]'), null, 60000);
        const onSignIn = await page.evaluate(() => [...document.querySelectorAll('.auth-legal [data-auth-legal]')].map((b) => b.getAttribute('data-auth-legal')).join());
        if (onSignIn !== 'privacy,terms,credits') fails.push('B-20 ' + tag + 'the sign-in screen does not offer the Privacy Policy, the Terms and Credits: ' + JSON.stringify(onSignIn));
        /* Credits (audit 2026-12-17 launch #9): the icons' authors under CC BY 3.0, loaded when opened */
        else {
          await page.click('[data-auth-legal="credits"]');
          if (!(await wait(page, () => { const c = document.querySelector('.auth-doc-body [data-credits]'); return !!c && /Lorc/.test(c.innerText) && /CC BY 3\.0/.test(c.innerText); }, null, 15000)))
            fails.push('B-20 ' + tag + 'Credits did not open from the sign-in screen with the icons\' authors and license');
          await page.keyboard.press('Escape');
          /* named here, then put right: the steps below press what Credits would leave covered or gone */
          if (!(await wait(page, () => !document.querySelector('.auth-doc'), null, 3000))) fails.push('B-20 ' + tag + 'Credits did not close with Escape');
          else if (!(await page.$('[data-auth-go="create"]'))) fails.push('B-20 ' + tag + 'Credits took the sign-in form away');
          if ((await page.$('.auth-doc')) || !(await page.$('[data-auth-go="create"]'))) {
            await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
            await wait(page, () => document.querySelector('[data-auth-go="create"]'), null, 60000);
          }
        }
        await page.click('[data-auth-go="create"]');
        const sheet = await page.evaluate(() => {
          const l = document.querySelector('.auth-legal');
          const r = (e) => { const b = e.getBoundingClientRect(); return b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5; };
          return { text: l ? l.innerText.replace(/\s+/g, ' ').trim() : '', shown: !!l && l.getClientRects().length > 0, px: l ? parseFloat(getComputedStyle(l).fontSize) : 0,
            links: l ? [...l.querySelectorAll('[data-auth-legal]')].map((b) => [b.getAttribute('data-auth-legal'), parseFloat(getComputedStyle(b).fontSize), r(b)]) : [],
            submit: r(document.querySelector('.auth-submit')), back: r(document.querySelector('[data-auth-go="sign-in"]')), across: document.scrollingElement.scrollWidth - innerWidth };
        });
        if (sheet.text !== 'Creating an account means agreeing to the Terms of Service and the Privacy Policy.' || !sheet.shown) fails.push('B-20 ' + tag + 'Create account does not say what pressing it means: ' + JSON.stringify(sheet.text));
        if (sheet.px < 12 || sheet.links.length !== 2 || sheet.links.some(([, px, on]) => px < 12 || !on)) fails.push('B-20 ' + tag + 'the legal line or its links are under 12 px or off the screen: ' + JSON.stringify([sheet.px, sheet.links]));
        if (!sheet.submit || !sheet.back || sheet.across > 0) fails.push('B-20 ' + tag + 'the legal line pushed Create account or Back to sign in off the screen (' + sheet.across + ' px across)');
        await page.fill('input[name=email]', 'new@example.test');
        await page.fill('input[name=password]', 'not-a-real-password');
        await page.fill('input[name=confirm]', 'not-a-real-password');
        for (const [which, title, wants] of [['terms', 'Terms of Service', [/Gold, items and purchases/, /Testing and resets/, /may be reset at any time during development/]],
          ['privacy', 'Privacy Policy', [/Share Session Recordings/, /off by default/, /Session recordings/, /may be reset at any time during development/]]]) {
          if (!(await page.$('[data-auth-legal="' + which + '"]'))) { fails.push('B-20 ' + tag + 'there is no link to the ' + title + ' on the screen'); continue; }
          await page.click('[data-auth-legal="' + which + '"]');
          if (!(await wait(page, () => { const b = document.querySelector('.auth-doc-body'); return !!b && b.innerText.length > 200; }, null, 15000))) { fails.push('B-20 ' + tag + title + ' did not load'); continue; }
          const doc = await page.evaluate(() => {
            const card = document.querySelector('.auth-doc-card'), body = document.querySelector('.auth-doc-body'), close = document.querySelector('.auth-doc-close');
            const b = card.getBoundingClientRect(), c = close.getBoundingClientRect();
            return { title: document.querySelector('.auth-doc-name').textContent, text: body.innerText, px: parseFloat(getComputedStyle(body).fontSize), html: body.innerHTML,
              fits: b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5, close: c.top >= 0 && c.bottom <= innerHeight && c.left >= 0 && c.right <= innerWidth,
              scrolls: body.scrollHeight > body.clientHeight, focus: document.activeElement === close, across: document.scrollingElement.scrollWidth - innerWidth };
          });
          if (doc.title !== title) fails.push('B-20 ' + tag + 'the reader says ' + JSON.stringify(doc.title) + ', want ' + title);
          for (const re of wants) if (!re.test(doc.text)) fails.push('B-20 ' + tag + title + ' does not say ' + re);
          if (/OWNER AND LAWYER|<!--|-->|\[LAUNCH DATE\]/.test(doc.text + doc.html)) fails.push('B-20 ' + tag + title + ' shows a note to the owner, or a launch-date placeholder, to players');
          if (!doc.fits || !doc.close || doc.across > 0 || !doc.scrolls || doc.px < 12 || !doc.focus) fails.push('B-20 ' + tag + title + ' reader: ' + JSON.stringify({ fits: doc.fits, close: doc.close, across: doc.across, scrolls: doc.scrolls, px: doc.px, focus: doc.focus }));
          const kept = await page.evaluate(() => ['email', 'password', 'confirm'].map((n) => (document.querySelector('input[name=' + n + ']') || {}).value).join('|'));
          if (kept !== 'new@example.test|not-a-real-password|not-a-real-password') fails.push('B-20 ' + tag + 'opening ' + title + ' lost what was typed: ' + JSON.stringify(kept));
          await (which === 'terms' ? page.keyboard.press('Escape') : page.click('.auth-doc-close', { timeout: 3000 }).catch(() => {}));
          if (!(await wait(page, () => !document.querySelector('.auth-doc'), null, 3000))) fails.push('B-20 ' + tag + title + ' did not close');
          else if (!(await page.evaluate((k) => document.activeElement && document.activeElement.getAttribute('data-auth-legal') === k, which))) fails.push('B-20 ' + tag + 'closing ' + title + ' did not give the focus back to its link');
        }
        /* (the reader's Markdown rules, legalHtml, and the server link's path list, readLegal, are pure: tests/client-boot-pure.mjs B-20) */
        if (errors.length) fails.push('B-20 ' + tag + 'console errors: ' + errors.slice(0, 3).join(' | '));
        } catch (e) {   // a step that throws is HARNESS (tests/_mutant-verdict.mjs), never B-20's catch and never the end of the run
          if (e === STOP) throw e;
          fails.push(harnessFail('B-20 ' + tag.trim(), e));
        } finally { await ctx.close().catch(() => {}); }
      }
    }

    { // B-8
      const { ctx, page, errors } = await fresh({ hunt: true });
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      const ids = ['hunt-topbar', 'party', 'analyzer', 'action-bar'];
      const up = await wait(page, (w) => w.every((id) => document.querySelector('[data-hs-widget="' + id + '"] .hh-panel, [data-hs-widget="' + id + '"] .ht-bar, [data-hs-widget="' + id + '"] .hb-bar')), ids);
      if (!up) fails.push('B-8 the hunt panels did not mount for a hunting character');
      else if (!(await wait(page, () => document.querySelectorAll('.hp-m').length === 2))) fails.push('B-8 the party board did not list the two heroes the server sent');
      await page.waitForTimeout(400);
      if (errors.length) fails.push('B-8 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    if (leaving) { // B-17 the away stamp goes on the way out, for every open hero
      const opened = async (stamped) => {
        const o = { heroes: { 0: 'Tester', 1: 'Runner' }, hunting: { 0: 'mill_cellar', 1: 'mill_cellar' }, created: [], puts: [], stamped };
        const f = await fresh(o);
        /* what each put asked of the browser, and a page hidden on demand (document.hidden is not ours to set in a headless page) */
        await f.page.addInitScript(() => {
          const real = window.fetch;
          window.__kept = [];
          window.fetch = (u, i) => { if (String(u).endsWith('/rpc/hr_put_client_states')) window.__kept.push(!!(i && i.keepalive)); return real(u, i); };
          let hidden = false;
          Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
          window.__hide = (on) => { hidden = on; document.dispatchEvent(new Event('visibilitychange')); };
        });
        await f.page.goto(base + '/play.html', { waitUntil: 'load' });
        await wait(f.page, () => document.querySelector('form[data-auth="sign-in"]'));
        await f.page.fill('input[name=email]', 'qa@example.test');
        await f.page.fill('input[name=password]', 'not-a-real-password');
        await f.page.click('.auth-submit');
        await wait(f.page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
        await f.page.click('[data-app="play"][data-slot="0"]');
        await wait(f.page, () => document.querySelector('.char-tab[data-slot="1"]'));
        await f.page.waitForTimeout(2500);   // past the residue's debounce
        return Object.assign(f, { o });
      };
      const stamps = (o) => o.puts.filter((p) => p.p_patch && p.p_patch.awaySeen);
      const seen = (o) => stamps(o).map((p) => p.p_slot).sort().join();

      try {
      const a = await opened(true);
      if (stamps(a.o).length) fails.push('B-17 a hunt on screen wrote its stamp with no one leaving: ' + JSON.stringify(stamps(a.o)));
      await a.page.evaluate(() => window.__hide(true));
      await a.page.waitForTimeout(400);
      if (seen(a.o) !== '0,1') fails.push('B-17 hiding the page did not write each open hero\'s stamp: slots [' + seen(a.o) + ']');
      const kept = await a.page.evaluate(() => window.__kept);
      if (!kept.length || !kept.every(Boolean)) fails.push('B-17 the stamp was not sent on a fetch that outlives the page: ' + JSON.stringify(kept));
      for (let i = 0; i < 6; i++) { await a.page.evaluate((h) => window.__hide(h), i % 2 === 0 ? false : true); await a.page.waitForTimeout(40); }
      await a.page.waitForTimeout(2000);   // past the debounce: what a hide held back would have gone by now
      if (stamps(a.o).length !== 2) fails.push('B-17 a page flickering in and out of view wrote ' + stamps(a.o).length + ' stamps, not its first 2');
      if (a.errors.length) fails.push('B-17 console errors: ' + a.errors.slice(0, 3).join(' | '));
      await a.ctx.close();

      /* A RELOAD ON THE HEELS OF A RETURN KEEPS THE AWAY CARD (played 2026-11-04: reloaded 0.6 s and 2 s after Play, the next load said nothing): left within its reading time, the
         card is still owed: no stamp moves and its id is not filed as seen. Past the reading time it counts as read. */
      const owed = { heroes: { 0: 'Tester' }, hunting: { 0: 'mill_cellar' }, created: [], puts: [], stamped: true, stampedMin: 60, slots: [0] };
      const r = await fresh(owed);
      await r.page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(r.page, () => document.querySelector('form[data-auth="sign-in"]'));
      await r.page.fill('input[name=email]', 'qa@example.test');
      await r.page.fill('input[name=password]', 'not-a-real-password');
      await r.page.click('.auth-submit');
      await wait(r.page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await r.page.click('[data-app="play"][data-slot="0"]');
      /* the away card is its own window (windows/away.js, v0.2.138), no longer an alert line */
      if (!(await wait(r.page, () => /\bAway \d/.test((document.querySelector('[data-hs-win="away"] .haway-gone') || {}).textContent || '')))) fails.push('B-17 CONTROL: no away card on the return');
      await r.page.reload({ waitUntil: 'load' });
      await r.page.waitForTimeout(500);
      const lost = owed.puts.filter((p) => p.p_patch && (Number.isFinite(p.p_patch.awaySeen && p.p_patch.awaySeen.at) && p.p_patch.awaySeen.at !== Date.parse('2026-10-17T00:00:00Z') - 60 * 60000
        || (p.p_patch.alerts && (p.p_patch.alerts.seen || []).some((id) => /^away:/.test(id)))));
      if (lost.length) fails.push('B-17 a reload seconds after the return used the away card up: ' + JSON.stringify(lost.map((p) => p.p_patch)).slice(0, 400));
      await r.ctx.close();

      const b = await opened(true);
      /* closed with no visibilitychange seen (the event order a browser owes nobody): pagehide alone. The event, not a real
         navigation: Playwright's routes do not see a request still in flight from a document that has gone. */
      await b.page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
      await b.page.waitForTimeout(400);
      if (seen(b.o) !== '0,1') fails.push('B-17 a page closed did not get its heroes\' stamps out: slots [' + seen(b.o) + ']');
      await b.ctx.close();

      const c = await opened(false);
      /* a slow page can write the viewed hero's twice before the first is answered: every open hero has one is what counts */
      if ([...new Set(seen(c.o).split(','))].join() !== '0,1') fails.push('B-17 a hunt not stamped yet was not stamped at once (a killed tab would have no answer): slots [' + seen(c.o) + ']');
      await c.ctx.close();
      } catch (e) {   // as B-18: a step that throws is HARNESS (tests/_mutant-verdict.mjs), never B-17's catch and never the end of the run
        if (e === STOP) throw e;
        fails.push(harnessFail('B-17', e));
      }
    }

    if (leaving) { // B-18 a Got it pressed just before a reload stays pressed
      /* a hero in town past its first days, unhunted: its town card has a Got it (a press there keeps the next card quiet, in the debounce) */
      const fixture = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
      const residue = { coach: { read: [] } };
      let version = 1;
      const puts = [];
      /* the cards read are the ACCOUNT's (1039-account-coach.sql): a union of ids the server keeps, read back on every load */
      const coach = { read: [], taught: [], v: 0 };
      const api = async (req, res) => {
        const name = (/^\/(?:rest\/v1\/rpc|functions\/v1)\/([a-z_-]+)/.exec(req.url) || [])[1];
        if (!name) return false;
        let raw = ''; for await (const c of req) raw += c;
        const body = JSON.parse(raw || '{}');
        if (name === 'hr_put_client_states') for (const p of Object.values(body.p_puts || {})) { puts.push(p); Object.assign(residue, p); }
        if (name === 'hr_account_coach') {
          puts.push({ coach: body });
          for (const k of ['read', 'taught']) for (const id of (body['p_' + k] || [])) if (!coach[k].includes(id)) { coach[k].push(id); coach.v++; }
          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(Object.assign({ ok: true }, coach)));
          return true;
        }
        const hero = name === 'hr_load' || name === 'hr-accrue' || name === 'hr_boot';
        /* (an empty bag: its first card TEACHES, where Equip Upgrades is only hidden for the visit) */
        const heroBody = () => withServerLevel(Object.assign({}, fixture, { version: ++version, inventory: {}, hunt: null, client_state: residue, state: Object.assign({}, fixture.state, { level_xp: LEVEL_26_XP, active_kind: null, active_id: null }),
          equipment: Object.assign({}, fixture.equipment, { weapon: 'practice_sword' }), tally: { per_day: 3, held_max: 3, paid_today: 0, held: [], recent: [] } }));
        /* the start read (hr_boot, 1183-boot-one-read.sql): the same hero, in one */
        const answer = name === 'hr_boot' ? bootAnswer(body, () => heroBody()) : hero ? heroBody() : { ok: true };
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(name === 'hr-accrue' ? Object.assign({ accrued: true }, answer) : answer));
        return true;
      };
      const boot = await readFile(join(ROOT, 'src/net/supabase-bootstrap.js'), 'utf8');
      const here = boot.replace("url: 'https://nezapsylztqbbwuwembx.supabase.co',", 'url: globalThis.location.origin,');
      if (here === boot) fails.push(HARNESS + ' B-18: the project URL in supabase-bootstrap.js moved');
      const real = await serve(Object.assign({}, overrides, { 'src/net/supabase-bootstrap.js': here }), api);
      const { ctx, page, errors } = await fresh();
      try {
        await page.goto('http://127.0.0.1:' + real.port + '/play.html', { waitUntil: 'load' });
        await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
        await page.fill('input[name=email]', 'qa@example.test');
        await page.fill('input[name=password]', 'not-a-real-password');
        await page.click('.auth-submit');
        await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
        await page.click('[data-app="play"][data-slot="0"]');
        const got = '.hs-pointer[data-tutorial]:not(.hs-win-coach .hs-pointer) .hs-coach-got';
        /* B-18b (2026-11-12): a town card's foot buttons stay on one line at desktop width; the narrow card broke "Got it" and
           "Don't show tips" over two lines each. A label whose text has line boxes at two heights has wrapped. */
        if (!(await wait(page, () => [...document.querySelectorAll('.hs-coach-got')].some((b) => b.offsetParent && !b.closest('.hs-win-coach')), null, 15000))) fails.push('B-18b CONTROL: no town card with Got it');
        else {
          const wrapped = await page.evaluate(() => [...document.querySelectorAll('.hs-coach-got, .hs-coach-off')].filter((b) => b.offsetParent).map((b) => {
            const r = document.createRange(); r.selectNodeContents(b);
            return { t: b.textContent.trim(), lines: new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size };
          }).filter((x) => x.lines > 1));
          if (wrapped.length) fails.push('B-18b a card button wraps at 1280 px: ' + JSON.stringify(wrapped));
        }
        if (!(await wait(page, (q) => document.querySelector(q), got, 15000))) fails.push('B-18 CONTROL: a Level 26 hero shows no card with Got it');
        else {
          await page.waitForTimeout(2000);   // what the first paint wrote has landed: only the press is left to lose
          const card = await page.evaluate((q) => document.querySelector(q).closest('[data-tutorial]').getAttribute('data-tutorial'), got);
          const before = puts.length;
          /* ONE GOT IT, TWO STORES (1039-account-coach.sql moved the reads off the residue): her card TEACHES, so its Got it is the account's
             read, sent at once; the card it would raise waits for its own moment (QA pass 16 A: a tip holds until its situation changes), kept quiet
             in the residue, which waits in the debounce and must be flushed on the way out (src/shell/alerts.js). The reload comes at once. */
          const t0 = Date.now();
          await page.evaluate((q) => document.querySelector(q).click(), got);
          await page.reload({ waitUntil: 'commit' });
          const ms = Date.now() - t0;
          if (ms > 1200) fails.push(HARNESS + ' B-18: the reload began ' + ms + ' ms after the press, past the debounce: this run proves nothing');
          await wait(page, () => document.querySelector('.hs-launchers'), null, 15000);
          await page.waitForTimeout(1500);
          if (!coach.read.includes(card)) fails.push('B-18 Got it on "' + card + '" never reached the server: ' + JSON.stringify(puts.slice(before)));
          const quiet = residue.coach && typeof residue.coach.quiet === 'string' ? residue.coach.quiet : null;
          /* past the first days the town holds the goal alone, and its Got it hides it for the visit (coach.hid): that write waits in the same debounce */
          const hides = !!residue.coach && Array.isArray(residue.coach.hid) && residue.coach.hid.length > 0;
          if (quiet === card || !(quiet || hides)) fails.push('B-18 what Got it hides or keeps quiet never reached the server before the reload: ' + JSON.stringify(puts.slice(before)));
          const again = await page.evaluate((ids) => ids.filter((id) => !!id && !!document.querySelector('[data-tutorial="' + id + '"]')), [card, quiet]);
          if (again.length) fails.push('B-18 the card ' + JSON.stringify(again) + ' came back after the reload');
        }
        /* the way to her tally is read off the bar (a real rule); a press on a control that is there and still throws is the harness's */
        if (!(await wait(page, () => document.querySelector('.hs-launchers .hs-launch'), null, 15000))) fails.push('B-18 the game screen never showed its launchers');
        else if (!(await page.$(rowIcon('tally')))) fails.push('B-18 the top bar has no way to her tally');
        else await pressBar(page, 'tally').catch((e) => fails.push(harnessFail('B-18 the press on her tally', e)));
        if (errors.length) fails.push('B-18 console errors: ' + errors.slice(0, 3).join(' | '));
      } catch (e) {   // a step that throws is HARNESS (tests/_mutant-verdict.mjs), never B-18's catch and never the end of the run
        if (e === STOP) throw e;
        fails.push(harnessFail('B-18', e));
      } finally { await ctx.close(); real.server.close(); }
    }

    { // B-12 a scene switches whole: the cellar shows only once the sheet it adds to the Common's has arrived
      const o = {};
      const { ctx, page, errors } = await fresh(o);
      const added = CELLAR_SHEETS.sets.filter((s) => !TOWN_SHEETS.sets.includes(s));
      let release = null, asked = 0;
      const held = new Promise((r) => { release = r; });
      await page.route('**/assets/world/atlas-*.png*', async (r) => {
        if (added.includes(sheetOf(r.request().url()))) { asked++; await held; }
        return r.continue();
      });
      const title = () => page.evaluate(() => (document.querySelector('.world-title') || {}).textContent || '');
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      const inTown = await wait(page, (name) => ((document.querySelector('.world-title') || {}).textContent || '').includes(name), TOWN_NAME);
      o.hunt = true;
      await page.evaluate(([uid, env]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: 10, env }, 'frame'), [UID, Object.assign({}, HUNT, { version: 10 })]);
      for (let i = 0; i < 60 && !asked; i++) await page.waitForTimeout(50);
      await page.waitForTimeout(500);
      const during = await title();
      release();
      const after = await wait(page, () => /Mill Cellar/.test((document.querySelector('.world-title') || {}).textContent || ''));
      if (!added.length) fails.push('B-12 harness: the cellar adds no sheet to the Common\'s (' + CELLAR_SHEETS.sets.join() + ')');
      else if (!inTown) fails.push('B-12 the hero never stood in the Common');
      else if (!asked) fails.push('B-12 the hunt in the cellar never asked for its sheet ' + added.join());
      else if (!during.includes(TOWN_NAME)) fails.push('B-12 the World showed "' + during + '" while the cellar\'s sheet (' + added.join() + ') was still on its way');
      else if (!after) fails.push('B-12 the cellar never showed after its sheet arrived (title: ' + await title() + ')');
      if (errors.length) fails.push('B-12 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-22 the faction looks come with the hero who wears one (v0.2.142, src/world/worn-sets.js): none of `factionwear` before, drawn after
      const BASE = { head: 1, body: 2, legs: 3, feet: 4 };
      const o = { outfit: { worn: null, base: BASE, owned: [] } };
      const { ctx, page, errors } = await fresh(o);
      /* every file of the worn set asked for (its manifest, its sheet, its masks), by name */
      const fw = [];
      page.on('request', (q) => { const m = /\/assets\/world\/(atlas-factionwear[a-z-]*\.(?:json|png))/.exec(q.url()); if (m) fw.push(m[1]); });
      /* the World's runtime on window.__world (read-only: its stats()) */
      let exposed = false;
      await page.route('**/src/app/world-pane.js*', async (r) => {
        const res = await r.fetch(), body = await res.text(), out = body.replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n');
        exposed = out !== body;
        return r.fulfill({ response: res, body: out });
      });
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      /* the characters screen draws the hero's figure in its colors (src/app/roster-faces.js: the hero sheet and its masks) */
      const faced = await wait(page, () => document.querySelector('canvas[data-face="0"][data-drawn="outfit_knight"]'), null, 15000);
      await page.click('[data-app="play"][data-slot="0"]');
      const inTown = await wait(page, () => window.__world && document.querySelector('#panel-world[data-slot="0"] .world-stage canvas')
        && !document.querySelector('#panel-world[data-slot="0"] .world-status'), null, 20000);
      /* the Character window: the portrait, then the Outfit tab's every card (the factions are off: no faction card) */
      let cards = false;
      if (await openPane(page, 'c', 'character')) {
        await page.click('[data-hs-win="character"] .hw-tab[data-tab="outfit"]');
        cards = await wait(page, () => document.querySelectorAll('[data-hs-win="character"] [data-hs-act="of-pick"] canvas[data-sig]').length >= 3, null, 8000);
        await page.keyboard.press('Escape');
      }
      await page.waitForTimeout(800);
      const before = fw.slice();
      /* the same hero puts the Flamebearer on: the next envelope says so */
      o.outfit = { worn: 'flamebearer', base: BASE, owned: ['flamebearer'] };
      await page.evaluate(([uid, env]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: 20, env }, 'frame'), [UID, envelope(0, 20, { outfit: o.outfit })]);
      let stub = null, seen = null;
      for (let i = 0; i < 200; i++) {
        seen = await page.evaluate(() => { const s = window.__world.stats(); return { hero: s.walk && s.walk.hero ? s.walk.hero.id : null, stubbed: s.stubbed }; });
        if (seen.stubbed.some((id) => /^outfit_/.test(id))) stub = stub || seen;
        if (seen.hero === 'outfit_flamebearer' && fw.includes('atlas-factionwear.png')) break;
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(300);
      seen = await page.evaluate(() => { const s = window.__world.stats(); return { hero: s.walk && s.walk.hero ? s.walk.hero.id : null, stubbed: s.stubbed }; });
      if (!exposed) fails.push('B-22 harness: world-pane.js was served without its runtime.sync() line, so the World could not be read');
      else if (!faced || !inTown || !cards) fails.push('B-22 harness: the hero was not shown (roster face ' + faced + ', town ' + inTown + ', Outfit cards ' + cards + ')');
      else if (before.length) fails.push('B-22 a hero in no faction look fetched ' + [...new Set(before)].join(', ') + ' (characters screen, town and Character window): every player would download the faction looks');
      else if (!['atlas-factionwear.json', 'atlas-factionwear.png'].every((f) => fw.includes(f))) fails.push('B-22 the hero put the Flamebearer on and the World fetched only ' + (fw.join(', ') || 'nothing') + ' of its set');
      else if (seen.hero !== 'outfit_flamebearer' || seen.stubbed.includes('outfit_flamebearer')) fails.push('B-22 the hero in the Flamebearer is not drawn from its sheet: ' + JSON.stringify(seen));
      else if (stub) fails.push('B-22 a hero was drawn as a stub box while the Flamebearer was on its way: ' + JSON.stringify(stub));
      if (errors.length) fails.push('B-22 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-25 the hunting grounds come behind the town, and one lost on the way is asked for again (src/world/hunt-door.js)
      const { ctx, page, errors } = await fresh({});
      const { HUNT_SETS } = await import(pathToFileURL(join(ROOT, 'src/data/world/atlas-sets.js')).href);
      const setOf = (url) => (/\/assets\/world\/atlas-([a-z0-9-]+)\.json/.exec(url) || [])[1];
      const asked = [], LOST = 'hunt';   // the cellar's rats are in this one
      page.on('request', (q) => { const u = q.url(), set = setOf(u); if (HUNT_SETS.includes(set)) asked.push(set); else if (/\/src\/world\/hunt-maps\.js/.test(u)) asked.push('hunt-maps.js'); });
      let release = null, held = 0, lost = 0;
      const gate = new Promise((r) => { release = r; });
      await page.route('**/assets/world/atlas-*.json*', async (r) => {
        const set = setOf(r.request().url());
        if (set === 'townsfolk') { held++; await gate; }
        if (set === LOST && !lost++) return r.abort('internetdisconnected');
        return r.continue();
      });
      let exposed = false;
      await page.route('**/src/app/world-pane.js*', async (r) => {
        const res = await r.fetch(), body = await res.text(), out = body.replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n');
        exposed = out !== body;
        return r.fulfill({ response: res, body: out });
      });
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      for (let i = 0; i < 200 && !held; i++) await page.waitForTimeout(50);
      await page.waitForTimeout(1500);
      const early = asked.slice();
      release();
      const inTown = await wait(page, () => window.__world && document.querySelector('#panel-world[data-slot="0"] .world-stage canvas')
        && !document.querySelector('#panel-world[data-slot="0"] .world-status'), null, 20000);
      for (let i = 0; i < 300 && !lost; i++) await page.waitForTimeout(50);
      /* the hero goes into the cellar while that set is still missing: the town stays until it has come */
      await page.evaluate(([uid, env]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: 20, env }, 'frame'), [UID, Object.assign({}, HUNT, { version: 20 })]);
      let stub = null, seen = null;
      for (let i = 0; i < 400; i++) {
        seen = await page.evaluate(() => { const s = window.__world.stats(); return { scene: s.scene, stubbed: s.stubbed }; });
        if (seen.scene === 'mill_cellar' && lost < 2) stub = stub || seen;
        if (seen.scene === 'mill_cellar' && lost >= 2) break;
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(500);
      seen = await page.evaluate(() => { const s = window.__world.stats(); return { scene: s.scene, stubbed: s.stubbed }; });
      const missing = [...HUNT_SETS, 'hunt-maps.js'].filter((s) => !asked.includes(s));
      if (!exposed || !held || !lost) fails.push('B-25 harness: the World was not exposed (' + exposed + '), a town manifest not held (' + held + ') or the cellar\'s never asked for (' + lost + ')');
      else if (early.length) fails.push('B-25 the town waits for the hunting grounds: ' + early.length + ' of their files were asked for before its own manifests were in (' + early.slice(0, 5).join(', ') + ')');
      else if (!inTown) fails.push('B-25 the town never opened on its own sets');
      else if (missing.length) fails.push('B-25 the town stood and these never came behind it: ' + missing.join(', '));
      else if (stub) fails.push('B-25 the cellar opened while a manifest it draws from was missing: ' + JSON.stringify(stub));
      else if (seen.scene !== 'mill_cellar' || seen.stubbed.length) fails.push('B-25 a manifest lost once and the cellar did not open whole: ' + JSON.stringify(seen) + ', asked for it ' + lost + ' time(s)');
      const bad = errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e));
      if (bad.length) fails.push('B-25 console errors: ' + bad.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-21 the town opens on its view: a phone's first frame waits only for the sheets that view draws; the rest come behind it
      const PHONE = { width: 844, height: 390 };
      const answerWith = (page, stand) => page.route('**/rpc/hr_town_view*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, map: 'town_common', inst: 1, cap: 120, full: true, cursor: Date.now(),
        area: [0, 0, 255, 255], walkers: [], gone: [], me: { map: 'town_common', inst: 1, station: stand.station, stand: stand.no, x: stand.x, y: stand.y, gx: stand.x, gy: stand.y, dir: 's', at: [stand.x, stand.y], work: false, since_ms: 1 } }) }));
      const toPlay = async (page) => {
        await page.goto(base + '/play.html', { waitUntil: 'load' });
        await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
        await page.fill('input[name=email]', 'qa@example.test');
        await page.fill('input[name=password]', 'not-a-real-password');
        await page.click('.auth-submit');
        await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
        await page.click('[data-app="play"][data-slot="0"]');
      };
      const opened = (page, ms) => wait(page, () => document.querySelector('.hs-launchers') && document.querySelector('#panel-world canvas.world-canvas') && !document.querySelector('.world-status'), null, ms);
      const late = TOWN_SHEETS.order.filter((s) => !TOWN_VIEWS.quiet.drawn.includes(s));
      /* A LATE SHEET HOLDS THE TOWN AT MOST SHEET_HOLD_MS (report #81), so a view that waited on a sheet it does not draw, or on a decode
         that never settles, would now open late with stubs, not stay shut. Those cases are served a hold of 10 minutes, so each rule
         is judged on its own: the view opens without a wait, never by the limit. The limit itself is the last case's. */
      const longHold = async (page) => {
        let served = null;
        await page.route('**/src/world/view-sheets.js*', async (r) => {
          const res = await r.fetch(), body = await res.text(), out = body.replace(/export const SHEET_HOLD_MS = \d+;/,'export const SHEET_HOLD_MS = 600000;');
          served = out !== body;
          return r.fulfill({ response: res, body: out });
        });
        return () => { if (served !== true) fails.push('B-21 harness: view-sheets.js was ' + (served === null ? 'never asked for' : 'served without its SHEET_HOLD_MS line') + ', so the hold was not lengthened'); };
      };
      /* the World's runtime on window.__world (read-only: its stats()), so the quiet stand's frame is the one PHONE_FRAME says */
      const exposeWorld = (page) => page.route('**/src/app/world-pane.js*', async (r) => {
        const res = await r.fetch(), body = await res.text();
        return r.fulfill({ response: res, body: body.replace('    runtime.sync();\n', '    runtime.sync();\n    window.__world = runtime;\n') });
      });
      if (TOWN_VIEWS.first.drawn.includes('havora')) fails.push('B-21 a new player\'s first phone view (' + TOWN_VIEWS.first.station + ' #1) draws the Havora sheet, so it waits for it: take it out of the view');
      if (TOWN_VIEWS.quiet.off || !late.includes('havora')) {
        const q = TOWN_VIEWS.quiet, o = q.other;
        fails.push('B-21 harness: no stand of ' + q.station + ' leaves the Havora sheet out of its phone view with a Havora shadow just off it (#1 draws '
          + q.drawn.join() + ')' + (o ? ': judge B-21 on ' + o.station + ' #' + o.no : ': hold another sheet'));
      }

      { // the first view opens with its other sheets held, asks for none of them on the town's start while the server has yet to name its stand, and asks for them all as it opens
        const { ctx, page, errors } = await fresh({}, PHONE);
        const heldLong = await longHold(page);
        await exposeWorld(page);
        let named = null;
        const naming = new Promise((k) => { named = k; });
        await answerWith(page, TOWN_VIEWS.quiet);
        /* registered last, so asked first: the read is held here, then falls through to its answer */
        await page.route('**/rpc/hr_town_view*', async (r) => { await naming; return r.fallback(); });
        const gates = new Map(), asked = [];
        for (const s of late) { let open = null; const shut = new Promise((k) => { open = k; }); gates.set(s, { shut, open }); }
        await page.route('**/assets/world/atlas-*.png*', async (r) => {
          const s = sheetOf(r.request().url());
          asked.push(s);
          if (gates.has(s)) await gates.get(s).shut;
          return r.continue();
        });
        await toPlay(page);
        /* the town's start draws the Havora sheet: nothing may ask for it on a stand the server has not named (the prewarm is held at the first late sheet) */
        await page.waitForTimeout(1000);
        /* a phone back from another app mid-wait: the page runs a frame, and that frame asks for nothing either */
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await page.waitForTimeout(500);
        if (asked.includes('havora')) fails.push('B-21 the Havora sheet was asked for before the server named the stand: ' + asked.join());
        named();
        const open = await opened(page, 15000);
        if (!open) fails.push('B-21 with ' + late.join() + ' held the town never opened on its view (asked: ' + asked.join() + ')');
        else {
          await wait(page, () => window.__world && window.__world.stats().inset.bottom > 0, null, 3000);
          const f = await page.evaluate(() => { const s = window.__world ? window.__world.stats() : null; return s && { W: s.size[0], H: s.size[1], z: s.z, dpr: s.dpr, bottom: s.inset.bottom }; });
          if (!f || f.W !== PHONE_FRAME.W || f.H !== PHONE_FRAME.H || f.z !== PHONE_FRAME.z || f.dpr !== 1 || f.bottom !== PHONE_FRAME.bottom) {
            fails.push('B-21 harness: the phone\'s World frame is ' + JSON.stringify(f) + ', not PHONE_FRAME ' + JSON.stringify(PHONE_FRAME) + ': re-pin it, or the v0.2.97 stand is judged on a frame the page does not draw');
          }
          /* its ground bakes a slice a frame first (the last frame stays), so the picture comes within a moment of the bar */
          const painted = await wait(page, () => { const c = document.querySelector('canvas.world-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set();
            for (let i = 0; i < d.length; i += 4000) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return seen.size >= 8; }, null, 8000);
          if (!painted) fails.push('B-21 the town opened and painted nothing with ' + late.join() + ' held');
          for (const s of TOWN_VIEWS.quiet.drawn) if (!asked.includes(s)) fails.push('B-21 the first view drew from ' + s + ' without asking for it');
          for (let k = 0; k < 300 && !late.every((s) => asked.includes(s)); k++) await page.waitForTimeout(25);
          const never = late.filter((s) => !asked.includes(s));
          if (never.length) fails.push('B-21 behind the first view the page never asked for ' + never.join() + ' (asked: ' + asked.join() + ')');
        }
        for (const g of gates.values()) g.open();
        heldLong();
        if (errors.length) fails.push('B-21 console errors: ' + errors.slice(0, 3).join(' | '));
        await ctx.close();
      }

      { // a first view that DOES draw the held sheet waits for it: never a stub
        const { ctx, page, errors } = await fresh({}, PHONE);
        await answerWith(page, TOWN_VIEWS.onHavora);
        let open = null, hits = 0;
        const shut = new Promise((k) => { open = k; });
        await page.route('**/assets/world/atlas-havora.png*', async (r) => { hits++; await shut; return r.continue(); });
        await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__rafs = 0; window.__rafBy = {}; window.requestAnimationFrame = (cb) => { window.__rafs++; const by = (new Error().stack.split('\n')[2] || '').trim().split('/').pop(); window.__rafBy[by] = (window.__rafBy[by] || 0) + 1; return raf(cb); }; });
        await toPlay(page);
        for (let k = 0; k < 400 && !hits; k++) await page.waitForTimeout(25);
        /* the wait costs the main thread nothing: its other sheets land while it is held, and no frame loop starts for frames that cannot show */
        await page.waitForTimeout(500);
        /* counted over a plain timer: Playwright's own waitForFunction polls on animation frames */
        const rafs0 = await page.evaluate(() => window.__rafs);
        await page.waitForTimeout(1000);
        const spun = (await page.evaluate(() => window.__rafs)) - rafs0;
        if (spun > 10) fails.push('B-21 while the first view waited on its sheet the page asked for ' + spun + ' animation frames in 1 s: the frame loop runs for frames that cannot show: ' + JSON.stringify(await page.evaluate(() => window.__rafBy)));
        const early = await opened(page, 500);
        open();
        const later = await opened(page, 15000);
        if (!hits) fails.push('B-21 a view on the Havora sheet never asked for it');
        else if (early) fails.push('B-21 a first view that draws the Havora sheet opened before it arrived');
        else if (!later) fails.push('B-21 a first view never opened once its sheet arrived');
        if (errors.length) fails.push('B-21 console errors: ' + errors.slice(0, 3).join(' | '));
        await ctx.close();
      }

      { // a sheet that fails is not waited for (it draws stubs, as it always has)
        const { ctx, page, errors } = await fresh({}, PHONE);
        await answerWith(page, TOWN_VIEWS.quiet);
        await page.route('**/assets/world/atlas-common.png*', (r) => r.abort());
        await toPlay(page);
        if (!(await opened(page, 15000))) fails.push('B-21 a first-view sheet that failed held the town shut: ' + await page.evaluate(() => (document.querySelector('.world-status') || {}).textContent || 'no line'));
        const bad = errors.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e));
        if (bad.length) fails.push('B-21 console errors: ' + bad.slice(0, 3).join(' | '));
        await ctx.close();
      }

      { // the server never says where the hero stands: the town still opens, on its start, as a frame would
        const { ctx, page } = await fresh({}, PHONE);
        await page.route('**/rpc/hr_town_view*', () => new Promise(() => {}));
        await toPlay(page);
        if (!(await opened(page, 20000))) fails.push('B-21 a read that never answers held the town shut');
        await ctx.close();
      }

      { // a sheet whose decode() never settles (a page that is not rendering; live v0.2.106: 60-100 s on "Still loading the world") is not waited on
        const { ctx, page, errors } = await fresh({}, PHONE);
        await answerWith(page, TOWN_VIEWS.quiet);
        const heldLong = await longHold(page);
        await page.addInitScript(() => { window.__decodes = 0; HTMLImageElement.prototype.decode = function () { window.__decodes++; return new Promise(() => {}); }; });
        await toPlay(page);
        if (!(await opened(page, 15000))) fails.push('B-21 a sheet whose decode() never settles held the town shut: ' + await page.evaluate(() => (document.querySelector('.world-status') || {}).textContent || 'no line'));
        else if (!(await page.evaluate(() => window.__decodes))) fails.push('B-21 harness: no sheet called decode(), so a stuck decode was never met (src/render/images.js)');
        heldLong();
        if (errors.length) fails.push('B-21 console errors: ' + errors.slice(0, 3).join(' | '));
        await ctx.close();
      }

      { // a first-view sheet that never comes (report #81) holds the town no longer than SHEET_HOLD_MS: shut before it, open with placeholders after it
        const { ctx, page } = await fresh({}, PHONE);
        await answerWith(page, TOWN_VIEWS.onHavora);
        let hits = 0;
        await page.route('**/assets/world/atlas-havora.png*', () => { hits++; return new Promise(() => {}); });
        await toPlay(page);
        for (let k = 0; k < 400 && !hits; k++) await page.waitForTimeout(25);
        const asked = Date.now();
        const early = await opened(page, Math.max(500, SHEET_HOLD_MS - 2000));
        const later = early || await opened(page, SHEET_HOLD_MS + 24000);   // a loaded runner's clocks run late; one that never opens is still named
        if (!hits) fails.push('B-21 harness: a view on the Havora sheet never asked for it');
        else if (early) fails.push('B-21 a first view opened ' + (Date.now() - asked) + ' ms after asking for a sheet that never came, under the ' + SHEET_HOLD_MS + ' ms hold: a slow sheet must not show stubs');
        else if (!later) fails.push('B-21 a first-view sheet that never came held the town shut past the ' + SHEET_HOLD_MS + ' ms hold (report #81): ' + await page.evaluate(() => (document.querySelector('.world-status') || {}).textContent || 'no line'));
        await ctx.close();
      }
    }

    { // B-13 a sheet that lands after its pane was closed draws nothing and wakes no presence
      /* THE ORDER IS FORCED (release/v0.2.96 run 42081767870: the mutant escaped on CI). The characters screen's prewarm can ask
         for the Common's sheet before Play, so a sheet asked for never meant the World waited on it, and a close sent at once beat
         the World's first town frame. The pane closes only once the World has drawn the town (its first walkers read, made in the
         same step that asks for the sheets that frame draws: walkState, then view-sheets.js check); the sheets stay held until
         after the close, and woke is read only once they have landed. Each step of that order is a harness control. */
      const o = { hunt: true };
      const { ctx, page, errors } = await fresh(o);
      let release = null, asked = 0;
      const held = new Promise((r) => { release = r; });
      const back = TOWN_SHEETS.sets.filter((s) => !CELLAR_SHEETS.sets.includes(s));
      const askedSets = new Set(), landed = new Map(), lost = [];
      await page.route('**/assets/world/atlas-*.png*', async (r) => {
        const set = sheetOf(r.request().url());
        if (back.includes(set)) { asked++; askedSets.add(set); await held; }
        return r.continue();
      });
      const town = [];
      page.on('request', (q) => { if (/\/rpc\/hr_town_view/.test(q.url())) town.push(Date.now()); });
      page.on('requestfinished', (q) => { const set = sheetOf(q.url()); if (back.includes(set)) landed.set(set, Date.now()); });
      page.on('requestfailed', (q) => { const set = sheetOf(q.url()); if (back.includes(set)) lost.push(set); });
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      const inCellar = await wait(page, () => /Mill Cellar/.test((document.querySelector('.world-title') || {}).textContent || ''));
      o.hunt = false;
      const sent = Date.now();
      await page.evaluate(([uid, env]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: 20, env }, 'frame'), [UID, envelope(0, 20)]);
      let drawn = false;
      for (let i = 0; i < 300 && !(drawn = town.some((t) => t >= sent)); i++) await page.waitForTimeout(50);
      await pressAccount(page, 'characters');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.waitForTimeout(300);
      const mark = Date.now();
      const early = [...landed.keys()];   // nothing held can land before release(): one that did was never held
      release();
      const arrivedAll = () => askedSets.size > 0 && [...askedSets].every((s) => landed.get(s) >= mark);
      for (let i = 0; i < 200 && !arrivedAll() && !lost.length; i++) await page.waitForTimeout(50);
      const arrived = arrivedAll();
      /* landed: its decode, the ensure() it settles and that ensure's wake are the page's next tasks */
      for (let i = 0; i < 40 && !town.some((t) => t >= mark); i++) await page.waitForTimeout(50);
      const woke = town.filter((t) => t >= mark).length;
      if (!back.length) fails.push('B-13 harness: the Common adds no sheet to the cellar\'s (' + TOWN_SHEETS.sets.join() + ')');
      else if (!inCellar || !asked) fails.push('B-13 harness: the hero never hunted the cellar (' + inCellar + ') or the Common\'s sheet was never asked for (' + asked + ')');
      else if (!drawn) fails.push('B-13 harness: the World never drew the Common after the hunt (no walkers read in 15 s): the pane would close before anything waits on its sheet');
      else if (early.length) fails.push('B-13 harness: ' + early.join() + ' landed before the pane was closed: the late sheet was not held');
      else if (lost.length || !arrived) fails.push('B-13 harness: the held sheet(s) ' + [...askedSets].join() + ' never landed after the close (failed: ' + (lost.join() || 'none') + ')');
      else if (woke) fails.push('B-13 a sheet landing after its pane was closed read the town\'s walkers ' + woke + ' time(s): the closed pane woke the presence');
      if (errors.length) fails.push('B-13 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-9h THE PICKER SAYS WHO IS HUNTING (core-loop play 2026-10-30; board 10-28 P3): a hero mid-hunt reads where;
      // one idle in town reads its name and Level only
      const o = { heroes: { 0: 'Tester', 1: 'Runner' }, hunting: { 1: 'mill_cellar' }, created: [] };
      const { ctx, page } = await fresh(o);
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="1"]'));
      const rows = await page.evaluate(() => Array.from(document.querySelectorAll('.char-row')).map((li) => li.textContent.replace(/\s+/g, ' ').trim()));
      if (rows.length !== 2 || !/^Tester Level 10 ?Play$/.test(rows[0]) || !/^Runner Level 10, hunting in Mill Cellar ?Play$/.test(rows[1]))
        fails.push('B-9h the picker does not say which hero is hunting: ' + JSON.stringify(rows));
      await ctx.close();
    }

    { // B-9 one hero, two owned slots: name + level, Create Hero (name + colours), both after a reload
      const o = { heroes: { 0: 'Tester' }, created: [], asked: [] };
      const { ctx, page, errors } = await fresh(o);
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      /* The sign-in shows the crest, the name and the form, nothing else under the name (Tyler 2026-11-26) but the language switch (his 2026-12-17). */
      const pitch = await page.evaluate(() => { const b = document.querySelector('.auth-brand'); return b ? [...b.querySelectorAll('p')].filter((p) => p.getClientRects().length && !['auth-name', 'auth-legal', 'auth-lang'].some((c) => p.classList.contains(c))).map((p) => p.textContent) : null; });
      if (!pitch || pitch.length) fails.push('B-9 the sign-in screen shows a line under the name ' + JSON.stringify(pitch));
      /* THE PICK IS THE PLAYER'S (GR-24): a first hero comes with no way picked, Enter town sends nothing until one is, then the set goes with the name */
      const pick = await page.evaluate(async () => {
        const { renderHeroCreate } = await import(location.origin + '/src/app/hero-create.js');
        const card = document.createElement('div'); document.body.append(card);
        const sent = [];
        const step = renderHeroCreate(card, { slot: 0, colorOf: () => '#000000', dyes: false, back() {}, done: () => true,
          create: (n, c, k, set) => { sent.push(set); return Promise.resolve({ ok: true, answered: true }); } });
        card.querySelector('.hero-name').value = 'Fennick';
        const lit = card.querySelectorAll('.hero-way[aria-pressed="true"]').length, ways = card.querySelectorAll('.hero-way').length;
        card.querySelector('.hero-confirm').click();
        const said = card.querySelector('.auth-message').textContent, before = sent.length;
        card.querySelector('.hero-way[data-hero-set="club"]').click();
        card.querySelector('.hero-confirm').click();
        await new Promise((r) => setTimeout(r, 0));
        const mark = (card.querySelector('.hero-way[data-hero-set="club"] .hero-way-mark') || {}).textContent || '';
        step.destroy(); card.remove();
        return { lit, ways, said, before, sent, mark };
      });
      if (pick.lit !== 0 || pick.ways !== 10 || pick.before !== 0 || pick.said !== 'Choose a starting weapon first.' || pick.sent.join() !== 'club' || pick.mark !== 'Recommended')
        fails.push('B-9 the first hero\'s pick reads ' + JSON.stringify(pick));
      /* THE PRESS MOVES ON (friends' panel 2026-11-01): off with its words while the server is out; a lost answer's retry keeps its key; once made, no press asks again. */
      const press = await page.evaluate(async () => {
        const { renderHeroCreate } = await import(location.origin + '/src/app/hero-create.js');
        const card = document.createElement('div'); document.body.append(card);
        const keys = []; let dones = 0, answer, went;
        const step = renderHeroCreate(card, { slot: 1, colorOf: () => '#000000', dyes: false, back() {},
          create: (n, c, k) => { keys.push(k); return new Promise((r) => { answer = r; }); }, done: () => { dones++; return new Promise((r) => { went = r; }); } });
        const b = card.querySelector('.hero-confirm'), tick = () => new Promise((r) => setTimeout(r, 0));
        card.querySelector('.hero-name').value = 'Fennick';
        card.querySelector('.hero-way[data-hero-set="club"]').click();
        b.click();
        const out = { working: [b.disabled, b.textContent] };
        b.click();
        out.oneAsk = keys.length === 1;
        answer({ ok: false, answered: false, reason: 'network' }); await tick();
        out.lost = [b.disabled, b.textContent];
        b.click();
        out.sameKey = keys.length === 2 && keys[0] === keys[1];
        answer({ ok: true, answered: true }); await tick();
        out.entering = [b.disabled, b.textContent, dones];
        b.click();
        out.noAsk = keys.length === 2 && dones === 1;
        went(false); await tick();
        out.stuck = [b.disabled, card.querySelector('.auth-message').textContent];
        b.click();
        out.again = keys.length === 2 && dones === 2;
        step.destroy(); card.remove();
        return out;
      });
      if (!press.working[0] || press.working[1] !== 'Creating hero…' || !press.oneAsk || press.lost[0] || press.lost[1] !== 'Play' || !press.sameKey
        || !press.entering[0] || press.entering[1] !== 'Starting…' || press.entering[2] !== 1 || !press.noAsk || press.stuck[0] || !/Your hero was created, but the game didn.t open\. Press Play again\./.test(press.stuck[1]) || !press.again) fails.push('B-9 the Enter town press: ' + JSON.stringify(press));
      /* Sign-up sent: the fields stand aside for the message and the way back (phone panel 2026-11-01: Back half off a 390 px screen). */
      const sent = await page.evaluate(async () => {
        const { renderAuthScreen } = await import(location.origin + '/src/app/sign-in.js');
        const box = document.createElement('div'); document.body.append(box);
        renderAuthScreen(box, { signUp: async () => ({ ok: true, message: 'Check your email.' }) }, 'create', {});
        const form = box.querySelector('form');
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        await new Promise((r) => setTimeout(r, 0));
        const out = { field: box.querySelector('.auth-field').getClientRects().length, submit: box.querySelector('.auth-submit').getClientRects().length, back: box.querySelector('.auth-link').getClientRects().length, said: box.querySelector('.auth-message').textContent };
        box.remove();
        return out;
      });
      if (sent.field || sent.submit || !sent.back || sent.said !== 'Check your email.') fails.push('B-9 a sign-up sent reads ' + JSON.stringify(sent));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      /* ONE HERO FIRST (Tyler RD-Q6 a, 2026-11-22): an account with a hero lists that hero and no empty slot (the rest come as recruits at Level 5) */
      const one = await page.evaluate(() => ({ rows: Array.from(document.querySelectorAll('.char-row')).map((li) => li.textContent.replace(/\s+/g, ' ').trim()),
        create: document.querySelectorAll('[data-app="create"]').length }));
      if (one.rows.length !== 1 || !/^Tester Level 10 ?Play$/.test(one.rows[0]) || one.create) fails.push('B-9 one hero lists as ' + JSON.stringify(one));
      /* R-24 (ruled 2026-11-29): a RETURNING player (the held session, a new tab, no tab record) with exactly one hero goes
         straight into play, no list and no press; the sign-in above (a fresh account's path) still drew the list. */
      { const back = await ctx.newPage();
        await stubServer(back, o);
        await back.goto(base + '/play.html', { waitUntil: 'load' });
        const in1 = await wait(back, () => document.querySelector('#panel-world[data-slot="0"]'));
        if (!in1 || await back.$('.char-list')) fails.push('B-9 a returning one-hero account landed on ' + (in1 ? 'the game with the list' : 'the characters list (R-24)'));
        await back.close(); }
      /* ...and a hero the server holds with no name yet is listed beside it, its press the creation step (hr_load needs_name) */
      o.unnamed = { 1: true };
      await page.reload({ waitUntil: 'load' });
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]') && document.querySelector('[data-app="create"][data-slot="1"]'));
      const rows = await page.evaluate(() => Array.from(document.querySelectorAll('.char-row')).map((li) => li.textContent.replace(/\s+/g, ' ').trim()));
      if (rows.length !== 2 || !/^Tester Level 10 ?Play$/.test(rows[0]) || !/Name Hero$/.test(rows[1]) || !(await page.$('[data-app="create"][data-slot="1"]')))
        fails.push('B-9 one hero and an unnamed one list as ' + JSON.stringify(rows));
      else {
        await page.click('[data-app="create"][data-slot="1"]');
        /* The creation step: a name and how you fight; nothing is sent before Enter town. The four color strips and the real hero show beside them
           (outfits.js HERO_DYES_SHOWN, lane/c-hero-colors), and Enter town shows with no scrolling at a laptop's 1366x768. */
        await page.setViewportSize({ width: 1366, height: 768 });
        const step = await wait(page, () => document.querySelector('.hero-name') && document.querySelector('.hero-ways'));
        if (!step) fails.push('B-9 Create did not open the creation step (sent ' + JSON.stringify(o.created) + ')');
        else {
          const laptop = await page.evaluate(() => { const b = document.querySelector('.hero-confirm').getBoundingClientRect(); return { bottom: Math.round(b.bottom), H: innerHeight, doc: document.documentElement.scrollHeight, dyes: document.querySelectorAll('.hero-region, .hero-preview, .hero-note').length }; });
          if (laptop.bottom > laptop.H || laptop.doc > laptop.H || laptop.dyes !== 6) fails.push('B-9 at 1366x768 the creation step reads ' + JSON.stringify(laptop));
          /* On a 922x423 phone the five ways to fight show too (playtest 2026-10-29: the phone hid them), in a column
             that scrolls, and Enter town still fits the screen. */
          await page.setViewportSize({ width: 922, height: 423 });
          const phone = await page.evaluate(() => { const l = document.querySelector('.hero-ways'), b = document.querySelector('.hero-confirm');
            return { list: !!l && l.getClientRects().length > 0, fits: !!b && b.getBoundingClientRect().bottom <= innerHeight }; });
          if (!phone.list || !phone.fits) fails.push('B-9 on a 922x423 phone How you fight lists its styles: ' + phone.list + '; Enter town fits: ' + phone.fits);
          /* the smallest landscape phone (667x375): nothing runs off the right edge, and the note never widens the form */
          await page.setViewportSize({ width: 667, height: 375 });
          const small = await page.evaluate(() => { const b = document.querySelector('.hero-confirm').getBoundingClientRect(), h = document.querySelector('.hero-how').getBoundingClientRect();
            return { go: Math.round(b.right), how: Math.round(h.right), doc: document.documentElement.scrollWidth, W: innerWidth }; });
          if (small.go > small.W || small.how > small.W || small.doc > small.W) fails.push('B-9 at 667x375 the creation step runs off the right edge: ' + JSON.stringify(small));
          await page.setViewportSize({ width: 1280, height: 720 });
          await page.click('.hero-confirm');
          const short = await page.evaluate(() => document.querySelector('.auth-message').textContent);
          if (o.created.length || !/3 to 20 characters/.test(short)) fails.push('B-9 the creation step sent ' + JSON.stringify(o.created) + ' / said "' + short + '" for an empty name');
          await page.fill('.hero-name', 'Fennick');
          /* every card draws its hero, from whichever set holds it (2026-12-24: the three new weapons' cards stood empty, their set never asked for) */
          const bare = () => [...document.querySelectorAll('canvas[data-hero-outfit]')].filter((c) => !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0)).map((c) => c.getAttribute('data-hero-outfit'));
          let empty = await page.evaluate(bare);
          for (let i = 0; i < 100 && empty.length; i++) { await page.waitForTimeout(100); empty = await page.evaluate(bare); }
          if (empty.length) fails.push('B-9 a starting weapon\'s card draws no hero: ' + empty.join(', '));
          await page.click('.hero-way[data-hero-set="tank"]');
          await page.click('.hero-confirm');
        }
        const played = await wait(page, () => document.querySelector('#panel-world[data-slot="1"]'));
        const c = o.created[0];
        if (o.created.length !== 1 || c.slot !== 1 || c.name !== 'Fennick' || c.set !== 'tank' || !c.colors || Object.keys(c.colors).join() !== 'head,body,legs,feet' || !played)
          fails.push('B-9 Enter town sent ' + JSON.stringify(o.created) + (played ? '' : ' and did not play the new hero'));
        /* The reload: Fennick is shown again and Tester plays beside it, with no characters screen and no press. */
        const named = () => Array.from(document.querySelectorAll('.char-tab[data-app="show"] .char-tab-name')).map((n) => n.textContent).join() === 'Tester,Fennick';
        await wait(page, named);
        /* every hero the strip ever shows as not open, from the first paint of each load (the reloads below) */
        await page.addInitScript(() => { window.__unopened = [];
          new MutationObserver(() => { const b = document.querySelector('.char-unopened'); if (b) window.__unopened.push(b.getAttribute('data-slot')); }).observe(document, { childList: true, subtree: true }); });
        await page.reload({ waitUntil: 'load' });
        const back = await wait(page, () => document.querySelector('#panel-world[data-slot="1"]') && Array.from(document.querySelectorAll('.char-tab[data-app="show"] .char-tab-name')).map((n) => n.textContent).join() === 'Tester,Fennick');
        if (!back || await page.$('.char-list')) fails.push('B-9 a reload did not reopen the tab\'s two heroes on Fennick: '
          + JSON.stringify(await page.evaluate(() => ({ shown: (document.querySelector('#panel-world') || { dataset: {} }).dataset.slot,
            tabs: Array.from(document.querySelectorAll('.char-tab[data-app="show"]')).map((t) => t.textContent.replace(/\s+/g, ' ').trim()), list: !!document.querySelector('.char-list') }))));
        /* ...and Tester, opened a moment after Fennick is drawn, never showed as not open on the way (a Play that vanishes) */
        const flicker = await page.evaluate(() => window.__unopened.slice());
        if (flicker.length) fails.push('B-9 a reload that reopens both heroes showed slot(s) ' + Array.from(new Set(flicker)).join() + ' as not open on the way');
        /* THE SERVER DOES NOT ANSWER THE ROSTER'S READ (QA pass 13 P1: a Level 12 hero read "Empty slot, Create hero" until a reload): the screen
           says so, offers no hero, and the tab's two heroes reopen by themselves once it answers. */
        const quietFrom = errors.length;
        o.loadDown = true;
        await page.reload({ waitUntil: 'load' });
        const waits = await wait(page, () => /couldn.t connect/i.test((document.querySelector('.auth-card') || { textContent: '' }).textContent));
        const over = await page.evaluate(() => ({ create: !!document.querySelector('[data-app="create"]'), card: (document.querySelector('.auth-card') || { innerText: '' }).innerText.replace(/\s+/g, ' ') }));
        if (!waits || over.create || /Empty Slot/.test(over.card)) fails.push('B-9 a reload whose read the server did not answer reads ' + JSON.stringify(over));
        o.loadDown = false;
        const again = await wait(page, () => document.querySelector('#panel-world[data-slot="1"]') && Array.from(document.querySelectorAll('.char-tab[data-app="show"] .char-tab-name')).map((n) => n.textContent).join() === 'Tester,Fennick');
        if (!again) fails.push('B-9 the server answering again did not reopen the tab\'s two heroes by itself');
        errors.splice(quietFrom);   // the planted 500s
        /* A HERO THIS TAB NEVER OPENED IS STILL IN THE STRIP (Andy 2026-11-09, a work PC: "refreshed ... only showed 3 chars"): a tab that
           had only Tester open reloads to Tester, with Fennick beside it as not open (the roster's Level, no bars, a Play), and one press
           plays Fennick beside Tester and shows Fennick. */
        await page.evaluate((uid) => window.HearthriseStorage.session.set('hr-open', JSON.stringify({ uid, slots: [0], viewed: 0 })), UID);
        await page.reload({ waitUntil: 'load' });
        const listed = await wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.char-unopened[data-slot="1"]'));
        const ghost = await page.evaluate(() => { const b = document.querySelector('.char-unopened[data-slot="1"]');
          return b && { name: b.querySelector('.char-tab-name').textContent, line: b.querySelector('.char-tab-doing').textContent, play: b.querySelector('.char-unopened-play').textContent,
            bars: b.querySelectorAll('.char-bar').length, open: Array.from(document.querySelectorAll('.char-tab[data-app="show"]')).map((t) => t.getAttribute('data-slot')).join() }; });
        if (!listed || !ghost || ghost.name !== 'Fennick' || ghost.line !== 'Level 10' || ghost.play !== 'Play' || ghost.bars || ghost.open !== '0')
          fails.push('B-9 a reload of a tab that had only Tester open lists Fennick as ' + JSON.stringify(ghost));
        else {
          await page.click('.char-unopened[data-slot="1"]');
          const opened = await wait(page, () => document.querySelector('#panel-world[data-slot="1"]') && document.querySelector('.char-tab[data-app="show"][data-slot="1"].is-shown')
            && document.querySelector('.char-tab[data-app="show"][data-slot="0"]') && !document.querySelector('.char-unopened'));
          if (!opened) fails.push('B-9 one press on Fennick, not open, did not play Fennick beside Tester: ' + JSON.stringify(await page.evaluate(() => ({
            shown: (document.querySelector('#panel-world') || { dataset: {} }).dataset.slot, tabs: Array.from(document.querySelectorAll('.char-tab, .char-unopened')).map((t) => t.className + ':' + t.getAttribute('data-slot')) }))));
        }
        /* A FRESH TAB (its own tab store) REOPENS WHAT THIS DEVICE PLAYED LAST (critic 2026-12-21 P2-11: four heroes, every load stopped on four
           Play presses): Tester and Fennick, Fennick shown, with no list and no press. A device with no record lists both heroes by name. */
        const tab = await ctx.newPage();
        await stubServer(tab, o);
        const slowBefore = await slowness(page), from = Date.now();
        await tab.goto(base + '/play.html', { waitUntil: 'load' });
        const reopened = await wait(tab, () => document.querySelector('#panel-world[data-slot="1"]') && Array.from(document.querySelectorAll('.char-tab[data-app="show"] .char-tab-name')).map((n) => n.textContent).join() === 'Tester,Fennick', null, 25000);
        /* ...and soon: a player waits 2.3 s for the first hero and 3.4 s for four (a new tab on v0.3.60 and v0.3.61, six loads each). Here two heroes take 2.0 s,
           and 3.5 s with two other suites running: twice the quiet time, times how slow this machine is at the moment (it once took over 8 s, look 53032091572) */
        const tookMs = Date.now() - from, slow = Math.max(slowBefore, await slowness(tab));
        if (reopened && tookMs > FRESH_TAB_MS * slow) fails.push('B-9 a fresh tab took ' + tookMs + ' ms to show both heroes, on a machine ' + slow.toFixed(1) + ' times slower than a quiet one (budget ' + FRESH_TAB_MS + ' ms at 1)');
        if (!reopened || await tab.$('.char-list')) fails.push('B-9 a fresh tab did not reopen the device\'s last heroes on Fennick: ' + JSON.stringify(await tab.evaluate(() => ({ shown: (document.querySelector('#panel-world') || { dataset: {} }).dataset.slot,
          tabs: Array.from(document.querySelectorAll('.char-tab[data-app="show"] .char-tab-name')).map((n) => n.textContent), list: Array.from(document.querySelectorAll('.char-row .char-name')).map((n) => n.textContent.trim()) }))));
        await tab.close();
        await page.evaluate(() => window.HearthriseStorage.remove('hr-open'));
        const tab2 = await ctx.newPage();
        await stubServer(tab2, o);
        await tab2.goto(base + '/play.html', { waitUntil: 'load' });
        await wait(tab2, () => document.querySelectorAll('[data-app="play"]').length === 2);
        const after = await tab2.evaluate(() => Array.from(document.querySelectorAll('.char-row .char-name')).map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
        if (after.length !== 2 || !/^Tester/.test(after[0]) || !/^Fennick/.test(after[1])) fails.push('B-9 a fresh tab on a device with no record lists the heroes as ' + JSON.stringify(after));
        await tab2.close();
        /* The server no longer holds Fennick: the reload falls back to the characters screen. */
        delete o.heroes[1];
        await page.reload({ waitUntil: 'load' });
        const safe = await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]') && document.querySelectorAll('.char-row').length === 1);
        if (!safe || await page.$('#panel-world')) fails.push('B-9 a reload whose shown hero the server no longer holds did not fall back to the characters screen');
        /* THE PLAY-AT-ONCE LIMIT (four; here the server says one): Fennick, past it, stays in the strip with no Play, and a press on
           Fennick says why in one plain line on the screen, 12 px or more, and opens nothing and asks the server nothing. */
        o.heroes[1] = 'Fennick'; o.maxConcurrent = 1;
        await page.reload({ waitUntil: 'load' });
        await wait(page, () => document.querySelector('[data-app="play"][data-slot="1"]'));
        await page.click('[data-app="play"][data-slot="0"]');
        const capped = await wait(page, () => document.querySelector('#panel-world[data-slot="0"]') && document.querySelector('.char-unopened.is-full[data-slot="1"]'));
        const reads = () => o.asked.filter((k) => k === 'hr_load:1' || k === 'hr-accrue:1').length;
        const before = reads();
        if (capped) await page.click('.char-unopened[data-slot="1"]');
        const said = capped && await wait(page, () => !!(document.querySelector('.char-strip-note.is-on') || {}).textContent);
        await page.waitForTimeout(300);
        const cap = await page.evaluate(() => { const n = document.querySelector('.char-strip-note'), b = document.querySelector('.char-unopened[data-slot="1"]'), r = n ? n.getBoundingClientRect() : null;
          return { text: n && n.textContent, px: n && parseFloat(getComputedStyle(n).fontSize), on: !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            play: b && getComputedStyle(b.querySelector('.char-unopened-play')).display, shown: (document.querySelector('#panel-world') || { dataset: {} }).dataset.slot,
            open: document.querySelectorAll('.char-tab').length }; });
        if (!capped || !said || cap.text !== 'You can play 1 hero at a time. Sign out to pick Fennick.' || !(cap.px >= 12) || !cap.on
          || cap.play !== 'none' || cap.shown !== '0' || cap.open !== 1 || reads() !== before)
          fails.push('B-9 at the play-at-once limit a press on Fennick, not open, reads ' + JSON.stringify({ capped: !!capped, said: !!said, ...cap, asked: reads() - before }));
      }
      if (errors.length) fails.push('B-9 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-11 four hero slots from the start, two heroes in them: nothing for sale, the two heroes listed and no empty slot (Tyler RD-Q6 a)
      const o = { heroes: { 0: 'Tester', 1: 'Fennick' }, created: [], slots: [0, 1, 2, 3], purse: 14100, goldV: 7 };
      const { ctx, page, errors } = await fresh(o);
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelectorAll('.char-row').length === 2);
      const lead = await page.evaluate(() => Array.from(document.querySelectorAll('.auth-lead')).map((p) => p.textContent).join(' | '));
      if (/Room for|at a time|Heroes:/.test(lead) || await page.$('[data-app="buy-slot"]') || await page.$('.slot-offer')
        || await page.$('.char-row.is-empty') || await page.$('[data-app="create"]'))
        fails.push('B-11 the line over two heroes of four reads ' + JSON.stringify(lead) + ', or a slot is still for sale or shown empty');
      /* B-11b (UI audit 2026-11-18): each hero's row shows its own figure, drawn, at a whole 2x or more, at the desktop and the phone widths */
      for (const vp of [[1440, 900], [922, 423], [667, 375]]) {
        await page.setViewportSize({ width: vp[0], height: vp[1] });
        const drawn = await wait(page, () => document.querySelectorAll('.char-row canvas.char-face[data-drawn]').length === 2, null, 5000);
        const faces = await page.evaluate(() => Array.from(document.querySelectorAll('.char-row canvas.char-face'))
          .map((c) => { const k = c.getBoundingClientRect().width / c.width; return Math.abs(k - Math.round(k)) < 0.01 && k >= 2; }));
        if (!drawn || faces.length !== 2 || faces.some((f) => !f)) fails.push('B-11b at ' + vp.join('x') + ' the hero figures read ' + JSON.stringify({ drawn: !!drawn, faces }));
      }
      await page.setViewportSize({ width: 1280, height: 720 });
      if (errors.length) fails.push('B-11 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    { // B-10 a refused refresh lands on sign-in, once, with no retry loop
      const o = { revoked: false, dead: 0, asked: [] };
      const { ctx, page } = await fresh(o);
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      await wait(page, () => document.querySelector('#panel-world[data-slot="0"]'));
      /* the page's own opening reads are over first: a slow runner still had Chat's on its way and counted it as the dead session's (run 50144285258) */
      for (let k = 0; k < 40 && !o.asked.some((n) => n.startsWith('hr_chat_recent')); k++) await page.waitForTimeout(200);
      await page.waitForTimeout(300);
      o.revoked = true;
      /* a re-join of the push topic makes the character ask the engine (one hello per join; a frame never does) */
      await page.evaluate((uid) => { window.__refuseRefresh = true; window.__hub.join('hr:' + uid + ':0'); }, UID);
      const out = await wait(page, () => document.querySelector('form[data-auth="sign-in"]') && /You were signed out\. Sign in again\./.test(document.body.innerText));
      if (!out) fails.push('B-10 a refused refresh did not land on sign-in with "You were signed out. Sign in again."');
      await page.waitForTimeout(1500);
      if (o.dead > 3) fails.push('B-10 the dead session sent ' + o.dead + ' calls: ' + JSON.stringify(o.deadNames || []));
      const left = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => k === 'hr-auth' || k === 'hr-tab-id'));
      if (out && left.length) fails.push('B-10 session copies left after the session ended: ' + left.join(', '));
      await ctx.close();
    }

    { // B-25 a kept login the auth server cannot renew shows Reconnecting, never the form, and goes on by itself; a refused one signs in
      const { ctx, page } = await fresh({});
      /* the stored login whole and expired (supabase-js must renew it), the auth server down from the page's first script */
      await ctx.addInitScript(() => {
        if (sessionStorage.getItem('qa-auth') === 'down') window.__authDown = true;
        if (sessionStorage.getItem('qa-auth') === 'refuse') window.__authRefuse = true;
      });
      /* the team's notice of a planned update (status.json, src/app/site-notice.js) reads above the account screen, not under its backdrop */
      await page.route('**/status.json*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ kind: 'deploy', from: new Date(Date.now() - 60000).toISOString(),
        at: new Date(Date.now() + 15 * 60000).toISOString(), until: new Date(Date.now() + 45 * 60000).toISOString() }) }));
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      if (!(await wait(page, () => { const n = document.querySelector('[data-site-notice]'); if (!n) return false; const b = n.getBoundingClientRect();
        /* the backdrop is the account screen's fixed ::before inside its own stacking context, and takes no pointer, so a hit test passes through it:
           the notice must be positioned above it */
        const s = getComputedStyle(n);
        return b.height > 0 && b.top >= 0 && s.position !== 'static' && Number(s.zIndex) >= 1 && /^Update at /.test(n.innerText); }, null, 15000)))
        fails.push('B-25 a planned update\'s notice is missing or hidden under the account screen');
      await page.unroute('**/status.json*');
      const keep = ([how, uid]) => {
        localStorage.setItem('hr-auth', JSON.stringify({ access_token: 'jwt-old', refresh_token: 'r-old', expires_at: Math.floor(Date.now() / 1000) - 60,
          user: { id: uid, email: 'qa@example.test' } }));
        sessionStorage.setItem('qa-auth', how);
      };
      await page.evaluate(keep, ['down', UID]);
      await page.reload({ waitUntil: 'load' });
      const held = await wait(page, () => document.querySelector('[data-reconnecting]'));
      if (!held) fails.push('B-25 an expired login with the auth server down did not show Reconnecting: ' + (await page.evaluate(() => document.body.innerText.slice(0, 160))));
      if (await page.evaluate(() => !!document.querySelector('form[data-auth]'))) fails.push('B-25 the sign-in form was drawn over a login that was kept');
      /* the network back: the browser says so and the auth server answers with the login */
      await page.evaluate(() => { window.__authDown = false; sessionStorage.removeItem('qa-auth'); window.dispatchEvent(new Event('online')); });
      if (held && !(await wait(page, () => document.querySelector('[data-app="play"]') && !document.querySelector('[data-reconnecting]'))))
        fails.push('B-25 the network came back and the page did not go on to the characters with no password');
      await page.evaluate(keep, ['down', UID]);
      await page.reload({ waitUntil: 'load' });
      await wait(page, () => document.querySelector('[data-reconnecting]'));
      await page.evaluate(() => { window.__authDown = false; window.__authRefuse = true; sessionStorage.setItem('qa-auth', 'refuse'); window.dispatchEvent(new Event('online')); });
      if (!(await wait(page, () => document.querySelector('form[data-auth="sign-in"]') && /You were signed out\. Sign in again\./.test(document.body.innerText))))
        fails.push('B-25 a login the auth server refused did not land on sign-in with its line');
      await ctx.close();
    }

    { // B-15 a session that ends while the town prewarm runs stops it: no sheet is asked for a dead account
      const { ctx, page } = await fresh({});
      let release = null, held = 0;
      const gate = new Promise((r) => { release = r; });
      const sheets = [];
      let outAt = Infinity;
      page.on('request', (q) => { if (sheetOf(q.url())) sheets.push([Date.now(), sheetOf(q.url())]); });
      await page.route('**/assets/world/atlas-*.json*', async (r) => { held++; await gate; return r.continue(); });
      await page.goto(base + '/play.html', { waitUntil: 'load' });
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      await page.fill('input[name=email]', 'qa@example.test');
      await page.fill('input[name=password]', 'not-a-real-password');
      await page.click('.auth-submit');
      await wait(page, () => document.querySelector('[data-app="sign-out"]') && document.querySelector('[data-app="play"]'));
      for (let i = 0; i < 100 && !held; i++) await page.waitForTimeout(50);
      outAt = Date.now();
      await page.click('[data-app="sign-out"]');
      await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
      release();
      await page.waitForTimeout(1500);
      if (!held) fails.push('B-15 harness: the town prewarm never asked for the atlas manifests');
      const early = sheets.filter(([t]) => t < outAt).map(([, n]) => n), late = sheets.filter(([t]) => t >= outAt).map(([, n]) => n);
      if (held && early.length) fails.push('B-15 harness: ' + early.length + ' sheet(s) were asked for before the sign-out with the manifests held (' + held + ' held): ' + early.join(', '));
      if (held && late.length) fails.push('B-15 the prewarm of a signed-out account asked for ' + late.length + ' sheet(s): ' + late.join(', '));
      await ctx.close();
    }

    { // B-7
      const NOTICE = '[data-closed-notice]', CHECK = '[data-closed="check"]', COPY = '[data-closed="copy"]';
      /* No rule here is about how fast a page boots: DOMContentLoaded, never the `load` event, and the machine's time (alpha-windows' BOOTED note). */
      /* The notice has its own words in the day before the doors open (src/data/beta-doors.js), so each pass says when that is: long past, or soon. */
      const landOnNotice = async (page, doors = '2000-01-01T00:00:00Z') => {
        await page.route('**/src/data/beta-doors.js*', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/DOORS_OPEN_AT = '[^']+'/, "DOORS_OPEN_AT = '" + doors + "'") }); });
        await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
        await wait(page, () => document.querySelector('form[data-auth="sign-in"]'), null, 60000);
        await page.fill('input[name=email]', 'qa@example.test');
        await page.fill('input[name=password]', 'not-a-real-password');
        await page.click('.auth-submit');
        return wait(page, (q) => document.querySelector(q), NOTICE, 30000);
      };
      const lineOf = (page) => page.evaluate((q) => document.querySelector(q + ' .auth-message').textContent, NOTICE);
      const o = { closed: true, heroes: {}, created: [] };
      const { ctx, page, errors } = await fresh(o, { width: 1366, height: 768 });
      if (!(await landOnNotice(page))) fails.push('B-7 the closed answer did not show the closed notice');
      else if (notice) {
        const said = await page.evaluate((q) => document.querySelector(q).innerText, NOTICE);
        if (!/Hearthrise is invite only, and this account isn.t on the list yet/.test(said) || !/signed up/i.test(said) || !/Send this Account ID to the player who sent the invite/.test(said)) fails.push('B-7 the notice does not say what is going on and what to do: ' + JSON.stringify(said));
        if (!said.includes(UID)) fails.push('B-7 the notice does not show the account id: ' + JSON.stringify(said));
        if (/qa@example\.test/.test(said)) fails.push('B-7 the notice shows more of the account than its id');

        await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
        await page.click(COPY);
        await wait(page, (q) => document.querySelector(q + ' .auth-message').textContent !== '', NOTICE, 3000);
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        if (copied !== UID) fails.push('B-7 Copy put ' + JSON.stringify(copied) + ' on the clipboard, want the account id');
        if (!/^Copied/.test(await lineOf(page))) fails.push('B-7 Copy did not say it copied: ' + JSON.stringify(await lineOf(page)));
        /* A clipboard that refuses: said, and the id left selected to copy by hand. */
        await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); document.execCommand = () => false; getSelection().removeAllRanges(); });
        await page.click(COPY);
        await wait(page, (q) => /couldn.t copy it/.test(document.querySelector(q + ' .auth-message').textContent), NOTICE, 3000);
        if (!/couldn.t copy the ID/i.test(await lineOf(page))) fails.push('B-7 a refused copy did not say why: ' + JSON.stringify(await lineOf(page)));
        if ((await page.evaluate(() => String(getSelection()))) !== UID) fails.push('B-7 a refused copy did not leave the id selected');

        /* Check again: off while it asks, a no says why, no answer says so. */
        const offAtPress = await page.evaluate((q) => { const b = document.querySelector(q); b.click(); return b.disabled; }, CHECK);
        if (!offAtPress) fails.push('B-7 Check again stayed on while it asked');
        await wait(page, (q) => !document.querySelector(q).disabled, CHECK, 4000);
        if (!/^Not on the invite list yet$/.test(await lineOf(page))) fails.push('B-7 a no does not say why: ' + JSON.stringify(await lineOf(page)));
        o.down = true;
        await page.click(CHECK);
        await wait(page, (q) => !document.querySelector(q).disabled, CHECK, 4000);
        if (!/^Couldn.t connect\. Try again\.$/.test(await lineOf(page))) fails.push('B-7 a failed check reads as ' + JSON.stringify(await lineOf(page)));
        o.down = false;
        if (await page.$('form[data-auth="sign-in"]')) fails.push('B-7 a check landed on the sign-in screen');

        /* Added on the server: the next check goes on to the characters, signed in all along. */
        o.closed = false;
        await page.click(CHECK);
        if (!(await wait(page, () => document.querySelector('[data-app="create"][data-slot="0"]'), null, 30000))) fails.push('B-7 once admitted, Check again did not reach the characters: ' + JSON.stringify((await page.evaluate(() => document.body.innerText)).slice(0, 160)));
        if (await page.$('form[data-auth="sign-in"]')) fails.push('B-7 once admitted, the account has to sign in again');
      }
      const bad = errors.filter((e) => !/Failed to load resource/.test(e));   // the refused and the dropped reads above are the browser's own lines
      if (bad.length) fails.push('B-7 console errors: ' + bad.slice(0, 3).join(' | '));
      await ctx.close();

      if (notice) for (const [vp, doors] of [[{ width: 1366, height: 768 }], [{ width: 922, height: 423 }], [{ width: 667, height: 375 }], [{ width: 667, height: 375 }, new Date(Date.now() + 16 * 3600e3).toISOString()]]) {
        const s = await fresh({ closed: true }, vp);
        if (!(await landOnNotice(s.page, doors))) fails.push('B-7 no notice at ' + vp.width + 'x' + vp.height);
        else {
          const off = await s.page.evaluate(([q]) => Array.from(document.querySelectorAll(q + ' button, ' + q + ' a, ' + q + ' .auth-id-value')).filter((n) => { const r = n.getBoundingClientRect();
            return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map((n) => n.textContent.trim().slice(0, 16)), [NOTICE]);
          if (off.length) fails.push('B-7 at ' + vp.width + 'x' + vp.height + ' these run off the screen: ' + off.join(', '));
          const small = await s.page.evaluate((q) => Array.from(document.querySelectorAll(q + ' *')).filter((n) => n.childNodes.length && n.textContent.trim() && parseFloat(getComputedStyle(n).fontSize) < 12).length, NOTICE);
          if (small) fails.push('B-7 at ' + vp.width + 'x' + vp.height + ': text under 12 px');
          if (doors) {
            const said = await s.page.evaluate((q) => document.querySelector(q).innerText, NOTICE);
            if (!/doors open \w+day.* \d/i.test(said) || /invite/i.test(said)) fails.push('B-7 the day before the doors open, the notice does not name the day and time: ' + JSON.stringify(said));
          }
          await s.page.click('[data-closed-notice] [data-app="sign-out"]');
          if (!(await wait(s.page, () => document.querySelector('form[data-auth="sign-in"]')))) fails.push('B-7 Sign Out did not work on the notice at ' + vp.width + 'x' + vp.height);
        }
        await s.ctx.close();
      }
    }
  } catch (e) {
    if (e !== STOP) throw e;
  } finally {
    await browser.close();
    server.close();
    if (armLease === browser) armLease = null;
  }
  return fails;
}

const MUTANTS = [
  /* The mutants planted in modules a page only hosts (the slot offer, the admission read, the server link, the legal Markdown) are proven
     in Node (tests/client-boot-pure.mjs, lane/c-rules-in-node 2026-11-20): a new one goes there, by the rule id that catches it here. */
  ['the loading shell stays over the first screen', 'src/app/boot.js', '    if (loading) loading.remove();\n', ''],
  ['the town waits for every hunting ground\'s manifest again (B-25)', 'src/world/atlas.js', 'sets = TOWN_SETS', 'sets = FIRST_OPEN_SETS'],
  ['a key pressed as a hero\'s screen comes up is lost (QA pass 15, B-24)', 'src/app/world-pane.js', "  doc.addEventListener('keydown', holdKey, true);\n", ''],
  ['the loading bar never moves', 'src/platform/load-shell.js', '      paint();\n', ''],
  ['the loading bar reads full on the page\'s own files (QA pass 14, B-16)', 'src/platform/load-shell.js', 'var SIGN_IN_SHARE = 30;', 'var SIGN_IN_SHARE = 100;'],
  ['a module that cannot load is not said', 'src/platform/load-shell.js', "    failed = true;\n", "    return;\n"],
  ['one 503 stops the page again (B-19)', 'src/platform/load-shell.js', 'var pause = spendRetry();\n    if (pause === null) { sayFailed(); return; }', 'sayFailed(); return;\n    var pause = 0;'],
  ['the page reloads for ever (B-19)', 'src/platform/load-shell.js', 'if (spent >= RETRY_PAUSES.length) return null;', 'if (spent >= 99) return null;\n      spent = 0;'],
  ['the reloads are spent and nothing is said (B-19)', 'src/platform/load-shell.js', '  function sayFailed() {\n', '  function sayFailed() {\n    return;\n'],
  ['the words stand with no press (B-19)', 'src/platform/load-shell.js', '    shell.appendChild(again);\n', ''],
  ['the press is painted but takes no click (B-19)', 'src/styles/app.css', '.boot-shell-again { pointer-events: auto; ', '.boot-shell-again { '],
  ['the press cannot be seen with no image (B-19)', 'src/styles/app.css', 'border: 0; background: var(--gold); color: var(--bg-0); font-family: var(--f-ui); font-size: var(--t-body); font-weight: 700; cursor: pointer; }', 'border: 0; background: none; color: var(--bg-0); cursor: pointer; }'],
  ['a third party\'s failure reloads the page (B-19)', 'src/platform/load-shell.js', "if (url.indexOf(win.location.origin) !== 0 || !/\\.js(\\?|$)/.test(url)) return;", 'if (!/\\.js(\\?|$)/.test(url)) return;'],
  ['a failure behind the first screen reloads under the player (B-19)', 'src/platform/load-shell.js', [['    if (!shell.parentNode) return;\n    var pause', '    var pause'], ['if (shell.parentNode) win.location.reload(); else giveBack();', 'win.location.reload();'], ['if (failed || !t || !shell.parentNode || (t.tagName', 'if (failed || !t || (t.tagName']]],
  ['a lost preload of the game half plans a reload (B-19)', 'src/platform/load-shell.js', "    if (t.tagName === 'LINK' && !pageOwn[url]) return;", ''],
  ['the reload comes though the screen is up by now (B-19)', 'src/platform/load-shell.js', 'if (shell.parentNode) win.location.reload(); else giveBack();', 'win.location.reload();'],
  ['a game file that failed gets no second go (B-19)', 'src/app/boot.js', "    if (typeof win.HearthriseRetryLoad === 'function' && win.HearthriseRetryLoad()) return;\n", ''],
  /* this anchor and the prewarm one stop before the specifier's query, so they read the source stamped or bare (the page is served stamped) */
  ['the sign-in screen waits for the game again (B-19)', 'src/app/boot.js', "import { GAME_MODULES, IRON_MODULES } from './game-modules.js",
    "import './game-half.js';\nimport { GAME_MODULES, IRON_MODULES } from './game-modules.js"],
  ['the World\'s module gets no second go (B-19)', 'src/app/world-pane.js', "reloading = typeof win.HearthriseRetryLoad === 'function' && win.HearthriseRetryLoad();", 'void win;'],
  ['a lost stylesheet is never asked for again (B-19)', 'src/platform/load-shell.js', 'function askAgain() {', 'function askAgain() { return;'],
  ['a stylesheet lost twice stays lost (B-19)', 'src/platform/load-shell.js', '    link.onerror = askAgain;\n', ''],
  /* The wait for the parse (load-shell.js failedNow) has no planted defect since the language layer put storage.js ahead of load-shell.js in play.html: the store is always up. */
  ['the page paints no loading shell', 'play.html', '<p class="boot-shell-line" data-pt="Carregando Hearthrise…" data-pl="Wczytywanie Hearthrise…">Loading Hearthrise…</p>', ''],
  ['a made hero\'s press asks the server again', 'src/app/hero-create.js', "    if (made) { enter(); return; }\n", ''],
  ['Enter town comes back live under a slow town', 'src/app/hero-create.js', "    hold(t('heroes.entering'));\n", ''],
  ['a lost answer\'s retry gets a new key', 'src/app/hero-create.js', "    if (!tried || tried.name !== name || tried.set !== picked) tried =", '    tried ='],
  ['a first hero comes with a way picked for the player (GR-24)', 'src/app/hero-create.js', '  let picked = null;\n', "  let picked = 'tank';\n"],
  ['no Hearth behind the sign-in (B-23)', 'src/app/boot.js', "renderAuthScreen(box, auth, mode, { signedIn: () => startAccount(false) });\n    raiseBackdrop(root, win);", "renderAuthScreen(box, auth, mode, { signedIn: () => startAccount(false) });"],
  ['the Hearth is asked for before the crest is in (B-23)', 'src/app/auth-backdrop.js', '  if (!crest || crest.complete) after();\n', '  ask();\n  if (!crest || crest.complete) after();\n'],
  ['the Hearth picture is let go after its load (B-23, a GC between load and draw asks again)', 'src/app/auth-backdrop.js', '      held = img;\n', ''],
  ['the Hearth is drawn at a fraction of a device px (B-23)', 'src/styles/app.css', 'calc(1024 * var(--art-px)) calc(640 * var(--art-px))', '2048px 1280px'],
  ['a sign-up sent keeps its fields', 'src/styles/app.css', '.auth-card.is-sent .auth-field, .auth-card.is-sent .auth-submit { display: none; }\n', ''],
  ['a line comes back under the name on the sign-in', 'src/app/sign-in.js', `'<p class="auth-name">Hearthrise</p>'`, `'<p class="auth-name">Hearthrise</p><p class="auth-pitch">Hunts keep going with the game closed</p>'`],
  ['Enter town runs under the fold at 1366x768', 'src/styles/app.css', '.auth:has(.auth-card.is-create) .auth-brand { display: none; }\n', ''],
  ['the color strips are gone though the world draws them', 'src/data/outfits.js', 'export const HERO_DYES_SHOWN = true;', 'export const HERO_DYES_SHOWN = false;'],
  ['the characters screen draws no hero (B-11b)', 'src/app/boot.js', "G.drawRosterFaces(list, roster)", "Promise.resolve()"],
  ['a hero is drawn at 1x on the list (B-11b)', 'src/styles/app.css', '.char-face { flex: none; display: block; width: calc(64 * var(--art-px));', '.char-face { flex: none; display: block; width: 42px;'],
  ['the notice page boots the app', 'index.html', '</body>', '<script type="module" src="src/app/boot.js?v=1"></script></body>'],
  ['the strip\'s tools ride behind the hero tabs (B-4)', 'src/styles/app.css', '.char-strip-tools { display: flex; align-items: stretch; flex: none; margin-left: auto; }', '.char-strip-tools { display: flex; align-items: stretch; flex: none; }'],
  ['signing out shows the next hero (B-5)', 'src/session/account-session.js', 'this._chars.size && !this._ending ? this.characters()[0].slot : null;', 'this._chars.size ? this.characters()[0].slot : null;'],
  ['signing out keeps the chat until the heroes close (B-5)', 'src/session/account-session.js',
    "    if (this.social) { this.social.destroy(); this.social = null; }\n    for (const slot of Array.from(this._chars.keys())) this.close(slot);",
    "    for (const slot of Array.from(this._chars.keys())) this.close(slot);\n    if (this.social) { this.social.destroy(); this.social = null; }"],
  ['sign-out leaves the session copies', 'src/net/auth.js', '      for (const k of store.keys()) if (k === cfg.authKey', '      for (const k of []) if (k === cfg.authKey'],
  ['the world pane never mounts the shell', 'src/app/world-pane.js', "  shell = mountShell(stage, {", "  shell = { onInset: () => () => {}, paint() {}, destroy() {} }; void ({"],
  ['"not confirmed" offers no new link (B-6)', 'src/app/sign-in.js', 'offerResend(!!r.unconfirmed || sent)', 'offerResend(sent)'],
  ['a sign-up\'s screen offers no second email (B-6)', 'src/app/sign-in.js', 'offerResend(!!r.unconfirmed || sent)', 'offerResend(!!r.unconfirmed)'],
  ['a second email is asked for at once (B-6)', 'src/app/sign-in.js', '    if (sent && again) cool(again, EMAIL_WAIT_S);\n', ''],
  ['every refusal offers a new link (B-6)', 'src/app/sign-in.js', 'offerResend(!!r.unconfirmed || sent)', 'offerResend(true)'],
  ['the typed email is lost between the screens (B-6)', 'src/app/sign-in.js', "on, val('email'));", 'on);'],
  ['a dead email link says nothing (B-6)', 'src/app/boot.js', 'if (m) m.textContent = AUTH_COPY.linkExpired;', ''],
  ['a dead email link stays in the address (B-6)', 'src/app/boot.js', "    if (badLink) win.history.replaceState(null, '', win.location.pathname + win.location.search);\n", ''],
  ['the recovery link is ignored', 'src/app/boot.js', [["if (ev === 'recovery') showAuth('set-password');", "if (ev === 'nothing') showAuth('set-password');"],
    ['const recovering = /type=recovery/.test(win.location.hash);', 'const recovering = false;']]],
  ['the hunt panels never mount', 'src/data/hud-widgets.js', 'min: Object.freeze([320, 64]), opacity: 1, visible: true', 'min: Object.freeze([320, 64]), opacity: 1, visible: false'],
  ['every hero is "Character N" again', 'src/app/character-list.js', "(r.exists ? esc(r.name || t('slots.unnamed'))", "(r.exists ? 'Character ' + (r.slot + 1)"],
  ['a new weapon\'s hero is never asked for at creation (B-9)', 'src/app/hero-create.js', 'outfitArt(doc, version, CARD_SPRITES)', 'outfitArt(doc, version)'],
  ['an empty owned slot offers no Create', 'src/app/character-list.js', `: 'data-app="create"') + ' data-slot="'`, `: 'data-app="nothing"') + ' data-slot="'`],
  ['Create skips the name and colours step', 'src/app/boot.js', "else if (what === 'create') showCreate(slot);",
    "else if (what === 'create') account.create(slot, 'New hero', { head: 13, body: 5, legs: 3, feet: 0 }).then(() => play(slot));"],
  ['a reload lands on the characters screen again (B-9)', 'src/app/boot.js', '    else if (auth.userId()) startAccount(true);', '    else if (auth.userId()) startAccount(false);'],
  ['a reload over a read the server did not answer waits for ever (B-9)', 'src/app/boot.js', "      else if (why === 'roster' && waiting && waiting.seq === paneSeq) drawCharacters(account.lastRoster(), waiting);\n", ''],
  ['a reload whose shown hero does not load stays on the reading screen (B-9)', 'src/app/boot.js', 'if (was && (!unsure || rosterSlots.includes(was.viewed)) && !(was.device && roster.some((r) => r.unnamed)) && await play(was.viewed, was.slots)) return;', 'if (was) { await play(was.viewed, was.slots); return; }'],
  ['the other heroes of a fresh tab open fifteen seconds late (B-9)', 'src/app/boot.js', '    if (account === a) await a.openOthers(others);\n', '    await new Promise((ok) => setTimeout(ok, 15000));\n    if (account === a) await a.openOthers(others);\n'],
  ['a fresh tab forgets what the device played last (B-9, critic 12-21 P2-11)', 'src/session/account-session.js', 'return openOf(this._tab, this.userId, this.config) || (d && { ...d, device: true });', 'return openOf(this._tab, this.userId, this.config);'],
  ['a device record skips a hero still to name (B-9, R-24)', 'src/app/boot.js', ' && !(was.device && roster.some((r) => r.unnamed))', ''],
  /* lane/a-strip-all-heroes (Andy 2026-11-09): the strip lists every hero on the account, one press opens one not open */
  ['a hero this tab never opened is missing from the strip again (B-9)', 'src/app/character-strip.js', 'const unopened = o.account.notOpen().filter(', 'const unopened = [].filter('],
  ['a press on a hero not open does nothing (B-9)', 'src/app/boot.js', "    else if (what === 'open-hero') openHero(slot, t.getAttribute('data-win'));\n", ''],
  ['a hero opened from the strip is not shown (B-9)', 'src/app/boot.js', '    if (r.ok) { openAfter = winId ? { win: winId, tab: null } : null; a.view(slot); }\n', '    if (r.ok) { openAfter = winId; void slot; }\n'],
  ['a hero not open shows live bars (B-9)', 'src/app/character-strip.js', `<small class="char-tab-doing"></small></span></span></button></li>';`,
    `<small class="char-tab-doing"></small></span><span class="char-bars"><i class="char-bar is-hp"><i></i></i></span></span></button></li>';`],
  ['the heroes a reload reopens show Play on the way (B-9)', 'src/app/boot.js', ', soon: () => soon });', ' });'],
  ['the strip offers Play at the play-at-once limit (B-9)', 'src/app/character-strip.js', "  cls(b, 'is-full', full);\n", "  cls(b, 'is-full', false);\n"],
  ['a press at the play-at-once limit says nothing (B-9)', 'src/app/boot.js', "    else if (strip) strip.refused(slot, r.reason === 'limit' ? 'full' : 'failed');\n", ''],
  ['the strip\'s line is under 12 px (B-9)', 'src/styles/app.css', "font-family: var(--f-ui); font-size: var(--t-small); line-height: 1.35; color: var(--ink); }\n.char-strip-note:not(.is-on)", "font-family: var(--f-ui); font-size: 10px; line-height: 1.35; color: var(--ink); }\n.char-strip-note:not(.is-on)"],
  ['a dead session stays in the game', 'src/app/boot.js', "else if (ev === 'signed-out' || ev === 'expired') { if (account)", "else if (ev === 'signed-out') { if (account)"],
  ['the closed answer is ignored', 'src/app/boot.js', "if (why === 'closed-game') showClosed();", "if (why === 'never') showClosed();"],
  ['the bare domain has no Play button (N-1)', 'index.html', '<a class="notice-play" href="play.html?new" data-pt="Jogar" data-pl="Graj">Play</a>', ''],
  ['Play opens Sign In for a new visitor (N-1)', 'src/app/sign-in.js', "!knownHere(win) ? 'create'", "knownHere(win) ? 'create'"],
  ['the front page\'s picture is one lone hero again (N-1)', 'index.html', 'A party of four heroes fighting', 'A new hero fighting'],
  ['the front page says the game is coming soon (N-1)', 'index.html', '<h1>Hearthrise</h1>', '<h1>Coming soon.</h1>'],
  ['the closed notice shows no account id (B-7)', 'src/app/closed-notice.js', "esc(o.id || '')", "''"],
  ['Copy copies something else (B-7)', 'src/utils/dom.js', "writeText(value)", "writeText('')"],
  ['a refused copy leaves nothing selected (B-7)', 'src/utils/dom.js', "  select();\n  try { return win.document.execCommand", "  try { return win.document.execCommand"],
  ['Check again stays lit while it asks (B-7)', 'src/app/closed-notice.js', "    check.disabled = true;\n", ''],
  ['a no reads as no answer (B-7)', 'src/app/closed-notice.js', "tell(doors && answer === 'closed' ? DOORS_TEXT.shut : SAY[answer] || SAY.unanswered);", "tell(SAY.unanswered);"],
  ['the day before the doors asks for an invite (B-7)', 'src/app/closed-notice.js', "const doors = doorsAt(now());", "const doors = null;"],
  ['an admitted account stays on the notice (B-7)', 'src/app/closed-notice.js', "if (answer === 'in') { o.win.location.reload(); return; }", ''],
  ['the account id runs off a phone (B-7)', 'src/styles/app.css', "flex: 1 1 18em; min-height: 36px;", "flex: 0 0 40em; min-height: 36px;"],
  ['the away stamp is not written on hide (B-17)', 'src/app/boot.js', 'if (alerts && doc.hidden) alerts.leaving({ hidden: true });', ''],
  ['the away stamp is not written on page leave (B-17)', 'src/app/boot.js', "win.addEventListener('pagehide', () => { if (alerts) alerts.leaving(); });", ''],
  ['the away stamp goes on a fetch the closing page cancels (B-17)', 'src/shell/alerts.js', 'cs.flushResidue({ keepalive: true, hidden })', 'cs.flushResidue({ hidden })'],
  ['only the away stamp is flushed on the way out, a pending Got it is lost to the reload (B-18)', 'src/shell/alerts.js', 'for (const cs of account.characters()) cs.flushResidue({ keepalive: true, hidden }).catch(() => {});', 'for (const cs of account.characters()) { if (!idle && stampAway(cs, true)) cs.flushResidue({ keepalive: true, hidden }).catch(() => {}); }'],
  ['only the viewed hero is stamped on the way out (B-17)', 'src/shell/alerts.js', 'if (!idle) for (const cs of account.characters()) stampAway(cs, true);', 'if (!idle) for (const cs of account.characters().slice(0, 1)) stampAway(cs, true);'],
  ['the away stamp is written every minute again (B-17)', 'src/shell/away-recap.js', 'export const STAMP_EVERY_MS = AWAY_MIN_MS;', 'export const STAMP_EVERY_MS = 60000;'],
  ['the town\'s sheets wait for Play again', 'src/app/boot.js', "    import('../world/prewarm.js", "    Promise.resolve({ prewarmTown() {} }, '../world/prewarm.js"],
  ["a signed-out account's prewarm runs on (B-15)", 'src/world/prewarm.js', 'live: () => !run.stopped && alive() };', 'live: () => !run.stopped };'],
  ['a kept login the auth server cannot renew shows the sign-in form (B-25)', 'src/app/boot.js', '    else if (auth.unreachable()) showReconnecting(true);\n', ''],
  ['the update notice sits under the account screen\'s backdrop (B-25)', 'src/styles/app.css', '  position: relative; z-index: 1;\n  flex: none; display: flex;', '  flex: none; display: flex;'],
  ['Reconnecting never goes on when the network is back (B-25)', 'src/app/boot.js', '    if (auth.userId()) { startAccount(true); return true; }\n', ''],
  ['the World fetches a prewarmed sheet again', 'src/render/images.js', '  let ready = HELD.get(url);\n  if (ready) { HELD.delete(url); HELD.set(url, ready); return ready; }\n  const still = LET_GO.has(url) && LET_GO.get(url).deref();', '  let ready = null;\n  const still = null;'],
  ['the World downloads every sheet on Play', 'src/world/world-boot.js', '    const sets = await setsOf(id);\n    if (!viewSheets.opensOnView(id)) await sheets.ensure(sets);',
    '    await setsOf(id);\n    await sheets.ensure(Array.from(new Set(Object.keys(book.sprites).map((sid) => book.frame(sid).set))));'],
  ['the town waits for all its sheets again (B-21)', 'src/world/world-boot.js', '    if (!viewSheets.opensOnView(id)) await sheets.ensure(sets);', '    await sheets.ensure(sets);'],
  ['every hero fetches the faction looks again (B-22)', 'src/world/world-boot.js', '    const own = worn.ensure([heroSprite(character)]);', "    const own = worn.ensure(['outfit_flamebearer']);"],
  ['a hero who puts on a faction look is drawn before its set is in (B-22)', 'src/world/world-boot.js', 'heroSprite: () => worn.hero(heroSprite(character)),', 'heroSprite: () => heroSprite(character),'],
  ['the first view asks before the server names its stand (B-21)', 'src/world/view-sheets.js', 'if (!waited && town && !town.placeOn(now.id)) {', 'if (false) {'],
  ['the sheets behind the view are never asked for (B-21)', 'src/world/view-sheets.js', '    sheets.ensure(needs.get(id)).then(whole);\n', ''],
  ['a frame asks for the sheets of the town start while the first view waits for its stand (B-21)', 'src/world/view-sheets.js', 'const held = (id, cast) => (opening ? opensOnView(id) : check(id, cast));', 'const held = check;'],
  ['the frame loop runs while the first view waits (B-21)', 'src/world/view-sheets.js', 'const wakeUp = () => { if (!opening) wake(); };', 'const wakeUp = () => { wake(); };'],
  ['a sheet whose decode never settles holds the town shut (B-21, live v0.2.106)', 'src/render/images.js', 'return Promise.race([img.decode(), new Promise((late) => win.setTimeout(late, DECODE_WAIT_MS))]);', 'return img.decode();'],
  ['a read that never answers holds the town shut (B-21)', 'src/world/view-sheets.js', 'await Promise.race([town.heard(), new Promise((done) => win.setTimeout(done, PLACE_WAIT_MS))]);', 'await new Promise(() => {});'],
  ['a shadow off the view holds the town for its sheet (B-21, v0.2.97: the Weighhouse plaque under the hearth view)', 'src/world/render/canvas-backend.js', " && sh.sprite.set && meets(castBox(sh.sprite, sh.m))) ", ' && sh.sprite.set) '],
  ['a frame naming a sheet on its way is drawn anyway (B-21)', 'src/world/view-sheets.js', 'return miss.some((set) => t - asked.get(set) < SHEET_HOLD_MS);', 'return false;'],
  ['a first view waits on a sheet that never comes past the hold (B-21, report #81)', 'src/world/view-sheets.js', 'await Promise.race([sheets.ensure(missing(now.cast)), new Promise((done) => win.setTimeout(done, SHEET_HOLD_MS))]);', 'await sheets.ensure(missing(now.cast));'],
  ['a sheet that never comes holds the town forever (B-21, report #81)', 'src/world/view-sheets.js', 'return miss.some((set) => t - asked.get(set) < SHEET_HOLD_MS);', 'return miss.length > 0;'],
  ['a failed sheet ends the town instead of drawing stubs (B-21)', 'src/world/atlas.js', "}, (e) => {\n        console.warn('[world] atlas", "}, (e) => {\n        throw e;\n        console.warn('[world] atlas"],
  ['a scene shows before its sheets arrive', 'src/world/world-boot.js', "could not be prepared', e));\n      }\n      return null;",
    "could not be prepared', e));\n      }"],
  ['a closed pane still draws a sheet that lands late', 'src/world/world-boot.js', '    if (gone) return;\n    if (running)', '    if (running)'],
  /* B-20: the Privacy Policy and the Terms from the sign-in screens */
  ['the sign-up says nothing of the Terms or the Privacy Policy (B-20)', 'src/app/sign-in.js', "(LEGAL_LINE[mode] || '')", "''"],
  ['the reader takes the form away, and what was typed with it (B-20)', 'src/app/legal-reader.js', '  box.appendChild(host);\n', "  box.innerHTML = '';\n  box.appendChild(host);\n"],
  ['the reader cannot be closed with Escape (B-20)', 'src/app/legal-reader.js', "if (e.key === 'Escape') { e.preventDefault(); shut(); return; }", ''],
  ['the reader does not give the focus back (B-20)', 'src/app/legal-reader.js', "if (opener && typeof opener.focus === 'function' && opener.isConnected) opener.focus();", ''],
  ['the reader is wider than a phone (B-20)', 'src/styles/app.css', '.auth-card.auth-doc-card { width: min(46rem, 100%);', '.auth-card.auth-doc-card { width: 46rem;'],
  ['the reader\'s words are under 12 px (B-20)', 'src/styles/app.css', 'padding: 4px 6px 4px 0; font-size: var(--t-small);', 'padding: 4px 6px 4px 0; font-size: 11px;'],
];

/* --shard=K/N (smoke.yml, 2026-11-17: 98 mutants took 60-65 min of in-page's 80, and run 44172169809 was cancelled in them): every Nth
   of the chosen mutants from the Kth, as tests/utc-midnight-replay.mjs does. The clean control runs in every shard that holds a mutant, so
   each shard's reds mean what the whole run's do. A malformed shard is the harness's fault: exit 2 before any page boots. */
const SHARD = (() => {
  const a = process.argv.find((x) => x.startsWith('--shard'));
  const m = a && /^--shard=(\d+)\/(\d+)$/.exec(a);
  if (a && (!m || +m[1] < 1 || +m[1] > +m[2])) { console.error('  HARNESS: bad ' + a + ' (want --shard=K/N, 1 <= K <= N)'); process.exit(2); }
  return m ? { k: +m[1], n: +m[2] } : null;
})();

/* ONE ARM NEVER ENDS THE SWEEP (run 44379537315: the clean control's B-5 press timed out, the rejection went uncaught and shard 2/3
   died with its 35 mutants unjudged; run 44238664696: a mutant's evaluate threw out of checks the same way). Every arm (the plain run,
   the clean control, each mutant) runs inside bounded() and is judged by tests/_mutant-verdict.mjs: an exception out of the run is
   HARNESS, never a catch and never the end of the process; an arm still running at ARM_DEADLINE_MS has its pages closed (its lease)
   and is HARNESS the same way. A clean control that throws or hangs is the harness's red, said so, exit 2: no mutant is judged against
   it. A mutant judged HARNESS is said so, the sweep goes on to the next, and the run exits 2 (1 when one escaped). --selftest plants
   each case with no browser. */
const ARM_DEADLINE_MS = 10 * 60 * 1000;   // the slowest arm, the clean control, takes about 2 min on a hosted runner (run 44366545745: 108 s)
const UNWIND_MS = 30000;                  // how long a stopped arm gets to close its server before the next arm starts
let armLease = null;                      // the browser lease of the arm now running (set by checks)

/** run() raced against `ms`: its result, its own throw, or (late) a throw once stop() has closed its pages and it has unwound. */
async function bounded(run, { ms = ARM_DEADLINE_MS, unwindMs = UNWIND_MS, stop = () => (armLease ? armLease.close() : undefined) } = {}) {
  const arm = Promise.resolve().then(run);
  const LATE = Symbol('late');
  let timer = null;
  const first = await Promise.race([arm, new Promise((k) => { timer = setTimeout(() => k(LATE), ms); })]).finally(() => clearTimeout(timer));
  if (first !== LATE) return first;
  await Promise.resolve().then(stop).catch(() => {});
  let wait2 = null, stuck = null;   // what the closed page threw, where: the step the arm was stuck on
  await Promise.race([arm.catch((e) => { stuck = e; }), new Promise((k) => { wait2 = setTimeout(k, unwindMs); })]).finally(() => clearTimeout(wait2));
  const late = new Error('the arm was still running after ' + Math.round(ms / 1000) + ' s (its pages were closed' + (stuck ? '; it was on: ' + String(stuck.message || stuck).split('\n')[0].slice(0, 120) : '') + ')');
  /* the stuck step's frames, never bounded()'s own: harnessFail names the guard line from them */
  late.stack = late.message + (stuck && stuck.stack ? '\n' + String(stuck.stack).split('\n').filter((l) => /^\s+at /.test(l)).join('\n') : '');
  throw late;
}

/** The --mutate sweep: `control`, then every arm ({ name, run } or { name, missing }), each judged on its own. Returns the exit code. */
async function sweep(control, arms, { log = console.log, bound = (run) => bounded(run), judgeArm = (run) => judge(() => bound(run)) } = {}) {
  let clean;
  try { clean = await bound(control); } catch (e) { log('  ✗ clean control HARNESS: ' + harnessFail('the run', e) + ' — no mutant is judged'); return 2; }
  if (clean.length) {
    const harness = clean.some((f) => String(f).startsWith(HARNESS));
    log('  ✗ clean control ' + (harness ? 'HARNESS' : 'RED') + ': ' + clean.join('; '));
    return harness ? 2 : 1;
  }
  log('  ✓ clean control green');
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const a of arms) {
    if (a.missing) { counts.escaped++; log('  ✗ ' + a.name + ' — anchor not found in ' + a.missing); continue; }
    log(report(a.name, await judgeArm(a.run), counts));
  }
  log(counts.escaped || counts.harness ? 'client-boot --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not a catch), ' + counts.caught + ' caught'
    : 'client-boot --mutate: ' + arms.length + '/' + arms.length + ' mutants caught');
  return exitOf(counts);
}

/* --selftest: sweep() over planted arms, no browser. The arm that hung run 44379537315 (a page.click TimeoutError thrown out of
   checks) and an arm that never settles are each HARNESS and the sweep reaches the arm after them; the same two as the clean control
   end the sweep with 2 before any mutant; a rule's red is a catch, nothing red an escape. Then the same cases through a sweep with no
   per-arm guard must fail it (the proof bites). */
async function selftest() {
  const clickHang = () => Promise.reject(Object.assign(new Error("page.click: Timeout 30000ms exceeded.\nCall log:\n  - waiting for locator('.char-tab[data-app=\"show\"][data-slot=\"0\"]')\n"
    + '    - locator resolved to <button type="button" data-slot="0" data-app="show" class="char-tab">…</button>\n  - attempting click action\n    - element is visible, enabled and stable\n    - performing click action'),
    { name: 'TimeoutError', stack: 'page.click: Timeout 30000ms exceeded.\n    at checks (/w/tests/client-boot.mjs:533:18)\n    at async main (/w/tests/client-boot.mjs:1630:17)' }));
  let closing = null;
  const never = () => new Promise((_, no) => { closing = () => no(Object.assign(new Error('page.evaluate: Target page, context or browser has been closed'),
    { stack: 'page.evaluate: Target page, context or browser has been closed\n    at checks (/w/tests/client-boot.mjs:887:20)\n    at async main (/w/tests/client-boot.mjs:1700:9)' })); });
  const deaf = () => new Promise(() => {});   // ignores the close too: only UNWIND bounds it
  const ok = () => Promise.resolve([]), red = (id) => () => Promise.resolve([id + ' the planted rule went red']);
  const runSweep = async (control, arms, judgeArm) => {
    const lines = [], ran = [], stops = { n: 0 };
    const stop = () => { stops.n++; if (closing) closing(); };
    const bound = (run) => bounded(run, { ms: 150, unwindMs: 150, stop });
    const tag = (a) => (a.run ? { name: a.name, run: () => { ran.push(a.name); return a.run(); } } : a);
    const o = { log: (l) => lines.push(l), bound, ...(judgeArm ? { judgeArm: judgeArm(bound) } : {}) };
    let timer = null;
    const code = await Promise.race([sweep(control, arms.map(tag), o).catch((e) => 'threw: ' + String(e && e.message).split('\n')[0]),
      new Promise((k) => { timer = setTimeout(() => k('hung'), 3000); })]).finally(() => clearTimeout(timer));
    closing = null;
    return { code, lines, ran, stops: stops.n };
  };
  const ARMS = [{ name: 'a rule catches it', run: red('B-5') }, { name: 'its click hangs', run: clickHang }, { name: 'its page never settles', run: never },
    { name: 'it ignores the close', run: deaf }, { name: 'the arm after them', run: red('B-9') }];
  const cases = [
    ['a hung click and a page that never settles, among mutants', () => runSweep(ok, ARMS), (r) => r.code === 2 && r.ran.length === 5 && r.stops === 2
      && r.lines.some((l) => l.endsWith('its click hangs — HARNESS, not a catch: HARNESS the run threw: page.click: Timeout 30000ms exceeded. (at tests/client-boot.mjs:533 < 1630)'))
      && r.lines.some((l) => /its page never settles — HARNESS, not a catch: .*still running after 0 s \(its pages were closed; it was on: page\.evaluate: Target page.*\(at tests\/client-boot\.mjs:887 < 1700\)$/.test(l))
      && r.lines.some((l) => /it ignores the close — HARNESS, not a catch: .*still running after 0 s \(its pages were closed\)$/.test(l))
      && r.lines.some((l) => /the arm after them — caught \(B-9\)/.test(l)) && r.lines.some((l) => l === 'client-boot --mutate: 0 escaped, 3 HARNESS (not a catch), 2 caught')],
    ['an escape beside them still exits 1', () => runSweep(ok, [...ARMS, { name: 'nothing red', run: ok }]), (r) => r.code === 1 && r.lines.some((l) => /nothing red — NOT caught/.test(l))],
    ['a missing anchor is an escape', () => runSweep(ok, [{ name: 'gone', missing: 'src/x.js' }]), (r) => r.code === 1 && r.lines.some((l) => /gone — anchor not found in src\/x\.js/.test(l))],
    ['every arm caught exits 0', () => runSweep(ok, [ARMS[0], ARMS[4]]), (r) => r.code === 0 && r.lines.some((l) => /2\/2 mutants caught/.test(l))],
    ['a clean control whose click hangs is HARNESS, no mutant judged', () => runSweep(clickHang, ARMS), (r) => r.code === 2 && !r.ran.length && /clean control HARNESS: .*page\.click: Timeout 30000ms.* — no mutant is judged/.test(r.lines[0] || '')],
    ['a clean control that never settles is HARNESS', () => runSweep(never, ARMS), (r) => r.code === 2 && !r.ran.length && r.stops === 1 && /clean control HARNESS: .*still running after/.test(r.lines[0] || '')],
    ['a clean control with a red rule is RED', () => runSweep(red('B-1'), ARMS), (r) => r.code === 1 && !r.ran.length && /clean control RED: B-1 /.test(r.lines[0] || '')],
    ['a clean control with a HARNESS line is HARNESS', () => runSweep(() => Promise.resolve(['HARNESS B-5: planted']), ARMS), (r) => r.code === 2 && /clean control HARNESS: HARNESS B-5/.test(r.lines[0] || '')],
  ];
  const fails = [];
  for (const [label, go, holds] of cases) { const r = await go(); if (!holds(r)) fails.push(label + ': ' + JSON.stringify({ code: r.code, ran: r.ran, stops: r.stops, lines: r.lines }).slice(0, 600)); }
  /* THE PROOF BITES: the same first case with the arm guard planted away (the old main: await checks(), any throw ends the process) */
  const bare = await runSweep(ok, ARMS, () => async (run) => verdict(await run()));
  const unbounded = await runSweep(ok, ARMS, () => (run) => judge(run));
  const planted = [['no per-arm judge (a throw ends the sweep)', bare], ['no deadline (a page that never settles holds the sweep)', unbounded]];
  for (const [label, r] of planted) {
    const bit = !cases[0][2](r);
    console.log((bit ? '  caught  ' : '  MISSED  ') + 'planted: ' + label + ' — ' + (typeof r.code === 'string' ? r.code : 'exit ' + r.code));
    if (!bit) fails.push('the planted "' + label + '" passed the first case');
  }
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'client-boot --selftest: ' + fails.length + ' FAILED' : 'client-boot --selftest: ' + cases.length + '/' + cases.length + ' cases hold and both planted sweeps are caught: a hung or thrown arm is HARNESS, the sweep reaches the next arm, a clean control that hangs ends it with 2');
  return fails.length ? 1 : 0;
}

async function main() {
  if (process.argv.includes('--selftest')) process.exit(await selftest());
  if (!process.argv.includes('--mutate')) {
    let fails;
    try { fails = await bounded(() => checks(null)); } catch (e) { console.log('  ✗ ' + harnessFail('the run', e)); console.log('client-boot: HARNESS, the run did not finish'); process.exit(2); }
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'client-boot: ' + fails.length + ' check(s) RED' : 'client-boot: both pages boot; sign-in, play (the Common sheets only), a scene switched whole, a late sheet on a closed pane, two characters, one hero + a named, coloured hero created in the second slot, the open heroes back after a reload, sign-out, a dead session, reset and closed all hold');
    process.exit(fails.length ? 1 : 0);
  }
  /* A gated push proves only the mutants its diff touches (tools/lib/mutant-scope.mjs); the nightly proves them all. */
  const MINE = scopedMutants('tests/client-boot.mjs', MUTANTS);
  if (!MINE.length) process.exit(0);
  const onlyAt = process.argv.indexOf('--only');   // a name fragment: prove just those mutants (a local re-check)
  const picked = MINE.filter((m) => onlyAt < 0 || m[0].includes(process.argv[onlyAt + 1]));
  const chosen = SHARD ? picked.filter((_, i) => i % SHARD.n === SHARD.k - 1) : picked;
  if (SHARD) console.log('  shard ' + SHARD.k + '/' + SHARD.n + ': ' + chosen.length + ' of ' + picked.length + ' mutants');
  if (!chosen.length) { console.log('client-boot --mutate: no mutant chosen' + (SHARD ? ' in this shard' : '')); process.exit(0); }
  const arms = [];
  for (const [name, file, from, to] of chosen) {
    let text = await readFile(join(ROOT, file), 'utf8');
    const pairs = Array.isArray(from) ? from : [[from, to]];
    if (pairs.find(([a]) => !text.includes(a))) { arms.push({ name, missing: file }); continue; }
    for (const [a, b] of pairs) text = text.replace(a, b);
    arms.push({ name, run: () => checks({ [file]: text }, /\(B-1[78]\)/.test(name), /\(B-7\)/.test(name), /\(B-19\)|cannot load/.test(name), { stopAtFirst: true }) });
  }
  process.exit(await sweep(() => checks(null), arms));
}
main();
