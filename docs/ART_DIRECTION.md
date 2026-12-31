# Art Direction: the measured spec and the bible

Read this before touching any sprite, icon, tile, effect, CSS or screen layout. **Law** = enforced or to be enforced. **Mixed** = drifts today and is converged as each screen is touched. **Decided** = an Art Director call (art sign-off is delegated, 2026-10-14); Tyler may overrule it. The facts were measured on b584 (2026-10-14 audit) and on the world-shell prototype (2026-10-15, `docs/design/ART_AUDIT_2026-10-15.md`), not invented. Design intent lives in `DESIGN_STANDARDS.md`; the done gate is `QUALITY_CHECKLIST.md`; the layout is `docs/design/WORLD_SHELL.md`. How assets are made: `docs/ASSET_STANDARDS.md` (sizes, sheets, anchors, export, budget) and `docs/PIXELLAB_WORKFLOW.md` (generation). The work plan: `docs/design/ART_ROADMAP.md`.

## 1. Identity and the look
**Hearthrise is a real fantasy MMORPG world that happens to play as an idle game.** Dark fantasy adventure with a warm medieval heart: towns are cozy and safe, hunting grounds are dangerous and atmospheric, and combat is satisfying to watch for hours without tiring the eye. Tibia and Huntera are inspiration for mechanics only; nothing of their look is copied.
- The world carries the identity; the chrome stays quiet. Hearthlight (dark) is the only theme: charcoal surfaces, restrained gold ("Charcoal & Gold", the Forge & Stone look).
- The world is a 3/4 top-down pixel world lit from the upper left. No emoji as art anywhere (icons come from the atlas in `src/data/glyphs.js` or the pixel item set). Containment is earned: no wall of cards (the b217 rule).
- The test for every screen: would a player screenshot it to show a friend the *world*? If the first thing they see is a panel, the panel is too loud.

## 2. Pixel world (law; the code is the spec)
- **Grid:** T = 32 art px per tile. Sprite frames are 64×64 with an anchor. Body sizes per sprite class are in `src/data/world/art-budget.js`, enforced by `tests/world-assets.mjs`. Add a class row there before adding a new kind of sprite.
- **One density:** every art pixel is 2×2 device px (×2) on desktop and phone, ×3 only above about 2400 device px wide and 1200 high, so an ultrawide keeps ×2 and shows more ground (WORLD_SHELL §1). World, item icons, the gear figure, pixel frames and the cursor all share it. Whole-number zoom only (`src/world/core/camera.js`), `imageSmoothingEnabled=false`, the canvas `pixelated`.
- **Palette:** every opaque world pixel is in `hr-world-56-v2` (`art/world/palette.json`, 56 colours in 18 material ramps). Sprites are graded once per material (`src/data/world/palette.js`) and snapped. Runtime lighting is the only colour change: **no per-sprite tint**, which also rules out a white hit-flash. **A ramp pour is not a tint** (decided 2026-11-16, lane/a-tower-art): a whole sprite re-poured palette-in, palette-out by one published rule, baked once a kind (`src/world/pour.js`, `monster-pour.js`; the corpse ramp is the older one). The Burning Tower's room stands `char` (a charred body, its lightest tenth alight) and its Keeper `keeper` (coal red, a third alight); `tools/world-art/tower-pours.mjs --check` holds every Tower monster to 3:1 by its ring on the flue's planned pale-ash floor, so the flue is a bright ground (§4).
- **Light:** upper-left. Cast shadows fall down-right (`src/world/core/shadows.js`, shear .5/.22). Lighting is 4 stepped bands, vignette outdoors. Shadows are never painted into the art.
- **Perspective:** 3/4 top-down ("high top-down" in PixelLab terms) for every world sprite. Never side-on or isometric.
- Screen-resolution marks (nameplates, bars, floats, the target ring) are drawn by the engine at screen resolution and scale with the zoom (`canvas-backend.js overlay()`).

## 3. Town and hunting ground: mood, palette and light (decided)
| | Town and home (safe) | Hunting grounds (danger) |
|---|---|---|
| Feeling | warm, lived-in, busy | close, quiet, watched |
| Ambient light | day `--world-light-day` (white); dusk and night are later | dim: the cellar is `--world-light-cellar` (#8f8f8f, ×0.56) |
| Point lights | many and warm: lamps, windows, hearths, the forge | few and purposeful: a torch marks a path, a brazier a fight pocket |
| Saturation | the palette grades as shipped; warm accents allowed (cloth reds, flowers, torch) on at most ~10% of the screen | ground and walls desaturated (terrain grade .7); the most saturated thing on screen is a monster's signature colour or loot |
| Motion | something always moves: smoke, the waterwheel, NPC idles, birds | little moves but the monsters; light flickers |
| Framing | the square is enclosed by buildings, fences or hedges; roads lead out | edges are walls, darkness or the vignette; the route leads in |

- **Local light only.** Every light has a visible source (a torch sprite, a window). No bloom, no blurred glow, no lens effects; light is added in the stepped bands. **A light never darkens or hides an actor:** an actor in a dark ground keeps the hero's own faint light (`--world-light-hero`).
- **Time of day** (later): four ambient states for the town on the server clock; hunting grounds have none.
- **UI colour never borrows world accents** except the rarity ladder (§8), which is deliberately the same in both.

## 4. Silhouette, outline and readability (law for new art; the shipped monsters fail it today)
- **Proportions:** the hero's body is 36–40 art px (about 1.2 tiles); a door 48, trees 96–128 (`art-budget.js`). A monster's size category (§14) says how dangerous it reads; a boss is never drawn in a critter frame.
- **Outline:** one dark outline on every world sprite (`single color black outline` at generation), but on a dark ground **the outline is not the silhouette.** Readability is measured **inside** the outline: the ring of body pixels just inside it must reach **3:1 against the floor's median luminance** at that ground's ambient light. Measured today: the Giant Rat 2.36:1, the Slime 2.59:1, the loot bag 1.06:1, the Hive Wasp 4.67:1; the rat's outline itself is 1.17:1, invisible (`prototypes/world-shell/samples/readability.html`).
- **How to pass without over-saturating:** lift the body one value step (one step up its ramp, never a hue jump), and give the outline pixels that face the light (up and left) a lit-rim colour. Saturation is not the tool: a brighter-coloured rat is still a dark rat.
- **Held on the Barrow March (2026-11-15, `tests/world-assets.mjs` [ring], `art-budget.js` READABLE):** the floor is the painted ground's median under the map's spawn tiles, every live monster's four cardinal idle stills are measured, and a sidecar passes with `lift` (a body, steps up its ramps) or `shade` (a painted floor, steps down; moss continues into the leaf greens), both applied by `build.mjs` after the lock. A mid-value floor (0.07-0.09) is a dead zone where no body reads 3:1: a ground is either dim (0.015-0.03, bodies lifted to a mid ring) or bright (the Pyre Field's ash, 0.24, dark bodies as drawn).
- **Signature:** each monster family owns one accent hue (venom green, frost blue, ember orange) used on at most 15% of its pixels, so families read at a glance and grounds keep one mood.
- **Clutter:** props sit at least one value step below actors; nothing on the floor is brighter than the dimmest actor body.

