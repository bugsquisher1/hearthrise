// desktop/main.cjs — THE DESKTOP SHELL: Hearthrise on Steam (and any desktop), one window, the same web game.
//
//   npm start          build the site (../tools/build-site.mjs → ../_site) and open it in the shell
//   npm run smoke      the same build, the shell under xvfb with --smoke: loads play.html offline, exits 0 or 1
//   npm run pack       the Windows folder a Steam depot uploads, with the site inside it (pack-win.mjs)
//   npm run pack:demo  the same for the free Steam demo
//
// DESIGN NOTES (lane/steam-shell, 2026-12-11)
//
// 1. THE GAME IS UNCHANGED. The shell runs the exact site Pages publishes (tools/build-site.mjs output, stamped and
//    bundled), packaged as plain files under resources/site. The client stays online-only and server-authoritative
//    (CLAUDE.md §1): the shell authors nothing, it is a window, a Steam handle and one bridge.
//
// 2. THE ORIGIN IS https://hearthrise.net. The window loads https://hearthrise.net/play.html, and a protocol handler
//    answers every request for that host from the packaged files (a file the site does not hold is a 404, never a fetch
//    from the live site: one build, one version). Every other https request passes through to the network untouched.
//    Why not file:// or a custom app:// scheme: ES modules do not load from file://, and the hr-accrue Edge Function's
//    CORS allowlist (supabase/functions/hr-accrue/cors.js) admits the game's real origins only, so a new scheme would
//    be a server change and an edge deploy. On the real origin the page is a secure context, its storage keys,
//    service worker, CSP 'self' and https-upgrade all behave as on the web, and no server list moves.
//    The storage is the shell's own profile, so signing in here does not sign in the browser.
//
// 3. LOCKED DOWN. contextIsolation on, nodeIntegration off, sandbox on, webSecurity on. The preload (preload.cjs) is
//    the only bridge and exposes window.hrSteam alone. Navigation off the game origin is refused, and an http(s) link
//    (a new window or a navigation) opens in the player's browser instead. Every permission request is refused except
//    clipboard writes (the copy buttons) and fullscreen. No application menu; DevTools only in an unpackaged run (F12).
//
// 4. STEAM IS OPTIONAL (steam.cjs). Started before 'ready' so the overlay's Chromium switches land; when Steam is
//    absent the bridge says available:false and sign-in is the browser form. The ticket request is answered only for a
//    frame on the game origin. Signing in with it is the server's (supabase/functions/steam-sign-in) and is switched off
//    there until Security has read it; the card's half is src/app/steam-door.js.
//
// 5. THE FREE DEMO is this same app and site with one word of difference: `hrDemo` in the packaged package.json (pack-win.mjs --demo; HR_DEMO=1 in a
//    dev run). It starts Steam under the demo's own App ID and tells the page `demo: true`. It limits nothing: where the demo ends is the
//    server's, by account (supabase/migrations/2521-steam-demo.sql).
//
// 6. --smoke (CI, this lane's proof): the same window, with the network outside the game origin refused (no telemetry,
//    no Supabase call from a test run). Red on: a load failure, a game file the package lacks, a preload error, a
//    renderer crash, a console error from the shell's own files, play.html not reaching its sign-in markup or the
//    bridge not matching its contract. Exit 0 green, 1 red.
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, Menu, protocol, net, session, shell, ipcMain } = require('electron');
const { startSteam } = require('./steam.cjs');

const GAME_ORIGIN = 'https://hearthrise.net';   // = preload.cjs GAME_ORIGIN; an origin in hr-accrue's CORS allowlist
const GAME_HOST = new URL(GAME_ORIGIN).host;
const START_URL = GAME_ORIGIN + '/play.html';
const MIN_SIZE = { width: 1024, height: 600 };
const START_SIZE = { width: 1440, height: 900 };
const BACKGROUND = '#0a0b0e';                    // = --bg-0 in src/styles/tokens.css: the first frame is not a white flash
const SMOKE = process.argv.includes('--smoke');
app.commandLine.appendSwitch('disable-component-update');   // the game needs no Widevine or other Chromium download
const SMOKE_TIMEOUT_MS = 45000;

