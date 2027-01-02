#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/token-single-source.mjs — ONE PLACE WHERE A TOKEN IS BORN (slice 5)
//
//   node tests/token-single-source.mjs             gate
//   node tests/token-single-source.mjs --report    gate + the full tables
//   node tests/token-single-source.mjs --write     re-record the undefined-token ratchet
//   node tests/token-single-source.mjs --selftest  mutation proof
//
// ── WHY ─────────────────────────────────────────────────────────────────────
// Until cleanup slice 5 the design tokens were declared in FOUR stylesheets at
// four different points in the load order: legacy.css opened with a :root
// ladder, theme-cozy.css re-declared most of it twice (once for the retired
// cream theme, once for Hearthlight), art-direction.css re-declared the surface
// and type scale over the top, and board-and-shop.css added a scene palette on
// the same root selector. 367 declarations, of which 41 were dead on arrival —
// same property, same selector, redefined later with a DIFFERENT value. Nobody
// could answer "what is --ink?" without replaying nine <link> tags by hand, and
// "I changed the token and nothing moved" was a normal afternoon.
//
// src/styles/tokens.css is now the single source. This guard is what keeps it
// single: the next person who adds `:root{--new-thing:…}` to the bottom of
// legacy.css because that is where they were working gets a red build with the
// file and line, not a silent fifth ladder.
//
// ── WHAT IT ASSERTS ─────────────────────────────────────────────────────────
//  A · SINGLE SOURCE. No custom property is declared on a root-ish selector
//      (:root, html[…], body[…]) anywhere in src/styles/*.css except tokens.css.
//      A theme is a block in tokens.css, not a sheet of its own.
//
//  B · COMPONENT SCOPE IS AN ALLOWLIST. A custom property declared on an
//      ordinary selector is a genuinely local variable — `.td-doll{--td-cell}`
//      sizes one grid, `.fs-scrim{--tier-tint}` tints one overlay by foe tier.
//      Those are correct and they must NOT move to tokens.css: they vary per
//      element, which is the one thing the ladder cannot express. The list is
//      short and it is written down here, so a fifth one is a decision somebody
//      makes on purpose rather than a habit.
//
//  C · NO TOKEN IS READ THAT NOTHING DEFINES. A BARE `var(--x)` — no fallback
//      after the comma — whose name is declared nowhere makes the whole
//      declaration invalid at computed-value time, so the property silently
//      reverts to its initial value: a card with no background, a border with
//      no colour. That is check C, and it is a ratchet
//      (tests/token-single-source.baseline.json): a NEW one is red, the list
//      may only shrink.
//
//      `var(--x, something)` is NOT a failure. A token with a fallback is an
//      optional hook — homestead-rooms.css reads `var(--surface-2, transparent)`
//      on purpose. Those are recorded in the baseline as `optional_hooks` for
//      visibility and never gate.
//
// Definitions come from three places, all of them counted:
//   · tokens.css and the component-scoped allowlist (CSS),
//   · element.style.setProperty('--x', …) from JS,
//   · custom properties written into JS-authored CSS text or inline style
//     attributes (`style="--gsz:18px"`, injected <style> strings). Those are
//     real declarations that simply do not live in a .css file.
// One more is a runtime dial on <html> — --vh — in RUNTIME_ROOT.
//
// Exit: 0 green (or green-with-notes) · 1 an assertion failed · 2 harness problem.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Presentation floor - one source for design tokens"):
//  slice 5 step 1 - src/styles/tokens.css is the single source of design
//  tokens. Before it, 367 token declarations lived in four sheets at four
//  points in the load order and 41 of them were shadowed later with a
//  DIFFERENT value. This guard keeps the source single, keeps the four
//  legitimate component-scoped variables on an allowlist with reasons, and
//  ratchets the bare var() reads that nothing declares.
// ════════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync, readdirSync, mkdtempSync, cpSync, rmSync, existsSync, statSync } from 'node:fs';
import { join, normalize, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const BASELINE = join(ROOT, 'tests', 'token-single-source.baseline.json');
const SOURCE_SHEET = 'tokens.css';

/* B — the whole allowlist. Each entry says WHY it is local; an entry without a
   reason is an entry nobody defended. */
const BIG_HUNTS = 'the Hunts window on a 2560 x 1440 screen takes the larger type scale (tokens.css --big-*); that window alone';
const TOWER_SHAFT = 'the Burning Tower\'s shaft: one picture zoomed as a whole to whole device px (--art-z); what stands on it is measured in the picture\'s own px, and its words are divided by that zoom so they keep the size of those beside it';
const COMPONENT_SCOPED = {
  '--ph-safe @ :root[data-phone] body': 'the phone look: the height of its fixed bottom and of its place line, on a page that has them; shorter on a short phone and sideways',
  '--ph-foot @ :root[data-phone] body': 'the phone look: the height of its fixed bottom and of its place line, on a page that has them; shorter on a short phone and sideways',
  '--ph-top @ :root[data-phone] body': 'the phone look: the height of its fixed bottom and of its place line, on a page that has them; shorter on a short phone and sideways',
  '--ph-side @ :root[data-phone] body': 'the phone look: the width of its column of heroes at the left, held sideways; none upright',
  '--ph-side @ :root[data-ph-page="chat"] body:has(.hc-field:focus)': 'the phone look: that column gives its room to Chat while the keyboard is up',
  '--ph-box @ :root[data-phone] body': 'the phone look: the width of the box at the right, held sideways',
  '--ph-box @ :root[data-phone][data-ph-hunt] body': 'the phone look: that box in a hunt, a column of figures and presses',
  '--m-ap @ :root[data-ph-page="character"] #app #panel-world .ic .ic-doll': 'the phone look, held sideways: the hero\'s equipment at the most whole device px that fits its column',
  '--hs-room @ :root[data-phone] #panel-world .is-analyzer > .ha-analyzer': 'the phone look: the Analyzer as a sheet, its room the page\'s and not the HUD\'s',
  '--hi-room @ :root[data-phone] #panel-world .hi-bar > .hi-supwin.is-open': 'the phone look: Supplies as tall as its sheet',
  '--icon-1 @ :root[data-phone] #panel-world .sp-its': 'the phone look: the Shop\'s row of upgrades, pieces side by side closer than the nearest whole scale',
  '--icon-1 @ :root[data-ph-page]:not([data-ph-page="other"]) #panel-world .iv :is(.iv-cells, .hw-ring)': 'the phone look: the bag\'s pictures at the whole scale nearest its larger sockets',
  '--m-ap @ :root[data-ph-page]:not([data-ph-page="other"]) #panel-world .iv :is(.iv-cells, .hw-ring)': 'the phone look: the bag\'s sockets at three px an art px, five across the page',
  '--icon-1 @ :root[data-ph-page]:not([data-ph-page="other"]) #panel-world .ic .ic-doll': 'the phone look: the worn set\'s pictures at the whole scale nearest its larger sockets',
  '--m-ap @ :root[data-ph-page]:not([data-ph-page="other"]) #panel-world .ic .ic-doll': 'the phone look: the hero\'s equipment at the most whole device px that fits the page\'s width',
  '--art-z @ :root[data-phone] #panel-world .bt .bt-shaft': 'the phone look: the Burning Tower\'s shaft drawn at five sixths, so the whole picture fits an upright page',
  /* 'name @ selector' lets that one rule set a design token again; anywhere else it is still red */
  ...Object.fromEntries(['micro', 'small', 'body', 'lead', 'h2', 'num'].map((k) => ['--t-' + k + ' @ :root[data-ui="iron"] .hw-hunts.is-iron', BIG_HUNTS])),
  '--t-micro @ :root[data-ui="iron"]:lang(en) .hs-win': 'the new UI\'s windows in English: small text one step larger (iron.css), where the HUD has no room for it',
  '--t-micro @ :root[data-ui="iron"]:lang(en) .hs-win :is(.hz-bars, .ld-ready, .ic-chest, .ic-faction)': 'back to the floor where the larger step has no room: a hero\'s bars, Party Readiness and the Hearth Chest (iron.css)',
  '--k-placeholder @ :root[data-ui="iron"]:not(:lang(en)) .ah-top:has(> .ah-msg:not(:empty)) > .ik-search': 'All Heroes: the search gives its room to an answer, and half a hint would be cut words, so it is not drawn then',
  '--menu-off': 'the Places menu: the height the page keeps from its rows (iron.css), larger where the dock is the slim one (iron-hud.css)',
  '--bt-micro @ :root[data-ui="iron"] .bt-in': TOWER_SHAFT,
  '--bt-small @ :root[data-ui="iron"] .bt-in': TOWER_SHAFT,
  ...Object.fromEntries(['--art-z', '--m-ap', '--t-micro', '--t-small'].map((k) => [k + ' @ :root[data-ui="iron"] .bt-in > *', TOWER_SHAFT])),
  '--m-ap @ :root[data-ui="iron"] .wk-conv:not(:has(.wk-in:nth-child(3)))': 'Work\'s picked job on a tall board: the workstation, what goes in and what comes out stand at three screen px an art px, a whole step, where three or fewer leave the room',
  '--gt-cols': 'the Game Master window\'s tables: the columns a table\'s head and rows share; local to .gi-table and .gr-table',
  '--itl-au': 'Talents: the gold of the frame round a weapon\'s big move, brighter once it is learned; mixed from two tokens, local to .itl-n.is-big',
  '--itl-ic': 'Talents: the side of one talent\'s picture, two whole scales by its socket\'s size; local to .itl-art',
  '--itl-in': 'Talents: where that picture starts in its socket, on a whole screen px, from the socket\'s own size; local to .itl-art and .itl-half',
  '--itl-stud': 'Talents: the picture of that frame\'s corner studs, drawn by its ::after; one token, local to .itl-n.is-big',
  '--z': 'the first screens (src/app/iron): how many CSS px one art px of the forged name takes, set by stage.js; local to .id-name',
  '--heat': 'the first screens: which of the forged name\'s three heats is up, set by the fire\'s own light; local to .id-name',
  '--lamp': 'the first screens: the little light beside the servers\' line and a hero\'s activity; local to .id-servers and .id-doing',
  '--ah-aside': 'All Heroes: the panel\'s width, by the World\'s own width; local to .ah',
  '--hmap-s': 'the Hunts parchment map: its zoom, a whole number, which every picture on it is drawn at; local to .hmap, written by hunt-map.js',
  '--hi-slot': 'the Hunting HUD\'s action bar: one slot\'s side, which its groups and second row are cut from; local to .hi-bar',
  '--hi-sup': 'the Hunting HUD\'s action bar: one supply socket\'s side; local to .hi-bar',
  '--hi-ico': 'the Hunting HUD\'s action bar: the side of a supply\'s picture, the most whole scales its own square holds, fewer under the Shop tag; local to .hi-sup-ico',
  '--hi-core': 'the Hunting HUD\'s action bar: the medallion\'s room between the groups; local to .hi-bar',
  '--hi-in': 'the Hunting HUD\'s action bar: the drawn frame\'s own edge, which the rows stand inside; local to .hi-bar',
  '--hi-up': 'the Hunting HUD\'s action bar: how far its content rises into the frame\'s top edge; local to .hi-bar',
  '--hi-name': 'the Ammo and gear lists over the action bar: a row\'s name while that row is pointed at, set by the row, read by .hi-r-name in it',
  '--fx-rim': 'the Hunting HUD\'s status effects: one cell\'s edge, gold at work, red for a bad effect, plain while it waits, side by side at once; local to .hi-fx-c',
  '--fx-bar': 'the Hunting HUD\'s status effects: one cell\'s draining bar and its flare, gold or red by that cell\'s effect; local to .hi-fx-c',
  '--rr-line': 'the Hunt Report: one line of a hero\'s name under the canvas; local to .rr-row, tighter on a short screen',
  '--rr-figs': 'the Hunt Report: how tall the heroes\' pictures stand in their row; local to .rr-row, taller for one hero alone',
  '--rr-floor': 'the Hunt Report: the room the facts under the heroes keep, so the window never grows for a name on two lines; local to .rr-row',
  '--ld-cell': 'Loadouts: one socket\'s side in the gear and Action Bar rows, smaller on a low screen ([data-low]); local to .ld',
  '--ld-rack': 'Loadouts: the height of the boards the loadouts stand on, lower on a low screen; local to .ld',
  '--ld-gap': 'Loadouts: the room between its rows, closed up on a low screen; local to .ld',
  '--dock-over': 'the Hunting HUD\'s dock: how far a socket\'s name reaches right to end at the dock\'s own corner; local to .hi-dock-c',
  '--dock-up': 'the Hunting HUD\'s dock: how far a lower socket\'s name rises to stand over the whole dock; local to .hi-dock-c',
  '--ht-glow': 'the hunt plate\'s Depth while it lights: gold for an advance, ember for a retreat, read by its one keyframe; local to .ht-fact.is-depth[data-glow]',
  '--hi-gap': 'the Hunting HUD\'s action bar: the gap between its sockets, narrower on a short screen; local to .hi-bar',
  '--td-cell': 'paper-doll cell size; .td-doll re-declares it per breakpoint',
  '--coach-foot': 'the phone coach card foot row (Got it and the tips switch): --tap on a card with a foot, 0px without; local to .hs-pointer',
  '--std-ink': 'the find alert: its piece\'s standing color (Rare, Very Rare, Signature), one value per [data-std]; local to .hw-alert',
  '--job-ico': 'the Work window\'s job card: its icon\'s width, which the lines under it start from; local to .hw-jobs-detail > .hw-work-row',
  '--cs-bleed': 'clan-seat scene bleed; local to .hr-cs',
  '--cs-inset': 'clan-seat scene inset; local to .hr-cs',
  '--tier-tint': 'combat scrim tint, one value per [data-foe-tier]; varies per element',
  '--hw-well': 'the recessed well shadow the alpha windows share (pockets, slots, choice strips); scoped to .hs-win',
  '--tr-col-x': 'the Burning Tower stage: where the chimney stands across it (tower.css; the phone moves it); local to .tt-stage',
  '--tr-mk': 'the Burning Tower stage: one hero marker leader colour (you, party, rival); varies per .tt-mk',
  '--tr-loop': 'the Burning Tower chest scene: one sprite loop, last frame offset, from its own frame count; varies per .tc-fire / .tc-chest',
  '--tr-row': 'the Burning Tower stage: one landing row in landings.png (the metal of its key), set per landing by src/shell/tower-stage.js',
  '--tip-gap': 'the space between an item tooltip\'s blocks: smaller on the short screen\'s wide tooltip, set on .hw-tip in windows.css',
  '--tr-colw': 'the Burning Tower stage: the chimney width, set from src/data/tower-art.js on .tt-stage and narrowed on the phone sheet (.tt-shaft)',
  '--tr-lw': 'the Burning Tower stage: a landing band width, set from src/data/tower-art.js on .tt-stage and narrowed on the phone sheet (.tt-shaft)',
  '--tr-hi': 'the Burning Tower stage: one marker head in heads.png (its outfit), set per marker by src/shell/tower-stage.js',
  '--hw-doll-well': 'the Inventory paper doll: one well size for its columns, rows and slots, from the screen width and the room its column has (--hw-doll-fit, written by inventory/doll.js fitDoll); local to .hw-doll',
  '--hp-groove': 'the new interface (?ui=iron): the groove under a Hunts/Prep/Party row; local to those three windows',
  '--iv-sock': 'the new interface (?ui=iron): the Inventory and Storage socket size; local to .hw-inv / .hw-store, re-declared per screen class',
  '--iv-gap': 'the new interface (?ui=iron): the Inventory and Storage socket gap; local to .hw-inv / .hw-store',
  '--si-hero': 'the new interface (?ui=iron): the scope tag\'s color for one hero\'s settings; local to .si (iron-settings.css)',
  '--si-all': 'the same, for every hero; local to .si',
  '--si-acct': 'the same, for the account; local to .si',
  '--si-dev': 'the same, for this device; local to .si',
  '--si-v': 'the new interface (?ui=iron): how far a settings slider stands, percent; set per slider by settings-iron/control.js',
  '--si-c': 'the new interface (?ui=iron): a scope tag\'s own color, one of the four above; varies per .si-scope',
  '--sp-cols': 'the new interface (?ui=iron): how many wares stand side by side on a Shop shelf; set per shelf by src/shell/windows/shop-iron/shelves.js',
  '--an-line': 'the new interface (?ui=iron): the see-through Hunt Analyzer\'s hairline; local to .hi-analyzer.ha-analyzer (iron-hud.css)',
  '--itl-size': 'the new interface (?ui=iron): one talent socket\'s side on the stone map; varies per kind of talent; local to .itl (iron-talents.css)',
  '--itl-k': 'the new interface (?ui=iron): the arm of the picked talent\'s corner bracket; local to .itl',
  '--bt-k': 'the new interface (?ui=iron): the color of one progress plate; varies per plate, local to .bt-pl (iron-tower.css)',
  '--fl': 'the new interface (?ui=iron): the flame color of a powder, its queue row and its card on the Great Hearth counter; set per row by data-flame, local to .ti-havora (iron-town.css)',
  '--dr-fire': 'the daily reward: the height of its fire, by the page\'s own height so the press never needs a scroll; local to .dr (daily.css)',
  '--at': 'the daily reward: how far along the wolf pup is, 0 to 100%, set on its bar by daily.js; local to .dr-pup (daily.css)',
  '--so-cloth': 'the new interface (?ui=iron): the color of the banner over a Party seat, one per player; set per seat by data-cloth, local to .so-seat (iron-social.css)',
  '--ic-step': 'the new interface (?ui=iron): one Character doll socket and its gap; local to .ic (iron-character.css)',
  '--ic-doll': 'the new interface (?ui=iron): the Character doll\'s width, its columns times --ic-step; local to .ic',
  '--ic-gap': 'the new interface (?ui=iron): the Character doll\'s socket gap; local to .ic',
  '--ic-c': 'the new interface (?ui=iron): a doll socket\'s column; varies per socket and per form',
  '--ic-r': 'the new interface (?ui=iron): a doll socket\'s row; varies per socket and per form',
  '--iv-tight': 'the new interface (?ui=iron): the Inventory\'s width while Item Details stands beside it in a hunt at 1366; set by src/shell/windows/inventory/item-place.js',
  '--it-rar': 'the new interface (?ui=iron): the rarity colour of the item Item Details is open on, a --rar-* token by its class; local to .it-head',
  '--iv-step': 'the new interface (?ui=iron): one Inventory socket and its gap, the grid unit of the bag and the worn set; local to .iv (iron-inventory.css)',
  '--iv-rows': 'the new interface (?ui=iron): the rows the Inventory shows, 6 or the short form\'s 4; local to .iv',
  '--mk-lw': 'the new interface (?ui=iron): the Weighhouse ledger\'s width; local to .hw-mk.is-iron, smaller on a short screen',
  '--mk-rh': 'the new interface (?ui=iron): one ledger row\'s height; local to .hw-mk.is-iron, taller where a row has two lines (data-leaf)',
  '--mk-ah': 'the new interface (?ui=iron): one row of the open listings beside the price chart; local to .hw-mk.is-iron',
  '--itl-art': 'the new interface (?ui=iron): the picture beside each of Auto-Assign\'s two choices, 64px or 32px by the screen\'s room; local to .itl-over-foot[data-pop="auto"]',
  '--itl-air': 'the new interface (?ui=iron): the space inside those two choices, by the same room; local to the same foot',
  '--itl-row': 'the new interface (?ui=iron): the space between their rows of numbers, by the same room; local to the same foot',
  '--yr-c': 'Your First Rare: the frame\'s color, one of the two rarity tokens; varies per piece shown ([data-rar]); local to .yr',
  '--iv-c': 'the new interface (?ui=iron): a worn slot\'s column on the doll; varies per .hw-slot and per form',
  '--iv-r': 'the new interface (?ui=iron): a worn slot\'s row on the doll; varies per .hw-slot and per form',
};

/* Root-level dials WRITTEN BY JS, never declared in CSS. */
const RUNTIME_ROOT = {
  /* EMPTY since the client reset (2026-10-17): src/mobile.js wrote --vh and is deleted. */
};

const stripComments = (s) => String(s).replace(/\/\*[\s\S]*?\*\//g, ' ');

/* A read is BARE when the closing paren follows the name directly: var(--x).
   var(--x, y) carries its own answer and can never make a declaration invalid. */
function scanUses(text, where, bare, hooks) {
  for (const m of text.matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) {
    const t = m[2] === ')' ? bare : hooks;
    if (!t.has(m[1])) t.set(m[1], new Set());
    t.get(m[1]).add(where);
  }
}
const ROOTISH = /^(?::root|html|body)(?:\s*\[[^\]]*\])*$/;
export const isRootish = (sel) => {
  const s = String(sel || '').trim();
  if (!s || s.startsWith('@')) return false;
  return s.split(',').every((p) => ROOTISH.test(p.trim()));
};

/* A hand walker, not a CSS library: a dependency inside a build gate is a
   liability, and the shape here is only "selector { declarations }". Returns
   every declaration with its selector and 1-based line. */
export function declarations(text) {
  const out = [];
  const src = text;
  const stack = [];
  let i = 0, chunk = 0;
  const lineAt = (p) => src.slice(0, p).split('\n').length;
  const flush = (from, to, sel) => {
    for (const part of stripComments(src.slice(from, to)).split(';')) {
      const at = part.indexOf(':');
      if (at < 0) continue;
      const prop = part.slice(0, at).trim();
      if (!/^(--[\w-]+|[-\w]+)$/.test(prop)) continue;
      out.push({ prop, value: part.slice(at + 1).trim(), sel, line: lineAt(from) });
    }
  };
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === '"' || c === "'") { const q = c; i++; while (i < src.length) { if (src[i] === '\\') { i += 2; continue; } if (src[i] === q) { i++; break; } i++; } continue; }
    if (c === '{') { stack.push({ sel: stripComments(src.slice(chunk, i)).replace(/\s+/g, ' ').trim(), start: i + 1 }); i++; chunk = i; continue; }
    if (c === '}') {
      const b = stack.pop();
      if (b) flush(chunk, i, b.sel);
      i++; chunk = i;
      if (stack.length) stack[stack.length - 1].start = i;
      continue;
    }
    i++;
  }
  return out;
}

