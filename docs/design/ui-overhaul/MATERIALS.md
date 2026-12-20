# Hearth Ironwork materials, type and parchment (refinement pass, Dec 20)

Foundation for the screen passes. Art: `img/m-*.png`, drawn by `tools/ui-proto/materials.py` (it refuses any off-palette or half-transparent pixel). Classes: `materials.css`. Specimen: `MATERIALS.html`, shots `MATERIALS-1920`, `MATERIALS-2560`.

## Rules
- One light, from the top left, on every material. Shapes are shaded by one function (`shade()`), never by mirroring pixels, so a cap in the bottom-right corner is still lit on its top-left edge.
- 1 art px = `--ap` = 2 CSS px at 1920, 3 at 2560 (whole scales only). Every chrome size is `calc(N*var(--ap))`.
- Each material has one job. Steel holds, iron is cut in, brass fastens, charcoal fills, parchment records.
- Warm hearth light (torch ramp) goes on exactly three things: the primary button's top face row and its hover, the selected socket's rim, and chased numbers (gold). Never on frames, headings, tabs, links or hover of anything else.
- Brass caps only on a window the player must answer (Return, a confirm, a level-up). Every other window keeps plain welded steel corners.
- No gradients and no blur. Bar fills are flat rows (inset box-shadows of palette colors), not CSS gradients.

| Material | File | Slice | Repeat | Use |
|---|---|---|---|---|
| Forged steel | m-steel-frame.png (80) | 8 | repeat (64 px edge tile, hand-placed hammer marks, welded mitres) | outer frame of every window |
| Steel plate | m-steel-plate.png (24) | 5 | repeat | HUD plates, bolted at the corners |
| Charcoal | m-charcoal.png (128 tile) | none | tile | body of windows and plates (charred board grain, lit lip under each groove) |
| Recessed iron | m-iron-well.png (12) | 4 fill | stretch | wells, mats, grids |
| Input | m-input.png (12) | 4 fill | stretch | text fields (darker floor) |
| Bar track | m-bar-track.png (10x9) | 3 fill | stretch | every bar |
| Socket | m-socket[-rarity].png (16) | 4 fill | stretch | 40 art px pocket around a 32 px item |
| Brass cap | m-cap-tl/tr/bl/br.png (20) | n/a | placed | corners of answer windows |
| Brass clip | m-clip-tl/tr/bl/br.png (12) | n/a | placed | pins a loose parchment |
| Medallion | m-medallion.png (24) | n/a | placed | Level |
| Primary button | m-btn-primary[-hover/-down/-off].png (16) | 4 fill | stretch | the one primary per window |
| Iron button | m-btn-iron[-hover/-down/-off].png (12) | 3 fill | stretch | every other button |
| Parchment | m-parchment.png (48) + m-parchment-tile.png (64) | 10 | repeat | records only |
| Rule | m-rule.png (4x2) | n/a | repeat-x | engraved divider in charcoal |

Rarity sockets carry a shape cue as well as color: uncommon ring, rare ring with corner notches, legendary double ring, mythic double ring with notches, unique brass ring. Epic has no ramp in the palette (`#9b72d0` is proposed only), so it is not drawn. That is an Asset Director call.

Parchment edge: deckled, not charred. These are records the household keeps with care (logs, ledgers, recipes, the Roads). A burnt edge says danger or loss on every page and is the cliché treasure-map look. The edge is tanned from handling, with a hard 1 px drop shadow.

## Type
Alegreya Sans has a small x-height (0.46 em), so it reads about two px smaller than a typical UI face. The audit of the H- prototypes found 154 uses of 14.5 px, 51 of 13 px, an 11.5 px keycap, and running text in 14.5-16 px. That is density bought with small type. New floor: **no running text below 17 px at 1920**, nothing at all below 15 px (keycaps and small-cap labels only).

| Role | Face | 1920 | 2560 | Weight | Color | Spacing / line |
|---|---|---|---|---|---|---|
| Place (screen) | Cinzel | 30 | 40 | 700 | bone1 | .04em / 1.1 |
| Window title | Cinzel | 24 | 32 | 700 | bone1 | .04em / 1.15 |
| Section heading | Alegreya Sans SC | 17 | 23 | 700 | bronze3 (ink: bronze1) | .07em / 1.2 |
| Headline sentence | Alegreya Sans | 21 | 28 | 500 | bone1 | 0 / 1.3 |
| Body (running text) | Alegreya Sans | 18 | 24 | 500 | bone0 | 0 / 1.45 |
| Row (lists, tables, stats) | Alegreya Sans | 17 | 23 | 500, names 700 | bone0, names bone1 | 0 / 1.35 |
| Numbers | Alegreya Sans | context size, big 22 / 29 | | 700 | bone1, chased gold | lining + tabular figures |
| Description, flavor | Alegreya Sans | 17 | 23 | 400 | stone4 | 0 / 1.45 |
| Secondary, meta | Alegreya Sans | 16 | 21 | 500 | stone4 | 0 / 1.35 |
| Label | Alegreya Sans SC | 15 | 20 | 700 | stone4 | .06em / 1.2 |
| Actionable (buttons) | Alegreya Sans SC | 17 (primary 18) | 23 | 700 | bone1 (primary void) | .05em |
| Link | Alegreya Sans | row size | | 600 | bone1, bronze2 underline | |
| Warning | role size | | | 700 | torch0 (ink: cloth1) | |

- Numbers keep Alegreya Sans with `font-variant-numeric: lining-nums tabular-nums`. The face's default figures are old-style and proportional ("6 to 8" bounces); a second face would add noise. Cinzel has no tabular figures and is for titles only.
- Loss red (blood1) is 3.4:1 on charcoal. Use it only bold at 18 px or more, or as an icon or bar, never as small text.
- There is no italic file. Flavor uses weight 400 and stone color, never a faux italic. If flavor needs italic, add Alegreya Sans Italic 400 (OFL).
- 2560 type is 1.33x while chrome is 1.5x. Windows gain room, the text does not balloon.
- Extended sessions: body text is never bone1 on charcoal (that glare is for headlines and names). Long text sits at 18 px, 1.45 line height, under about 75 characters a line.

## Parchment, per screen

| Screen | Parchment | Why |
|---|---|---|
| Hunt | No | A live scene. The world is the content, and paper would fight it. |
| Return | Yes, pinned with clips | It is a written account of what happened. The log is a record. |
| Party | No | Live controls and bars. |
| Inventory | No | Physical objects in iron sockets. Paper adds nothing. |
| Hero | No (a single quest or key item may sit on a parchment pocket) | Stats are live numbers. |
| Roads | Yes, set in an iron mat | It is a map of a path, kept and read over weeks. |
| Work | Only the recipe being read | A recipe is a written instruction. The queue and stations are not. |
| Map | Yes, set in an iron mat | It is a drawn map. |
| Bestiary | Yes, as the pages | It is an encyclopedia, a book by nature. |
| Market | Only the ledger of your own sales | Listings and prices are live and belong in iron. The record of trades is a ledger. |

## Known limits
- The charcoal grain is close to invisible at 1920. That is intended, but check it on a real monitor before calling it done.
- Hammer marks are still regular enough to read as a dashed line up close. A hand pass by an artist should replace them.
- Disabled button text sits near 4:1. Never use a disabled button as the only cue that an action is locked.
- The 17 px floor replaces the 14.5 px floor in ART_DIRECTION.md and tests\/type-tokens.mjs. It needs Tyler's ruling before production.