## 5. Tiles and transitions (decided)
- Terrain is `wang16` corner tiles for every pair of materials that touch, or a `fill` with a variant cycle of at least 4×2 tiles (`art-budget.js`). **Two fills never meet on a hard seam.**
- **A floor never shows its tile repeat (Tyler 2026-11-16).** A floor drawn from one tile (a wang pair's interior, a painted ground's plain cells) gets a `variety`: 96 variants of that tile made by `tools/world-art/variety.mjs` from its own pixels (tone patches one ramp step down that run across tiles, its texture shifted inside the tile, a kept decal at about one cell in ten, never two touching), picked per cell by a seeded hash (`src/world/core/ground-variety.js`), never a cycle. A variant's edge on a plain side is the tile's own, so it never seams against a transition or a painted wall. Held by `tests/world-core.mjs` family V.
- **A border is never a ruler line (Tyler 2026-11-16).** A wang pair draws its border on the cell grid, one profile per key. A painted ground's borders are redrawn from the two fills' own pixels by `tools/world-art/seams.mjs` (`reseam`, run between paint and wear): stone meeting stone ends on a kerb course (a doorway) or on its own whole stones; stone on a soft floor thins out stone by stone, loose ones past the edge; soft floors wander; water gets a shore (a wet band, a lit lip) and never spreads onto a walked tile. A town pair gets the same as wang variants (`seams.mjs tiles`), each keeping its key's outer ring.
- **Wear is authored, not tiled:** decals (cracks, moss, puddles, straw, scattered grain) at least one per 12 floor tiles, never on a grid, never two of the same in a row.
- **Edges are framed:** a road ends in an edging (kerb stones, a grass transition); a room's floor meets its wall on a one-tile darker skirting (a contact strip decal).
- Walls are wall-class slices (32×60, a 48 px face and a cap) cycled every 32 px; a wall run of more than 6 tiles needs a feature (a door, a torch, a support post, a broken stone).

## 5a. The town (Tyler 2026-12-25, approved: "The Shop in particular should serve as the quality benchmark for commercial buildings")
- **The look:** grounded medieval fantasy, warm tan sandstone, dark oak, slate and thatch, lit windows, light from the upper left, light weathering. Each building is its own; the Shop (`square_general_store`) is the benchmark. The Great Hearth stays the centerpiece, major buildings read at a glance, players are always easy to see.
- **A settlement grown over generations:** streets go somewhere (bridge, Hearth, Bank, shops, homes, work yards). No loose patch of dirt. Every place has its own ground and plants, in one shared language: homes have gardens, the mine has gravel and rubble, the harbor has setts and nets.
- **The ground is painted, not tiled** (`src/world/core/ground-paint.js`, `src/world/render/street-paint.js`, `src/data/world/town/streets.js`): five drawn 512 px textures that repeat without a seam, and per pixel rules for their edges. Cobble and gravel are laid stone by stone, so a street frays into single stones; grass grows over dirt clump by clump and shades it; water has a cut bank, wet gravel and a shallow edge with stones. Slow noise shifts each surface a shade in patches. A new street is a row of points and a width.
- **Paving stays quiet:** cobble keeps low contrast from stone to stone, so heroes read over it. Detail sits at the edges, not under feet.
- **A hero's edge says whose it is** (Tyler, 2026-12-25; `src/world/render/hero-rim.js`): one pixel in the hero's own colors, strongest on the played hero, softer on the party, faintest on other players. Gold or gray only on a hovered or picked hero. Monsters get none. Settings > Effects has a stronger edge for those who need it. No rings on the ground.
- **Lights glow on what they touch:** lanterns, the Hearth, fires and lit windows warm the ground and walls around them at dusk and at night. A lamp drawn unlit gets no glow.
- **The town arrives late:** its map, painter, hero edges and walks load behind the sign-in screen (`src/world/extras.js`, asked for through `extras-door.js`). A page or test that builds a town scene itself awaits `loadExtras()` first.
- **Buildings stand in the ground:** a damp dark footing along the wall, one shadow down-right, paving at the door, and things that belong to that building beside it.
- **Plants grow in groups:** several kinds, sizes and crown shapes, with shrubs, flowers, stumps and stones at their feet. Tall trees stay behind streets, never in front of a stand or a door.
- **Leave room:** open grass and paving between groups. No clutter.
- **Judge it at the game's own zoom,** with dozens of heroes, by day and at night.

