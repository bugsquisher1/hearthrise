# Iron kit: the approved pieces in the game

The owner-approved Inventory (C · Refined 2) and sixth-pass Hunting HUD pieces, ported into the game behind `?ui=iron`. Screen lanes (HUD, Inventory, Hunts, Heroes) build with these and add no second frame, socket, plate or tooltip. The rules behind them are in `/mnt/project-files/ui-build/INTERFACE-STANDARDS.md`. This page tells you what to call.

| Where | What |
|---|---|
| `src/render/iron-kit.js` | `IK`, one frozen namespace of pure string builders. It holds no state, invents no numbers, and writes no player text of its own. |
| `src/styles/iron.css`, block `IRON · kit` | The look of every piece (switch-only). |
| `src/styles/shell.css`, block `IRON · foundation: ONE BUTTON SYSTEM` | The kit presses. Presses are painted only here. |
| `src/styles/tokens.css`, IRON block | The `--k-*` colours: the approved values exactly. |
| `assets/ui/iron/kit/` | Art drawn at 1 art px and shown at 2 (`--m-ap`), with no smoothing. These are the prototype's own pixels. |
| `src/shell/window-head.js` `headFor` | Draws the corner fire into every window while the switch is on. |

`import { IK } from '../../render/iron-kit.js';` Call it only in the iron branch (`uiIron(ctx.doc)`), and keep the switch-off branch as it is. Every value you pass comes from the server projection. Every word you pass is player text that follows CLAUDE.md §11.

## Type on the game's scale

The approved sizes sit on the game's one scale at about ×1.2, because the floor is 14.5 px (`tests/type-tokens.mjs`):

| Role | Size and face |
|---|---|
| Title (15) | `--t-lead` Cinzel |
| Row and value (14) | `--t-body` |
| Button and tab (13) | `--t-small` `--f-label` |
| Section head, count, key, secondary (11–12) | `--t-micro` |
| Headline (24) | `--t-num` |
| Level numeral (32) | `--t-h1` |

Art sizes do not change: a socket is 44 px and a cell is 22 px.

## Components