const SITE_DIR = process.env.HR_SITE_DIR
  ? path.resolve(process.env.HR_SITE_DIR)
  : app.isPackaged ? path.join(process.resourcesPath, 'site') : path.resolve(__dirname, '..', '_site');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

const shellErrors = [];   // what --smoke turns red on
const note = (msg) => { shellErrors.push(msg); console.error('[shell] ' + msg); };

const DEMO = app.isPackaged ? require('./package.json').hrDemo === true : process.env.HR_DEMO === '1';
const steam = startSteam({ isPackaged: app.isPackaged, demo: DEMO });
console.log('[shell] steam: ' + (steam.available ? 'available (app ' + steam.appId + ')' : 'absent (' + steam.reason + ')'));

/** The packaged file a game-host URL names, or null when it names nothing inside SITE_DIR. */
function siteFile(url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { return null; }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(SITE_DIR, '.' + rel);
  if (file !== SITE_DIR && !file.startsWith(SITE_DIR + path.sep)) return null;   // no way out of the site
  return file;
}

async function answerGame(url) {
  const file = siteFile(url);
  if (file) {
    try {
      const body = await fs.promises.readFile(file);
      return new Response(body, { status: 200, headers: {
        'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-cache',
      } });
    } catch (e) { /* a 404 below */ }
  }
  note('not in the package: ' + url.pathname);
  return new Response('Not in this build', { status: 404, headers: { 'content-type': 'text/plain' } });
}

function routeHttps() {
  protocol.handle('https', (request) => {
    const url = new URL(request.url);
    if (url.host === GAME_HOST) return answerGame(url);
    if (SMOKE) return new Response('', { status: 503 });   // a test run reaches nothing outside the package
    return net.fetch(request, { bypassCustomProtocolHandlers: true });
  });
}

function isGameUrl(u) {
  try { return new URL(u).origin === GAME_ORIGIN; } catch (e) { return false; }
}