## 6. The animation standard (decided)
| Clip | Hero and humanoids | Monsters | Notes |
|---|---|---|---|
| Facings | **8** (s, se, e, ne, n, nw, w, sw) | **8** for every monster drawn since 2026-12-25 (§14); older ones keep **2** (e and w) until they are drawn again | the engine paths in 8 directions (`path.js`), so a 4-facing hero slides on every diagonal; monsters keep a side (`choreo.js sideOf`) |
| idle | 4–6 frames at 5 fps, loop | 4 frames at 5 fps, loop: a ping-pong from the still (still, a, b, a), feet planted; a flier's is its own flight clip at 10 fps | nothing alive is a still frame (every live monster obeys, `tests/world-assets.mjs` [live]; hero and NPC idles are still 1 frame). Frame 0 stays the still, so a portrait and the step from a walk never change. All units turn on one clock edge, each from its own place in the loop (`hunt-view/scene.js idleFrame`) |
| walk | 8 frames at 10 fps; **both feet lift**, contact poses at frames 0 and 4 on opposite feet | 6 frames at 8–10 fps | the hero's south walk lifts only the left foot today |
| attack | 6–7 frames at 12 fps with a declared `hit` frame; the clip ends within `ACT_MS` (600 ms) | the same | impact effects fire on the `hit` frame, never on a timer |
| hit | 3–5 frames at 12 fps, a 1-art-px recoil away from the blow | 5 frames at 12 fps | the hero has no hit clip today |
| death / down | 6–7 frames at 8–10 fps, held on the last frame | the same; the last frame is the corpse | a corpse must read as dead at ×2: lying flat, legs out |
| props | torch and brazier 4 frames at 8 fps; the waterwheel 8 at 8 fps | | flames are the cheapest life a scene can get |
| ambient life | chimney and flue smoke 16-24 frames, sparks 16, ripples 32, at 8 fps; water glints, banner and awning sway, a hen's peck 8 at 4 fps; townsfolk walk and breathe on a 16 Hz tick | | **one beat (2026-11-16):** every ambient loop turns at a rate dividing the Great Hearth fire's 8 fps (`LIFE_BEAT_FPS`, `src/data/world/ambient-life.js`), so loops that turn together are one paint. A chimney's smoke is the sprite's own point (`EMITTERS`), glints only on open water a map opts into; each loop starts at its own frame. A moving piece of kit art (a waterwheel, cloth, an animal in a yard) is that art's own locked pixels moved, frame 0 the art exactly (a twin drawn in its place, or a piece cut from a still twin). Townsfolk (`src/data/world/town/folk.js`) are display only, never a player, each in a body of their own (`art/world/townsfolk`: walk 8 and idle 4 in eight facings, never a hero's outfit in a dye), and change only on the tick, so a walker costs 16 paints a second, never the frame rate. Drawn by rule (`tools/world-art/town-life.mjs`), held by `tests/town-life.mjs`. **The Hearth Chest** (2026-11-17, `tools/world-art/tower-art.mjs`): its green is its keyholes' and hasps' alone (Tyler 2026-11-18: "concentrate the color around the keyhole and fittings"; no light on the stone, the rest of its seam a dark crack), breathing one palette step on a slow 5 s loop, its smoke (the town's own smoke in black and green) in step; now and then it BUMPS (`core/ambient.js bumpAt`: lid lifted on a stepped line of light, the peak held 3 beats, slammed with a 1 px shake; 10-20 s apart on the viewer's own seed (a hash of the hero's name), never two players in step, never with Idle animations off); when the server opens its window its locks flash warm gold once (6 frames, back to green: `CHEST_FLASH`, compose `ambientPlay`), never for a named flame or a powder. Colour that rotates is kept for a mechanic where each colour means something |

Every clip keeps the reference identity: no gear appearing or disappearing between frames (the shield lesson, `art/world/hero/hero.json` notes), every frame seated on the anchor row.

## 7. Icons (mixed: converge on this)
- **Three icon languages exist today:** 32 px pixel items (`assets/icons-bundle/pixel/items`, 506, the active item set), painted 128/256 px art (`hearthfire/`, `painted/`), and white line glyphs (launchers, the doll's empty slots). Pixel is the target language for anything that is an object in the world; line glyphs stay for UI controls only.
- A pixel icon renders at the screen's one density only (32 → 64 at ×2), never 57 or 49. Painted art never renders above its source size. One screen uses one language for the same kind of thing.
- **Whole device px at any display scale (decided, 2026-11-16; Tyler: blurry and grainy at Windows' 125 % and 150 %).** A scale is a devicePixelRatio (1.25, 1.5, a browser zoom), so CSS px are not device px. `src/render/device-px.js` writes `--dpr`; `tokens.css` turns it into `--art-px` (a frame, plate or mark: the most whole device px no thicker than 2 CSS px, so a 100 % layout never loses room), `--icon-1`/`--icon-2` (a 32 px icon at the least whole scale of 3/4 its size or more: x1 at 125 %, x2 at 150 %) and `--icon-step`. A well holds its icon (`max(well, --icon-1 + border)`). No smooth scaling: at 125 % a bag icon is x1 in its well rather than 1.25x. New pixel chrome sizes in these tokens, never in literal px. `tests/device-px.mjs` proves it on a real 100/110/125/150/175 % Chromium (`--force-device-scale-factor`; DevTools' emulation snaps borders differently and hides the defect).
- Measured on the 506 pixel items: all 32×32, every one dark-outlined, the mass fills 59–94% of the canvas (median 88%). **New icons fill 75–94%**; a flat item (a fish, a bar) is drawn on the diagonal so it does not read small.
- **Ability tiles are their own family, off the world palette by decision (Art Director, 2026-11-04):** 32×32, a hot gold frame with white corner studs, a slate field lit from the top, one black-outlined emblem. They are spells on a bar, not objects in the world, so the palette law does not reach them. All 16 stay one family: a snap of the 13 to `hr-world-56-v2` was tried and read worse at the bar's size (the frame went patchy, every glow lost its top step). A new tile copies the family's frame (`tools/world-art/ability-tiles.mjs`); a bar is never half one and half the other.
- **An upgrade shows its shape, not its paint (law for new gear icons; Tyler, 2026-12-25).** Every permanent equipment upgrade is recognizable by its silhouette, construction or detailing, even in grayscale. Color only backs it up. Each piece gets one bold idea of its own (a serrated blade, a rib-bone blade, a sunburst head), and no other piece in its line uses that idea. A line starts plain and gets more interesting toward the top, without turning flashy.
  - **Own shape required:** weapons, armor, shields, grimoires and spellbooks at every tier; every named Rare; jewelry (shape and gemstone). **A Signature's shape is like nothing else in the game.**
  - **May share a base:** food's raw and cooked pair, ammunition (its own arrowhead), runes (tier marks), materials, training pieces, and a piece's cuts (Reinforced, Fitted, True, Heavy, Fine keep their base's shape and their corner mark).
  - **Judged in a full bag at the size players see** (32 px at the screen's density, on the slot's own dark background, count and marks on top), in color and in grayscale. The brightest fifth of an icon's pixels has a luminance of at least 60 of 255, or it is lost on a dark slot.
  - The lesson may come from another game's famous item (one shape nobody confuses); the design never does.
- **It is a thing first, an idea second (law for every item icon; Tyler, 2026-12-25).** A player names the slot at 32x32 with no tooltip. An item is held, worn or eaten; it never becomes the emblem, gem, flame or animal it is themed on.
  - **What each slot always shows:**

    | Slot | Always in the picture | Never |
    |---|---|---|
    | Sword | Grip, guard and one blade, corner to corner; the blade at most a third as wide as long | A slab |
    | Hatchets | Two hafts crossed, two axe heads with a cutting edge | Heads replaced by wings, flames or antlers |
    | Hammer | A long haft and a head with a striking face | A lump without a haft |
    | Chain Scythe | A pole, one hooked blade at its end, some chain | A free crescent or a wing |
    | Javelin | A thin straight shaft corner to corner, the head at most a third of the length | A dagger, a lantern or a hook |
    | Staff | A pole corner to corner, the head at most a third; a wand is half as long | A hoop, moon or claw on a short handle |
    | Bow, crossbow | The bent limbs and the string; a crossbow also its stock | |
    | Grimoire | A thick book seen at an angle: cover, spine and page edges | A leaf, a stone or a cloth |
    | Helmet | A shell with an opening for the face | A mask or a skull with no opening |
    | Body | Neck hole, two shoulders, a closed torso | Bare ribs |
    | Legs | A waist and two separate legs | A cloak shape |
    | Boots | A pair, with soles and open tops | Loose crystals or claws |
    | Gloves | Fingers and an open cuff; metal ones also knuckle plates | A block, a tube or an open hand sign |
    | Belt | A closed band in perspective, its far inner side visible, and a buckle no wider than a third of it | An emblem, crown, ring or collar |
    | Cape | Shoulders with a clasp, cloth widening to the hem | |
    | Food, drink | The food or the vessel at its largest, cut, plated or poured | An animal's head, a hand |

  - **One theme, one place.** The theme (sun, crystal, fire, dragon) takes at most a quarter of the pixels, is made of the item's own material (an engraved sun, set crystals, coals behind a grille) and never breaks the slot's outline by more than 3 px. No glow, halo, sparks or loose bits around an item: those belong to ability icons.
  - **One light, one outline.** Light from the upper left. A 1 px outline in the darkest shadow color around the whole shape, broken nowhere. Shadow falls on the lower right side of every part, so each plate, strap and finger is a volume.
  - **A metal is one ramp, and uses all of it.** An item in a metal draws in that metal's own ramp (`art/world/palette.json`: bronze, iron, steel, mithril), never in a neighbor's grays. Of its metal pixels about a third are the darkest step, a third the second, a quarter the third and an eighth the brightest: highlights are edges, not areas. `tools/world-art/metal-depth.mjs` sets this for a finished drawing. Leather, cloth, wood and bone use three steps or more, and the lightest covers less than a fifth.
  - **An upgrade is better made, not only louder.** Along a line, left to right: one plain piece and few parts; then riveted, layered or fluted parts; then shaped edges and inlay; then a silhouette of its own. It must read in grayscale. A higher tier never looks thinner, paler or simpler than the one before it.
  - **A line's construction is fixed once, then used in every slot,** so a new slot or tier is a new row and not a new style: Bronze is cast and rounded. Iron is plain plate with leather. Banded is dark hoops with brass rivets. Steel is fluted, with flared edges. Mithril is slim, ridged, with a crescent. Rune is pale squared plate with one inlaid blue rune. Ember is black iron with coals behind a grille. Dawn is gold with an engraved sun. Cobalt is blue steel with set crystals on its edges. Wolfram is black, spiked, with bone and one red gem.
  - **A Signature or a named Rare outranks the best standard gear beside it (Tyler, 2026-12-25).** Somebody hunts 100 hours for it, so it is recognized from across the bag. Standard gear is well made; these are one of a kind. Each has at least two of these and says who owned it or where it came from: an asymmetrical shape, a living gemstone, a distinctive engraving, a hanging or suspended part, an unusual material (a jaw, a saw, brick, charcoal, yew), a silhouette of its own. One jewel-bright accent against dark, rich materials. It still follows the slot table, and it needs no glow or particles.
  - **The check for a new icon:** `tests/pixel-icons.mjs`, then a reader who has seen no names says the slot of every icon from an unlabeled, shuffled sheet at bag size. A wrong or unsure answer is a redraw. The builder never does this read.

## 8. Rarity and rewards (decided)
| Rarity (a drop's band in the world) | Colour (world palette) | Reward presentation |
|---|---|---|
| Common | stone `#aaa49a` | log line only |
| Uncommon | leaf `#73944c` | log line in colour; the bag's ground mark tinted |
| Rare | frost `#4fa8e8` | light column + name for 4 s + HUD toast |
| Epic (Very Rare) | arcane `#9b72d0` (`--rar-epic`), lit `#b8a0e2`, shade `#4a3370` | its own frame on the piece and its alert, plus the `find` chime (`src/data/sounds.js`) |
| Legendary | torch `#f2a03a` | the spoils reveal (`spoils.css`) |
| Mythic / unique | blood `#c23a2a` / gold `#e8c547` | the reveal, a clan broadcast and a shareable card (super-rare drops) |

- The colours are the `--rar-*` tokens in `tokens.css`. They are world colours so the light column in the world and a find's frame in the bag match.
- **A piece's step, not the catalogue's rung, stands out (v0.3.0 A1, 2026-11-26; the redesign's four steps: Plain, Rare, Very Rare, Signature).** A catalogue row's `rarity` is its metal's rung (a steel sword reads "rare" there), so it paints nothing: plain gear is a plain pocket with a quiet `--line-soft` rim, no rank pips, no rung in its kind line. **A Rare** (a piece carrying a Trait) wears the Rare frame: a frost line, lit up-left, with a 2x2 frost stud in each corner. **A Signature** wears a double gold rule with cut corners and a torch-lit point. **A Very Rare** (two Traits) wears an arcane line with two studs a corner, one for each Trait. All three are pixel art in the steel family (`tools/make-ui-steel-art.mjs`, `assets/ui/std-frame-*.png`), drawn by ONE component (`bits.js itemIconHtml`, `hunt.css .hh-std`) one art px outside the icon and under it, so no well changes size; the tooltip and a chat link name it in the frame's colour, the share card draws the same frame. Which pieces: `src/shell/item-standing.js`. Held by `tests/item-standing.mjs`.
- **Colour is never the only cue:** the Rare frame is a single line with one stud a corner, the Very Rare's has two, the Signature's a double rule with cut corners. Selection is a neutral `--ink` outline, because gold is the primary action.
- **Kinds read from the pocket:** equipment is a quiet rim (a Rare, Very Rare or Signature in its frame), a consumable shows its count and bar key, a quest or key item sits on parchment with a seal and never shows a price, a material is a plain pocket (`samples/slots.html`).
- Drop odds shown to a player come from the server's catalogue, never from a client constant.

## 9. UI chrome (law for colour/radius/shadow; decided for the frame)
| Area | Rule | Today |
|---|---|---|
| Colour | tokens only, from `src/styles/tokens.css` (the single source, `tests/token-single-source.mjs`) | 1,708 CSS + 453 JS literals; the ratchet only goes down |
| Frame | **FORGED STEEL** (Tyler approved 2026-10-24; skin 1 of `art/review/ui-skins-2026-10-24/`): every window a thin 6-art-px steel frame with a square stud in each corner (`assets/ui/steel-frame.png`), popups, menus and phone dialogs the 3-art-px thin steel (`steel-frame-thin.png`), all drawn by `tools/make-ui-steel-art.mjs` (`--check`); a dark title band ruled in dim gold; section heads with a dim gold rule running right; the picked row lifted, outlined in gold, a gold bar at its left; fields sunk one art px; the one primary a raised gold plate (`gold-plate.png`). No rivets on panels, no gilded caps, no nameplates. Fills fade with the Window opacity setting (`--panel-alpha`, 60-100%); frames, rules, gold and text never fade. Bars and slots are sunk, never framed | windows done 2026-10-24; HUD panels done the same day (the THIN frame, the HUD plate at the opacity, no grain, Cinzel names: read-only panels stay the quiet member); the account screens, the death popup, the hunt summary and chat done the same day (one steel card with a title band; the characters a steel list whose row is the press; a spend is a steel button, never the gold plate); the action bar follows |
| Radius | 0 on framed boxes; `--r-sm 2px`, `--r 3px`, `--r-lg 5px` elsewhere. No pills except true toggles; 50% only for portraits and pips | 6 and 8 px literals dominate; 40 pills |
| Borders | `1px solid var(--line-soft)` only where a box means something | 126 of 174 boxes bordered on the Bag |
| Shadow / glow | depth for overlays and dialogs only; no 0-offset glow as decoration | 215 box-shadows, 81 glows |
| Gradients | none on controls; allowed in painted art and scene backdrops | 328 linear, 36 radial |
| Primary action | one per view | 8 gold primaries on Combat |
| Buttons | **ONE SYSTEM** (UI audit 2026-11-18 #3, the Tower's chest the model): the **gold primary** for the window's main action (one a window, `window-head.js` oneGold); the **framed secondary** for every other action, the title band's steel (`--steel-frame` inside three sides on `--fill-1`, so framing moves nothing); the **text link** for navigation (opens a window, a page or a fold, goes back), gold words with no box (`.hh-tool.is-link`; `.hs-goto` in a sentence). Painted in `shell.css` only; a window sizes its presses, never colours them. Tabs, choices (sunk wells) and rows pressed whole keep their own one look. In the HUD panels `.hh-tool` stays a bare text command | `tests/button-system.mjs` holds it (BS-1 one home, BS-2 a role each, BS-3 the three looks) |

**The "feels off" A/B, decided (shots: `prototypes/world-shell/shots/phase2/ab-*.png`, archived: `docs/archive/README.md`).** The hunt screen was rendered at ×2 three ways: A today's flat glass, B a pixel 9-slice drawn in the world's iron ramp (`samples/chrome-ab.css`, `make-frames.mjs`), C a pixel HUD font (Pixelify Sans, OFL). **B wins, with the type of A.**
- **Why B:** a rounded 5 px corner and a smooth hairline are web marks sitting on pixel stone. An iron frame in palette colours, lit from the upper left, makes the HUD part of the world's material. On the phone the 2-art-px HUD frame costs 8 px a widget, not 16.
- **Why not C:** Pixelify Sans at the 14.5 px floor falls between its pixel grid, so stems double and small caps are lost. A pixel face is only crisp at whole multiples of its grid, which fights the type scale and Tyler's one-text-style ruling.
- **Built for the World, not the windows (visual program #5, type; 2026-12-10, see §10):** the World's words are its own pixel type, drawn on the art grid. C's failure was a pixel face at a size the grid does not divide; the World's canvas always copies at a whole scale, so the type is as crisp as the art under it. Windows keep A's type.

## 10. Typography (law)
- **A characterful heading over a readable body (Forged Steel, Tyler approved 2026-10-24; amends the 10-15 one-style rule).** Window titles, section heads, place names (a ground's page) and the one primary's word are `--f-display` (Cinzel, bold, letter-spaced, gold). Body is `--f-ui` (Alegreya Sans) at `--t-micro`/`--t-small`, with `--ink-2` labels and bold `--ink` tabular values; red/green only for cost/gain. Small labels inside a panel (an analyzer's column, a tooltip's "Comes from") stay `--f-label`.
- **Cinzel is for names and heads, never for body text or numbers.** The logo, place names, window titles, section heads and primary buttons; nothing a player reads as a sentence.
- No Inter, no monospace, no pixel font in a window (§9). Floor 14.5 px everywhere, the phone included, and 15.5 px in the new UI's windows in English on screens 900 px high or more (owner 2026-12-26: "some secondary text is quite small"). Size scale `--t-micro 14.5` … `--t-h1 31` (× `--ui-scale`): every `font-size` in `src/styles/` is one of the eight steps (or a clamp between two), a `<small>` is `--t-micro` and a control takes its window's size, never the browser's 12.1 or 13.3 px (`tests/type-tokens.mjs`).
- **The World's words are its own pixel type (visual program #5; `src/data/world/world-type.js`, drawn by `src/render/world-type.js`).** Names, titles, signs, floats, the bleed badge and the hero preview's name are drawn for Hearthrise on the art grid, one glyph pixel to one art pixel, ringed in `--world-plate-line` on all 8 sides like a sprite, in the `--world-plate-*` and `--world-float-*` tokens. Three faces: **plate** (1 px stems, caps 7 rows, x-height 5, descenders 2) for words; **bold** (2 px stems, 7 rows) for a blow's, a heal's and XP's number and the badge; **big** (10 rows) for a heavy blow, never a scaled bold. Always a whole scale: the World's zoom, raised until a line stands 12 CSS px (`typeScale`). A face carries only the letters the World's words use; a text it lacks a letter of keeps `--f-ui` 700/800 with the stroke (`tests/world-type.mjs`).

## 11. Combat feedback and the fatigue budget (decided; `samples/combat.html`)
A hunt runs for hours. Every effect must read on the first hit and still be bearable on the ten-thousandth.
- **Target:** a ground ring under the foe's feet (1 art px, `--world-target`), drawn beneath the sprite; never a box over it. It fades over 300 ms on death.
- **Floats:** one number per event, starting above the name plate and rising 12 art px over 1 s (`FLOAT_MS`), in the World's type (§10). Hit in the bold figures, white; **a heavy blow in the big figures, gold**, a whole type px or more larger through the middle of its 120 ms pop; heal bold green with a "+"; hurt bold red on the hero; XP bold gold; words (an ability, a loot line, "Level 6") in the plate letters. Two floats never touch (owner 2026-12-26): each keeps the place it took until it fades, a new one takes the nearest clear place around its own body, off names and other bodies' health bars, and a word stands a line above the numbers; a heavy blow keeps room for its pop (`src/world/core/plates.js` placeFloats, `tests/world-type.mjs` WT-PLACE).
- **A blow that did no harm is a spark, never a word (Tyler 2026-11-04; `tools/world-art/glance-spark.mjs`).** A miss, a dodge or a blow a barrier took whole: `fx_glance_spark` on a hero (9 art px, bone and torch), `fx_glance_scuff` on a monster (7 art px, bone, so it never reads as a crit), hard pixels, drawn over and not added, 3 frames at 20 fps. It sits at the chest, 0.3 tile toward the attacker, so a full box rings the hero instead of stacking on one pixel, and one shows per unit per 400 ms (`hunt-vfx.js GLANCE_FX`), so never 3 flashes a second under a full box's 4 blows. It is one sign, whatever the armor: a dodge and a plain miss cannot be told apart in 150 ms, and the combat log says which it was. `immune` stays a word, since it tells the player to change something.
- **Hit reaction:** the target's hit clip, in place; where its flinch is not drawn on its facing or one 45° step round (`src/hunt-view/clip-hook.js` CLIP_RULES.reach), a 1-art-px recoil instead. No tint, no flash (§2). The swing's `hit` frame shows at the blow's own instant (its wind-up plays before it), and a clip never plays without its server event (lane/a-hunt-clips 2026-11-10).
- **A hero's melee blow is felt (owner 2026-12-26; `src/hunt-view/melee-hit.js`, `src/render/melee-marks.js`, `tests/fx-settings.mjs` FS-9).** A plain blow draws one hard-pixel arc across the struck body, turned to the swing (a hammer or fist: a ring), gone in 260 ms, with sparks thrown on past the body; an ability keeps its own art and gets the sparks. The struck body gives way 2 art px, 4 from a tank, and is back in 170 ms, its name and bar still; a big body gives 1. The tank's marks are the largest. Never a flash, a shake or a held frame, and Basic Attack Effects, Party Effects, Particles, the opacity sliders and Reduced Motion all reach it.
- **A strong ability lands harder than a small one** (owner 2026-12-26: "slightly more visual impact on powerful abilities"). A hero's ability used every 10 seconds or more breaks one crown of flame, ice, thorn or grit out of the ground where it lands, throws shards off every foe and pushes them 2 px. One a landing, about half a second, never a closed ring (a target's and a danger mark's shape), nothing at Combat Effects Minimal. `src/hunt-view/strong-hit.js`, `src/render/power-marks.js`, FS-10.
- **A number never prints on a sign over a head** (Hunter's Mark: `HEAD_SIGNS`): it starts lower, on its own body, and rises to just under the sign.
- **One facing a clip (2026-12-11):** a swing, cast, skill or flinch takes its facing once, at its event (the blow, or where a blow landed), and keeps it to its last frame; a strike on several foes at once keeps the swing it wound up as. Walks, idles and the knight's guard keep following the foe (`clip-hook.js` H7, `scene.js` S14, SC-35).
- **Death:** the death clip; bar and ring fade over 300 ms; the corpse stays 2.6 s (`CORPSE_MS`) then fades.
- **Loot pop:** the bag hops out **beside** the body in a 3-frame arc, never onto it (today it lands on the corpse and vanishes), and gets a 1-art-px ground mark in `--ink-3`, or its rarity colour from uncommon up. Common loot shows no world text.
- **Rare drop:** a stepped light column in the rarity colour (three bands, no bloom), the item name for 4 s, and a HUD toast (top centre, 4 s, never modal). Legendary and above use the spoils reveal.
- **Names:** your target's plate, elites and bosses, and other players. A bystander monster shows its name on hover only; your own name is hidden in a hunt (your bar is enough).
- **Budget:** at most 3 floats per actor and 8 on screen; at most one light column at a time; at most 6 bags (`BAGS_MAX`); a glance spark for 150 ms, one per unit per 400 ms. **No screen shake on routine hits**: shake is for a boss slam or the hero's knockout only, 2 art px for 150 ms, and off under reduced motion. No full-screen flashes.

## 12. Screens are purpose-built
Each major window has a fantasy object behind it, and its layout comes from that object, not from a card grid: the Bag is a satchel (a paper doll with a body silhouette beside it), the Bestiary an encyclopedia, the Hunt board a map or notice board, the Farm soil plots from the world's tiles, the House rooms in the world's style, the Market a stall ledger. They share tokens, type, the frame, one primary action and the icon rules; they never share the same tile grid.

## 13. Audio
One coherent, realistic set, cut from public-domain recordings (`tools/audio/`, `art/audio-src/`), never a beep or a retro blip: the effects (`src/data/sounds.js`), a sound for each kind of weapon and element, and quiet background sound for each place (`src/data/ambience.js`). Music is a calm track now and then with minutes of rest after it (`src/data/music.js`), never a loop. Everything starts muted, and a muted page fetches no sound. A new hunting ground gets a row there. The viewed hero's own blows are the near ones, and the rest of the party is heard further off; a heavy attack drawn back sounds before it lands. The town's work sounds as each tool lands, from where it is worked, only close by (`src/world/job-cues.js`), and each district adds its own to the town's air. Drips, creaks and picks are single sounds with a rest of no fixed length between them, never a loop. Sound follows the same fatigue budget: a routine hit is the fight's quietest sound, the background sits under it, and a sound heard all hunt has at least three versions.

## 14. Monsters and combat effects (Tyler's brief and approval, 2026-12-25)
Classic fantasy with its feet on the ground, stranger as Levels rise. A creature is remembered for its body, an effect for what it did.

**This look is approved and protected.** Tyler, 2026-12-25, on the 49 monsters of the first ten grounds: "All of it is amazing protect this art style direction!" New work is laid beside those 49 at the same scale and must look like the same hand drew it. A change to the look itself is Tyler's decision. The before and after of all ten grounds: `art/world-src/gen-2026-12-25-icons/review/before-after-grounds-1` to `-3`.

**Copy their quality:** Gray Wolf (a natural creature), Barn Wasp and Barn Spider (small and readable), Turncoat (a person), the Rat King (a boss). Monster Claws (a basic hit), Power Strike and Frost Lance (impact), Fireball.

### The creature
- **One idea, told by the body.** With every detail covered, the outline still names it. Then one mark of its own life: a scar, a limp, a stolen harness, flour on its back. Never two.
- **It doesn't wear its ground.** A wolf in an orchard is a wolf. The ground shows on at most one creature in four.
- **The mix is a ground's, never a creature's.** Levels 1 to 19: about 60% natural, 30% changed (adapted, sick, armored), 10% supernatural. Levels 20 to 59: 45, 35, 20. Level 60 and up: 30, 35, 35. A creature that works never changes to fit the number.
- **No two monsters share a body.** A new color on an old drawing is not a new monster. Leaders least of all: the Bannerman and the Color Sergeant were both tall armored men with a flag, and Tyler read them as twins. Black out a new leader and lay the outline beside every other leader within two grounds.

### Body shapes to reach for
Tyler, 2026-12-25: "explore more variety in boss anatomy and proportions going forward", so that every ground feels "like discovering something genuinely unfamiliar". A ground from the Muster Barrows up has at least two of these, one of them its leader where the leader's note allows. Two arms, two legs and a weapon is the last answer, not the first.

| Shape | What makes it read |
|---|---|
| Spectral creatures | A body with parts missing, never only a pale color |
| Swarms acting as one | One outline made of many, with gaps |
| Mounted enemies | Two heads at two heights |
| Very wide, low creatures | At least half again as wide as tall |
| Mutated animals | A real animal first, then one part gone wrong |
| Possessed objects of the ground | Still the object at rest; it moves the way it was built to |
| Serpents | A long body on the ground with no legs |
| Small, very dangerous people | Below a hero's shoulder, one oversized weapon or load |
| Many heads | The heads apart, so the outline shows each one |
| Parasites | The host and the thing on it are two colors and two shapes |
| Living structures that stay put | Rooted or built in; only its ends move |

The name, the note and the way it fights come first: a shape that needs a new name or a new fight is a proposal, not a redraw. A creature that never moves needs a fight made for it.

### Size (T = 32, a hero 38 tall; `art-budget.js` holds each class)
| Category | Longest side, art px | Beside a hero | Example |
|---|---|---|---|
| Small | 24 to 38 | lower than the hero | Gray Wolf Pup, Barn Wasp |
| Standard | 38 to 46 | about the same mass | Granary Rat, Turncoat |
| Large | 46 to 56 | clearly heavier | Dire Gray, Orchard Boar |
| Elite | its own category and up to 15% more | the same creature and one thing that sets it apart | none yet |
| Miniboss | 60 to 72 | about twice the bulk | the Gnawler, Grayjaw |
| Boss | 88 to 112 | more than twice as tall | the Rat King |
| World Boss | 112 to 128 | about three times as tall | Mossback |

A size changes to say how dangerous it is, never to fit more detail in. Packs stand one to a tile, so a body wider than 46 px overlaps its neighbor: only a creature that comes in ones and twos may be Large.

### Drawing it
- Eight directions, the light from the upper left in all of them. A mirrored view moves the light to the wrong side: mirror only a view whose shading is even, and look at both.
- One dark outline, 1 art px. Feet on the anchor row in every frame of a standing clip. Seen from slightly above.
- Every frame of idle, walk, attack, flinch and death is looked at large. The generator adds puffs, sparks, second tusks and extra legs, and thin tails break when a drawing is shrunk.
- Judged on its own floor, in a pack of eight, at the size players see. On a bright floor a dark body needs `lift` and one pale area (belly, muzzle, blade); on a dark floor the ring rule of §4 holds.

### What an effect is worth
Strength is an effect's size times its brightness on its biggest frame, with a boss's blow at 100 as it was first drawn (3.15 hero bodies, brightness 0.43).

| Effect | Target |
|---|---|
| A monster's hit | about 10: eight land at once |
| A hero's basic attack | 10 to 15 |
| A small heal | about 5 |
| A big heal | about 35 |
| An ability with a cooldown under 10 s | 30 to 45 |
| A critical hit | about 35, and the big gold number |
| 10 to 17 s | 50 to 65 |
| 18 s and up | 70 to 80 |
| A boss's special | up to 100 |

- **Nobody is hidden.** A blow that can land on several heroes covers at most half of a hero's body in any frame (`tests/world-assets.mjs` [combat-fx]). Bright middles are cut open; the weight goes to the edges.
- **Each ability has a picture of its own,** told apart by shape and motion first and color second.

| Kind | Color | Motion |
|---|---|---|
| Physical | steel and white, a little muted gold | short, along the swing |
| Fire | orange | bursts outward |
| Frost | pale blue | shards hang, then drop |
| Arcane | violet | turns in place |
| Nature, poison | dark green | grows from the ground |
| Healing | pale green and gold | rises |
| Shield | blue | circles the hero for as long as it holds |
| A hero's mark on an enemy | bone and one color | sits over the head |
| Interrupt | a gold ring | breaks |
| Danger to heroes | red | on the ground, before the blow |

Red on the ground is danger or the target ring, and nothing else uses it.

### Mistakes made once
- A dark monster on a dark floor (the Ford, the Icehouse, the Slake) lost its outline. `lift` alone washed it out; a lit edge (`rim` in the picks file, `lock.mjs` rimLight) kept the color and met the ring rule of §4.
- A shield drawn as a ring round the hero read as a selection box. It became four small shields.
- Shield Bash in white and blue read as ice.
- A boss's blow with a solid cream burst hid four heroes at once.
- Wheat, briars and apples on a head hid the animal. Move them to the back, or leave them off.
- A wolf with a high shoulder, a sloping back and a short muzzle is a hyena. A curled tail is a pet.
- Words for held or stuck-in things make a second one appear; say what the body does.

### It's done when
1. A person who hasn't seen its name says what it is from the drawing at its real size.
2. It's told apart from every other monster on its ground in a pack fight.
3. Heroes, health bars, marks and warnings stay readable in `node tools/qa/stress-scene.mjs --ground <id>` at 1920x1080, 1366x768 and phone size.
4. `tests/world-assets.mjs`, `tests/strike-lays.mjs` and `tests/pixel-icons.mjs` pass, and its portrait shows the same creature.