| Piece | Markup / call | Classes and states |
|---|---|---|
| **Window** | Every `.hs-win` gets it with no call. For a framed piece outside the window manager (the action bar or the Analyzer as widgets), use `IK.win(bodyHtml, {title, cells:[{kind:'close'\|'back'\|'help', act, label}], cls, attrs})`. | Frame B4 on a 10 art px rail with the bronze corner brackets. The floor `--k-body` sits on `::before`, and the Window opacity setting fades it. The frame is on `::after`. The body sits 52 px in. Shadow: a hard 6 px drop plus an 18 px halo. `.ik-win` is the outer class, and it also carries the `.ik` scope. |
| **Title plate** | `.hs-win-title` (automatic) or `.ik-plate` | Sits on the top rail and rises 35% above it. Cinzel `--t-lead` in `--k-title`. One line, at most the window width less 110 art px. |
| **Rail cells** | `.hs-back`, `.hs-help` and `.hs-close` (automatic), or `.ik-cell.is-close/.is-back/.is-help` | 22 px, with the glyph in the art. They overlap by 2 px. Hover brightens them, a press sinks them 2 px, and focus draws a bone outline. The window's key is a keycap cell. Back sits at the left, and ?, key and Close at the right. The window glyph is hidden. |
| **Corner fire** | Every `.hs-win` gets it with no call. Use `IK.fire()` only for your own framed piece. | `.ik-fire > .ik-glow + .ik-coals`. Each heap is clipped to its half of the rail, and the size class (`.is-size-s/m/l`) picks the heap length. Coals breathe over 17 s and the glow over 23 s. Both hold still under `prefers-reduced-motion`. Keep content clear of the bottom 52 px. |
| **Socket** | `IK.sock({icon, alt, q, rarity, eq, sil, sel, off, v, key, tag:'button', cls, attrs})` | `.ik-sock` has three wear variants, picked by position or by `.v0/.v1/.v2`. Other states: `.is-empty`, `.is-eq` (bronze rim), `.is-sel` (bronze rim; brightest on equipment), hover and focus (lit rim), `.is-off`. Rarity is `.r-uncommon/rare/epic/legendary/mythic/unique`, drawn as a gem only, never as a border. `.ik-q` is the count (bottom right), `.ik-key` the key hint (top left), and `.ik-sil[data-sil=<EQUIP_SLOTS id>]` the empty-slot silhouette. |
| **Socket grid** | `IK.grid(socketsHtml, cols)` | `.ik-grid`: 44 px sockets with 4 px gaps, packed to the top left. |
| **Press** | `IK.btn(label, {act, sel, off, primary, link, cls, attrs})` | Emits the existing roles (`hh-tool`, `hw-primary is-on`, `hh-tool is-link`), so button-system holds. Five states: rest, hover, pressed (label 2 px down), selected (`aria-pressed` or `.is-sel`: an ember bar on the foot), and disabled (iron, no bronze). The primary is the same plate with its whole rim lit on a warm body. `oneGold`'s `.is-second` draws a demoted primary as the plain plate. Kit presses apply inside `.hs-win` or `.ik`. |
| **Choice row** | `IK.choices([{id,label,act,off}], pickedId)` | `.ik-choices`: presses side by side, with the picked one selected. |
| **Search well** | `IK.search({placeholder, label, name, value, attrs})` | `.ik-search`, 34 px, with a 16 px lens. `:focus-within` lights the rim. The placeholder uses `--k-placeholder`. |
| **Tabs** | `IK.tabs(IK.tab(label,{on,n,act}) + …)` | `.ik-tab` is a word, with `.is-on` or `aria-selected` bright over an ember underline. `.ik-n` is the count. |
| **Section head** | `IK.sec(title)` | `.ik-sec`: small caps in `--k-head`, over a rule that fades from `--k-bronze-dd`. |
| **Row** | `IK.row(label, value, {tone:'gain'\|'loss'\|'gold', sub, tag, html})` | `.ik-row`: one fact per row, label left and value right, with tabular numerals. `.is-sub` is a secondary row. `.is-tag` sets the label as a small-caps tag. |
| **Dividers** | `IK.groove()`, `IK.vdiv()` | `.ik-groove` (2 px void beside 1 px lit) and `.ik-vdiv` (between two facts on one line). |
| **Meta text** | `<span class="ik-meta">` | Counts and captions in `--k-count`. `.ik-warn` and `.ik-gold` are tones for loose text. |
| **Tooltip** | `IK.tip({icon, alt, name, rarity, sub}, rowsHtml, footRowsHtml, cmpTitle, cmpRowsHtml)` | `.ik-tip` (min 264 px) has a header strip with the item in a socket, the name in Cinzel in its rarity colour, and the gem with the sub line. A rule in the rarity colour follows, then rows, then the "Compared to" block, then a rule and the foot (Required Level, Value). Your tooltip host places it. |
| **Pedestal** | `IK.pedestal({small})` | `.ik-pedestal` is the weathered hearthstone at ×4 (`.is-2x` for a world-scale sprite). The hero stands on it. |
| **Plaque** | `IK.panel(html, {sel})` | `.ik-panel` for party cards, slats and pop-up lists. `.is-sel` gives the bronze-lit rim. |
| **Bar** | `IK.bar('hp'\|'mp'\|'xp'\|'job', frac, text, ''\|'mid'\|'thin')` | `.ik-bar`, 16, 13 or 10 px, filled with pixel rows. `frac` comes from the server's numbers. |

## Art (assets/ui/iron/kit/)

| File | Source |
|---|---|
| `frame.png` | The prototype's B4 nine-slice (corner 23), with the interior cleared so the floor and its opacity show through. |
| `plate.png` | Title plate B4. |
| `cell-*.png` | Rail cells. `cell-back` and `cell-help` are new, drawn the same way as Close. |
| `sock-*.png` | Sockets. |
| `btn*.png` | Plates. `btn-primary*` is new, cut the same way. |
| `well*`, `lens`, `tip`, `pedestal`, `panel*`, `bar` | The pieces their names say. |
| `sil-*.png` | Empty equipment slot silhouettes, 32 px, drawn by `art/ui-concepts/2026-12-22/slot-silhouettes/draw.py`. |
| `fire-{s,m,l}-{l,r}.png` | The coal bed, made by the prototype's `settle()` at rails of 182, 354 and 600 art px. |

Every file was rendered from `hearth-kit.js` itself, with no new generation. All of it is still script-drawn stand-in art, which the owner's drawn-art list will replace file for file.

## Known limits

- The prototype's pin and minimize cells are not drawn, because no game window has those functions.
- Lane rules that already paint their own presses (Hunts' Enter, the Market, Work, the HUD's `.ht-tools`) keep their look until that lane moves to the kit.
- Inventory at 1366 is narrower inside the new frame, and its current footer overflows. The Inventory lane recomposes that footer.