const sheets = (root) => {
  const dir = join(root, 'src', 'styles');
  return existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.css')).sort() : [];
};
const walkJs = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walkJs(p, out); else if (p.endsWith('.js')) out.push(p);
  }
  return out;
};

export function measure(root) {
  const rootishOutside = [];      // A
  const badComponent = [];        // B
  const defined = new Set(Object.keys(RUNTIME_ROOT));
  const uses = new Map();         // BARE var(--x) -> Set(where)
  const hooks = new Map();        // var(--x, fallback) -> Set(where)
  const componentUses = [];

  for (const f of sheets(root)) {
    const text = readFileSync(join(root, 'src', 'styles', f), 'utf8');
    for (const d of declarations(text)) {
      if (!d.prop.startsWith('--')) continue;
      const rootish = isRootish(d.sel);
      if (rootish) {
        if (f !== SOURCE_SHEET) rootishOutside.push(`${f}:${d.line}  ${d.sel} { ${d.prop} }`);
        defined.add(d.prop);
      } else {
        componentUses.push({ file: f, line: d.line, sel: d.sel, prop: d.prop });
        if (!COMPONENT_SCOPED[d.prop] && !COMPONENT_SCOPED[d.prop + ' @ ' + d.sel]) badComponent.push(`${f}:${d.line}  ${d.sel} { ${d.prop} } — not in the component-scoped allowlist`);
        else defined.add(d.prop);
      }
    }
    scanUses(stripComments(text), f, uses, hooks);
  }

  // JS: var() reads and setProperty writes both count.
  for (const p of walkJs(join(root, 'src'))) {
    const rel = 'src/' + relative(join(root, 'src'), p).split(sep).join('/');
    const text = readFileSync(p, 'utf8');
    for (const m of text.matchAll(/setProperty\(\s*['"`](--[\w-]+)/g)) defined.add(m[1]);
    // `style="--gsz:18px"` and injected stylesheet text are declarations too.
    for (const m of text.matchAll(/(--[\w-]+)\s*:\s*[^;'"`)\s]/g)) defined.add(m[1]);
    scanUses(text, rel, uses, hooks);
  }

  const undefinedUses = [...uses.keys()].filter((t) => !defined.has(t)).sort()
    .map((t) => ({ token: t, used_by: [...uses.get(t)].sort() }));
  const optionalHooks = [...hooks.keys()].filter((t) => !defined.has(t) && !uses.has(t)).sort()
    .map((t) => ({ token: t, used_by: [...hooks.get(t)].sort() }));
  return { rootishOutside, badComponent, defined: [...defined].sort(), uses, hooks, undefinedUses, optionalHooks, componentUses };
}

const NOTE = 'BARE var(--x) reads — no fallback — whose token is declared nowhere in CSS, in JS '
  + 'setProperty, or in JS-authored style text. Each one makes its whole declaration invalid at '
  + 'computed-value time, so the property silently reverts to its initial value. This is a ratchet: '
  + 'the list may only shrink. A new one is red; fixing one prints a note and is re-recorded with '
  + '--write. These are real bugs, not exemptions.';

export function run(argv = [], root = ROOT) {
  const m = measure(root);

  if (argv.includes('--write')) {
    writeFileSync(BASELINE, JSON.stringify({
      note: NOTE,
      measured: new Date().toISOString().slice(0, 10),
      single_source: 'src/styles/' + SOURCE_SHEET,
      component_scoped_allowlist: COMPONENT_SCOPED,
      runtime_root: RUNTIME_ROOT,
      known_undefined: m.undefinedUses,
      optional_hooks_note: 'var(--x, fallback) reads whose token is declared nowhere. Deliberate '
        + 'hooks, not failures; recorded only so the list cannot grow unnoticed.',
      optional_hooks: m.optionalHooks,
    }, null, 2) + '\n');
    console.log(`✓ ratchet written → tests/token-single-source.baseline.json (${m.undefinedUses.length} undefined tokens recorded)`);
    return 0;
  }
  if (!existsSync(BASELINE)) { console.error('TOKENS: no baseline. Run --write once.'); return 2; }
  const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const known = new Set((base.known_undefined || []).map((r) => r.token));

  const fails = [];
  const notes = [];
  for (const r of m.rootishOutside) fails.push('A · token declared on a root selector outside tokens.css: ' + r);
  for (const r of m.badComponent) fails.push('B · ' + r);
  for (const u of m.undefinedUses) {
    if (!known.has(u.token)) fails.push(`C · bare var(${u.token}) but nothing declares it — the whole declaration goes invalid: ${u.used_by.join(', ')}`);
  }
  const nowUndef = new Set(m.undefinedUses.map((u) => u.token));
  for (const t of known) if (!nowUndef.has(t)) notes.push(`${t} is now defined — run --write to tighten the ratchet`);

  if (argv.includes('--report')) {
    console.log(`  single source: src/styles/${SOURCE_SHEET}`);
    console.log(`  tokens declared: ${m.defined.length} · var() reads: ${m.uses.size} · component-scoped declarations: ${m.componentUses.length}`);
    for (const c of m.componentUses) console.log(`    ${c.file}:${c.line}  ${c.sel} { ${c.prop} }`);
    console.log(`  BARE var() with no declaration: ${m.undefinedUses.length} (ratchet ceiling ${known.size})`);
    for (const u of m.undefinedUses) console.log(`    ${u.token.padEnd(16)} ${u.used_by.join(', ')}`);
    console.log(`  optional hooks — var(--x, fallback), declared nowhere: ${m.optionalHooks.length}`);
    for (const u of m.optionalHooks) console.log(`    ${u.token.padEnd(16)} ${u.used_by.join(', ')}`);
  }

  if (fails.length) {
    console.error(`  ✗ token single source: ${fails.length} failure(s)`);
    for (const f of fails) console.error('      ' + f);
    console.error('\n  Design tokens live in src/styles/tokens.css and nowhere else. If the value');
    console.error('  varies per ELEMENT it is a component-scoped variable — add it to');
    console.error('  COMPONENT_SCOPED in this file with the reason. If it varies per THEME it is');
    console.error('  a token: declare it in the right block of tokens.css.');
    return 1;
  }
  console.log(`✓ token single source: ${m.defined.length} tokens, all declared in ${SOURCE_SHEET} `
    + `(+${Object.keys(COMPONENT_SCOPED).length} component-scoped, +${Object.keys(RUNTIME_ROOT).length} runtime); `
    + `${m.undefinedUses.length} bare undefined read(s), none new; ${m.optionalHooks.length} optional hooks`);
  if (notes.length) { console.log('  ratchet notes:'); for (const n of notes) console.log('      ' + n); }
  return 0;
}

/* ── MUTATION PROOF ──────────────────────────────────────────────────────
   Every assertion is planted in a scratch copy of the tree and must be caught.
   A guard that has never been red is not a guard (CLAUDE.md §4). */
function selftest() {
  const fails = [];
  const tmp = mkdtempSync(join(tmpdir(), 'hr-tok-'));
  try {
    // the WHOLE of src/: check C counts declarations made from JS, so a copy
    // with only the stylesheets would report every JS-declared token as missing
    // and the proof would be measuring the harness instead of the guard.
    cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
    const victim = join(tmp, 'src', 'styles', 'world.css');
    const orig = readFileSync(victim, 'utf8');
    const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
    const known = new Set((base.known_undefined || []).map((r) => r.token));
    const probe = () => {
      const m = measure(tmp);
      return {
        A: m.rootishOutside.length,
        B: m.badComponent.length,
        C: m.undefinedUses.filter((u) => !known.has(u.token)).map((u) => u.token),
      };
    };

    // 0. the clean tree is clean — otherwise every result below is meaningless
    let p = probe();
    if (p.A || p.B || p.C.length) fails.push(`SELFTEST: the unmutated tree is already failing (A=${p.A} B=${p.B} C=${p.C.join(',')}) — the proof would be vacuous`);

    // 1 · A — a fifth ladder in another sheet
    writeFileSync(victim, orig + '\n:root { --sneaky-token: #123456; }\n');
    if (!probe().A) fails.push('SELFTEST: a :root token planted outside tokens.css was NOT caught (A)');

    // 1b · A — the same thing wearing a theme selector
    writeFileSync(victim, orig + '\nbody[data-theme="hearthlight"] { --sneaky-token: #123456; }\n');
    if (!probe().A) fails.push('SELFTEST: a body[data-theme] token planted outside tokens.css was NOT caught (A)');

    // 2 · B — a component variable nobody defended
    writeFileSync(victim, orig + '\n.some-card { --undeclared-local: 4px; }\n');
    if (!probe().B) fails.push('SELFTEST: a non-allowlisted component variable was NOT caught (B)');

    // 2a · B — a type step the big Hunts window may set, set by another rule
    writeFileSync(victim, orig + '\n:root[data-ui="iron"] .is-iron { --t-micro: 18px; }\n');
    if (!probe().B) fails.push('SELFTEST: a type step re-declared outside its one named rule was NOT caught (B)');

    // 2b · B — an allowlisted one is fine
    writeFileSync(victim, orig + '\n.td-doll-variant { --td-cell: 52px; }\n');
    if (probe().B) fails.push('SELFTEST: an ALLOWLISTED component variable was reported — the allowlist does not work (B)');

    // 3 · C — a BARE var() nothing declares
    writeFileSync(victim, orig + '\n.some-card { color: var(--totally-undeclared); }\n');
    if (!probe().C.includes('--totally-undeclared')) fails.push('SELFTEST: a bare var() with no declaration was NOT caught (C)');

    // 3a · C — the SAME name with a fallback is an optional hook, never a failure
    writeFileSync(victim, orig + '\n.some-card { color: var(--totally-undeclared, #fff); }\n');
    if (probe().C.length) fails.push('SELFTEST: var(--x, fallback) was reported as a failure — optional hooks must not gate (C)');

    // 3c · a token declared only in JS-authored style text counts as declared
    const jsHost = join(tmp, 'src', 'app', 'world-pane.js');
    const jsOrig = readFileSync(jsHost, 'utf8');
    writeFileSync(jsHost, jsOrig + "\nconst __gszProbe = '<i style=\"--gsz:18px\"></i>';\n");
    writeFileSync(victim, orig + '\n.some-card { font-size: var(--gsz); }\n');
    const declaredInJs = probe().C.length;
    writeFileSync(jsHost, jsOrig);
    if (declaredInJs) fails.push('SELFTEST: a token declared only in JS-authored style text was reported as undeclared (C)');

    // 3b · C — an existing known-undefined token stays quiet (the ratchet holds, it does not re-fail)
    const anyKnown = [...known][0];
    if (anyKnown) {
      writeFileSync(victim, orig + `\n.some-card { color: var(${anyKnown}); }\n`);
      if (probe().C.length) fails.push('SELFTEST: a token already in the ratchet was reported as NEW (C)');
    }

    // 4 · a legitimate use of a real token is silent
    writeFileSync(victim, orig + '\n.some-card { color: var(--ink); border-color: var(--line); }\n');
    p = probe();
    if (p.A || p.B || p.C.length) fails.push('SELFTEST: an ordinary, correct use of two real tokens was reported');

    // 5 · a comment is not a declaration
    writeFileSync(victim, orig + '\n/* :root { --commented-out: 1px; } */\n');
    if (probe().A) fails.push('SELFTEST: a commented-out :root block counted as a declaration');

    writeFileSync(victim, orig);
  } finally { rmSync(tmp, { recursive: true, force: true }); }

  if (fails.length) { for (const f of fails) console.error('  ✗ ' + f); return 1; }
  console.log('✓ token-single-source --selftest: 12 planted mutations judged correctly '
    + '(root ladder in another sheet, themed root ladder, undefended component var, a type step outside its one rule, allowlisted var, '
    + 'bare undefined var, that same var WITH a fallback, a JS-declared token, a ratcheted var, '
    + 'a correct use, a commented-out block, and a clean starting tree)');
  return 0;
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  process.exit(argv.includes('--selftest') ? selftest() : run(argv));
}