function openOutside(u) {
  let url;
  try { url = new URL(u); } catch (e) { return; }
  /* a store page opens in Steam itself, where the player is signed in and can buy or wishlist */
  const page = url.origin === 'https://store.steampowered.com' && /^\/app\/(\d+)\//.exec(url.pathname);
  if (page && steam.available && !SMOKE) { shell.openExternal('steam://store/' + page[1]); return; }
  if ((url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:') && !SMOKE) shell.openExternal(url.href);
}

function lockSession(ses) {
  const ALLOWED = new Set(['clipboard-sanitized-write', 'fullscreen']);
  ses.setPermissionRequestHandler((wc, permission, done) => done(ALLOWED.has(permission) && isGameUrl(wc.getURL())));
  ses.setPermissionCheckHandler((wc, permission, origin) => ALLOWED.has(permission) && origin === GAME_ORIGIN);
}

function createWindow() {
  const win = new BrowserWindow({
    ...START_SIZE,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    title: DEMO ? 'Hearthrise Demo' : 'Hearthrise',
    backgroundColor: BACKGROUND,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      additionalArguments: ['--hr-steam=' + encodeURIComponent(JSON.stringify({
        available: steam.available, demo: DEMO, personaName: steam.personaName,
      }))],
    },
  });
  const wc = win.webContents;
  win.once('ready-to-show', () => { if (!SMOKE) win.show(); });
  wc.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  wc.on('will-navigate', (ev, url) => { if (!isGameUrl(url)) { ev.preventDefault(); openOutside(url); } });
  wc.on('will-redirect', (ev, url) => { if (!isGameUrl(url)) { ev.preventDefault(); openOutside(url); } });
  wc.on('will-attach-webview', (ev) => ev.preventDefault());
  wc.on('preload-error', (_ev, file, err) => note('preload ' + path.basename(file) + ': ' + (err && err.message)));
  wc.on('render-process-gone', (_ev, d) => note('renderer gone: ' + d.reason));
  wc.on('did-fail-load', (_ev, code, desc, url, isMain) => { if (isMain) note('load failed ' + code + ' ' + desc + ' ' + url); });
  wc.on('console-message', (ev) => {
    const { level, message, sourceId } = ev;
    if (SMOKE) console.log('[page ' + level + '] ' + message + (sourceId ? '  (' + sourceId + ')' : ''));
    if (level === 'error' && /preload\.cjs|hrSteam/.test(String(sourceId) + ' ' + message)) note('console: ' + message);
  });
  if (!app.isPackaged) {
    wc.on('before-input-event', (_ev, input) => { if (input.type === 'keyDown' && input.key === 'F12') wc.toggleDevTools(); });
  }
  win.loadURL(START_URL).catch((e) => note('loadURL: ' + e.message));
  return win;
}

/** The ticket, for a frame on the game origin only. */
ipcMain.handle('hr-steam:ticket', async (ev) => {
  const frame = ev.senderFrame;
  if (!frame || !isGameUrl(frame.url)) return { ok: false, error: 'not-the-game' };
  try { return { ok: true, hex: await steam.getAuthTicket() }; } catch (e) { return { ok: false, error: String(e && e.message) }; }
});

/** --smoke: did play.html reach its sign-in screen in the shell, with the bridge as promised? */
async function smokeCheck(win) {
  const wc = win.webContents;
  const probe = `(async () => {
    const until = Date.now() + 30000;
    while (Date.now() < until) {
      if (document.querySelector('#app input[name="email"]')) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const s = window.hrSteam;
    return {
      url: location.href, title: document.title,
      signIn: !!document.querySelector('#app input[name="email"]'),
      bridge: s ? { keys: Object.keys(s).sort().join(','), frozen: Object.isFrozen(s), available: s.available, demo: s.demo,
        name: typeof s.personaName, ticket: typeof s.getAuthTicket } : null,
      node: typeof require !== 'undefined' || typeof process !== 'undefined',
    };
  })()`;
  const r = await wc.executeJavaScript(probe, true);
  console.log('[smoke] ' + JSON.stringify(r));
  if (!r.url.startsWith(START_URL)) note('ended on ' + r.url);
  if (!r.signIn) note('the sign-in form never drew');
  if (r.node) note('Node is reachable from the page');
  if (!r.bridge) note('window.hrSteam missing');
  else {
    if (r.bridge.keys !== 'available,demo,getAuthTicket,personaName') note('bridge keys: ' + r.bridge.keys);
    if (!r.bridge.frozen) note('bridge not frozen');
    if (r.bridge.available !== steam.available) note('bridge says available=' + r.bridge.available);
    if (r.bridge.demo !== DEMO) note('bridge says demo=' + r.bridge.demo);
    if (r.bridge.name !== 'string' || r.bridge.ticket !== 'function') note('bridge shape');
  }
  /* the ticket refuses cleanly without Steam (and is answered with Steam): either way it settles */
  const t = await wc.executeJavaScript('window.hrSteam.getAuthTicket().then((h) => "ok:" + /^[0-9a-f]+$/.test(h), (e) => "refused")', true);
  console.log('[smoke] ticket: ' + t);
  if (steam.available ? t !== 'ok:true' : t !== 'refused') note('ticket answered ' + t);
}

app.on('web-contents-created', (_ev, contents) => {
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  lockSession(session.defaultSession);
  routeHttps();
  const win = createWindow();
  if (!SMOKE) return;
  const timer = setTimeout(() => { note('timed out'); app.exit(1); }, SMOKE_TIMEOUT_MS);
  try {
    await new Promise((res) => win.webContents.once('did-finish-load', res));
    await smokeCheck(win);
  } catch (e) { note('smoke: ' + (e && e.message)); }
  clearTimeout(timer);
  console.log(shellErrors.length ? '[smoke] RED, ' + shellErrors.length + ' shell error(s)' : '[smoke] GREEN');
  app.exit(shellErrors.length ? 1 : 0);
});

app.on('window-all-closed', () => app.quit());
