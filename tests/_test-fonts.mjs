// tests/_test-fonts.mjs — THE PAGE GUARDS DRAW ONE FONT ON EVERY MACHINE.
//
// Every page guard stubbed Google's stylesheet with an empty body, so the page fell back to the machine's own fonts: Segoe UI
// and Georgia on Windows, DejaVu Sans and Liberation Serif on GitHub. A lane's green on Windows said nothing of GitHub's,
// and 7 of the last 30 red release runs held a rule or a mutant that differed only there (AW-17, AW-62, PH-5, PH-7, PH-8,
// PH-11, PH-17, PH-22, PH-26, PH-27, PH-28, TW-11; tests/test-fonts.mjs names the runs). So the web font's names now
// resolve, on every machine, to GitHub's own fallback faces, carried in tests/fixtures/fonts: GitHub draws what it always
// drew and Windows draws what GitHub draws. They are wide faces on purpose: the rules keep judging a player whose web font
// never came, and --f-ui-aspect (font-size-adjust) still brings a label with no room to spare down to Alegreya's width.
//
// text-rendering: geometricPrecision is what makes the widths the SAME, not near. Linux hints a web font's advances (a 14 px line
// measured 473 px against DejaVu's own 469.5, rehearsal 41801603806, and AW-17 and AW-62 went red on it); this rule draws
// them unhinted, as Windows and every phone do: 469.5, 526.8, 378 and 394.7 px on both machines, GitHub's old fallback to the tenth.
// On every element, not on :root: the browser's own sheet sets text-rendering: auto on button, input, select and textarea, so a rule on
// :root stopped at each button and the analyzer's tabs stayed hinted: AW-62 red on v0.2.89 (41922216241), Dealt 2.5 px past its panel.
//
// WHERE THE PIN STANDS (2026-11-19, the fonts self-hosted: architecture audit item 4). The faces are no longer Google's sheet but
// the WEB FONTS block at the foot of src/styles/tokens.css, so the pin swaps that block, in the tokens.css the page is served
// (a planted stylesheet still reaches the page), for FONT_CSS: the same faces, weights and rule the Google stub served. Its
// files come from the page's own origin (/__hr-test-fonts/), because the page's CSP now names no font host (font-src 'self').
// A tokens.css with no such block is served with the pin appended, and tests/test-fonts.mjs TF-5 is red on it.
//
// A --shots run that wants the real faces does not call this, and draws the self-hosted faces from assets/fonts.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'fonts');
export const FONT_PATH = '/__hr-test-fonts/';

/** [the name the game's tokens ask for, weight, the file that draws it]. Weights between resolve as CSS says: 500 to 400, 600 to 700. */
export const FACES = [
  ['Alegreya Sans', 400, 'dejavu-sans-400'], ['Alegreya Sans', 700, 'dejavu-sans-700'],
  ['Alegreya Sans SC', 400, 'dejavu-sans-400'], ['Alegreya Sans SC', 700, 'dejavu-sans-700'],
  ['Cinzel', 400, 'liberation-serif-400'], ['Cinzel', 700, 'liberation-serif-700'],
];

/** The stylesheet that stands where the game's own faces do. */
export const FONT_CSS = `*,*::before,*::after{text-rendering:geometricPrecision}${FACES.map(([family, weight, file]) => `@font-face{font-family:'${family}';font-weight:${weight};font-display:block;src:url(${FONT_PATH}${file}.ttf) format('truetype')}`).join('')}`;

/** tokens.css's self-hosted faces, opening comment to closing comment. */
export const WEB_FONTS = /\/\* WEB FONTS \([\s\S]*?\/\* \/WEB FONTS \*\//;

/** tokens.css as a guard is served it: `pin` in place of its WEB FONTS block, or after it all when the sheet came without comments (a test's server hands it
    out as the site build writes it, css-narrow.mjs). None of the sheet's own faces stay: a 500 face left beside the pin's 400 and 700 drew the narrow
    real font in half of every page (2027-01-01, test-fonts TF-7). */
const OWN_FACE = /@font-face\s*\{[^}]*\}/g;
export const pinSheet = (css, pin = FONT_CSS) => (WEB_FONTS.test(css) ? css.replace(WEB_FONTS, () => pin) : css.replace(OWN_FACE, '') + '\n' + pin);

const bytes = new Map();
function fileOf(name) {
  if (!bytes.has(name)) bytes.set(name, readFileSync(join(DIR, name)));
  return bytes.get(name);
}

/** The tokens.css route: the served sheet with its faces pinned. A fetch that fails (a kept-alive socket the guard's server
    just shut: route.fetch ECONNRESET, or a page torn down mid-load) is tried once more, then the sheet fails as a network
    error would. It never rejects: a route handler's rejection is unhandled and ended the whole run, every mutant after it
    unjudged (services-window and chat-social --mutate on release/v0.2.143, run 44811275378). test-fonts TF-6 holds it. */
export async function pinnedTokens(r, pin = FONT_CSS) {
  for (let tries = 0; tries < 2; tries++) {
    let res, body;
    try { res = await r.fetch(); body = pinSheet(await res.text(), pin); }
    catch { continue; }
    return r.fulfill({ response: res, contentType: 'text/css', body }).catch(() => undefined);   // a page gone has nothing left to answer
  }
  return r.abort('failed').catch(() => undefined);
}

/** On a page or a context: the web font's names draw the test faces, offline and identically everywhere. */
/** OB-13: pin THIS tree's tokens.css (fetched from `base`, never the production origin the page asked for) with the pinned faces. Registered after
    pinFonts, so it wins. The one place a page guard routes tokens.css besides pinFonts (TF-1). */
export async function pinTreeTokens(page, base, pin = FONT_CSS) {
  await page.route('**/src/styles/tokens.css*', (r) => pinnedTokens({ fetch: () => r.fetch({ url: base + new URL(r.request().url()).pathname }),
    fulfill: (o) => r.fulfill(o), abort: (e) => r.abort(e) }, pin));
}

export async function pinFonts(target, pin = FONT_CSS) {
  await target.route('**/src/styles/tokens.css*', (r) => pinnedTokens(r, pin));
  await target.route('**' + FONT_PATH + '**', (r) => {
    const name = new URL(r.request().url()).pathname.slice(FONT_PATH.length);
    return r.fulfill({ contentType: 'font/ttf', body: fileOf(name) }).catch(() => undefined);
  });
}
