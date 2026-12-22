# Hearth Ironwork: build plan (Phases 7 to 10)

How the approved hybrid (DECISIONS.md) becomes production code. Nothing here starts before Tyler approves the direction (Phase 6). Written 2026-12-20 against `main` at v0.3.34 and the five running UI lanes.

## 0. Ground rules this plan keeps

- The client still only renders server state. No lane here changes a server number, an RPC or a migration. Every lane is Lane B (CLAUDE.md §3.3).
- `src/styles/tokens.css` stays the single source. New colours are declared there only, and every one is a value of `art/world/palette.json` (hr-world-56-v2). All 37 prototype colours in `v2.css` already are.
- One stylesheet per surface. The kit goes into the sheets that own each surface today (`shell.css`, `windows.css`, `hunt.css`, `character.css`, `roads.css`, `work.css`). No new sheet.
- Imports point one way. Markup helpers live in `src/render/` (beside session), so `src/shell/**` and `src/hunt-view/**` may import them. Nothing in `src/render/` imports shell.
- Type stays on the eight `--t-*` steps and the 14.5 px floor. The prototypes' 13 px labels (key chips, menu labels, slot keys) go up to `--t-micro`. The faces do not change: Cinzel, Alegreya Sans and Alegreya Sans SC are already the `--f-*` tokens.
- Every lane passes `plain-words`, `read-receipts` and `window-rules`, answers `docs/QUALITY_CHECKLIST.md`, and lists its green tests with exit codes in a `LANE DONE:` commit. Local check is `node tools/guards-for.local.mjs --run`.
- Gameplay function is kept. Each screen lane carries a "moved to" table in its commit for every control it moves (brief §10).

## 1. Component list

| Component | Prototype source | Target in src/ | Replaces |
|---|---|---|---|
| Palette ramps and role tokens | `v2.css` :root | `src/styles/tokens.css`, new block 9 "Hearth Ironwork" | Charcoal `--bg-*`, `--ink-*`, `--hl`, `--steel`, `--line*` values |
| Window frame (6 art px iron, bronze corner fittings) | `.f-win`, `img/v2-frame.png` | `assets/ui/iron-frame.png` drawn by new `tools/make-ui-iron-art.mjs`, used in `windows.css` `.hs-win` and `app.css` | `assets/ui/steel-frame.png` |
| HUD bracket (5 art px, bronze rivets) | `.f-br`, `img/v2-bracket.png` | `assets/ui/iron-bracket.png`, `shell.css` widget plates | `frame-iron.png`, `steel-frame-thin.png` on HUD panels |
| Thin plate (tips, menus, fold-outs) | `.f-plate`, `img/v2-plate.png` | `assets/ui/iron-plate.png`, `hunt.css` `.hb-tip`, `.hb-drop`, `.hb-buy` | `frame-iron-thin.png` |
| Socket (item, slot, bag pocket) | `.sock`, `img/v2-socket.png` | `assets/ui/iron-socket.png`, `src/render/iron.js` `socket()` | `bar-socket.png`, the inventory pocket wells |
| Iron button and pressed state | `.btn-i`, `img/v2-iron*.png` | `assets/ui/iron-btn*.png`, `shell.css` ONE BUTTON SYSTEM secondary | the steel secondary (`--steel-frame`) |
| Gold primary | `.btn-g` | unchanged `assets/ui/gold-plate.png`, kept the one gold press | nothing |
| Segmented iron switch, one lit state | `.seg` | `shell.css` THE CONTROLS, `src/render/iron.js` `seg()` | `.hh-seg` gold selected state |
| Bars (health, mana, XP, two-tone halves) | `.bar.hp/.mp/.xp` | `src/render/iron.js` `bar()`, `hunt.css` | party panel bars, XP line, `make-hud-bar-art.mjs` bar plate |
| Level shield | `.shield`, `img/v2-shield.png` | `assets/ui/iron-shield.png`, `iron.js` `shield()` | the Level number chips |
| Pip (new, unread) | `.pip`, `img/v2-pip.png` | `assets/ui/iron-pip.png` | gold dots on the launcher |
| Section heading with earth rule | `.sect` | `windows.css` heading rule | `--steel-rule` heading and `steel-diamond.png` |
| Key chip | `.key` | `shell.css` | launcher tooltip key chip |
| Party rows (face, name, Level, health, mana, supplies) | `H-hud.css` `.party`, `.hero` | `src/shell/widgets/party-panel.js`, `hunt.css` `.hp-party` | the boxed party panel and the viewed hero's second health copy |
| Place banner | `.place` | `src/shell/widgets/hunt-topbar.js` | the hunt top bar's boxed band |
| Labelled menu and purse | `.menu`, `.mi`, `.purse` | `src/shell/launcher.js`, `launcher-menu.js`, `shell.css` `.hs-launchers` | icon-only launcher row |
| Action bar (Level, XP line, Food, Drink, moves, Charm, tactics, Leave) | `.ab`, `.slots`, `.tac`, `.leave` | `src/shell/widgets/action-bar.js`, `party-leave.js` | `vitals-hub.js` ring (its health and mana move to the party rows) |
| Chat on the world | `.chat` | `src/shell/windows/chat.js` look only | the chat window's filled plate |
| "This hunt" slip with the written log | `H-hunt.html`, `H-return.html` | `src/shell/windows/hunt-summary.js`, `src/hunt-view/hunt-report.js` | the summary window's tables |
| Return card | `H-return.html` | `src/shell/windows/away.js`, `src/shell/away-recap.js` | "While you were away" modal |
| Inventory | `H-inventory*.html` | `src/shell/windows/inventory/*`, `item-tip.js` | current bag and doll chrome |
| Hero window | `H-hero.html` | `src/shell/windows/character/*`, `character.css` | Character sheet chrome |
| Roads (talents) | `H-talents.html` | `src/shell/windows/talents.js`, `talents/`, `roads.css` | talents chrome |
| Work | `H-work.html` | `src/shell/windows/work.js`, `work-jobs.js`, `work.css` | Work window chrome |
| Hunting grounds map | `H-map.html` | `src/shell/windows/hunts.js`, `src/shell/hunt-list.js` | Hunts list window |
| Party window | `H-party.html` | `src/shell/windows/party.js`, `party-roster.js` | Party window chrome |

Cut, per DECISIONS.md: the minimap (none exists in src today, so nothing to remove), C's rail and frame, the equipment strip, B's leather column and ribbons, and permanent instruction text on the HUD.

## 2. Token changes

All in a new block 9 at the end of `tokens.css`, on `:root, body[data-theme="hearthlight"]`, so it wins without reordering older blocks. Each value is a palette entry.

| Token | Now | New | Palette name |
|---|---|---|---|
| `--bg-0` | #0a0b0e | #0b0a0c | void |
| `--bg-1` | #101217 | #17141a | body |
| `--bg-2` | #1a1d23 | #231d1f | raised |
| `--bg-3` | #252931 | #2f2723 | hover |
| `--ink` | #e9e7e2 | #e6dcbc | bone 1 |
| `--ink-2` | #b8bcc4 | #c9bfa0 | bone 0 |
| `--ink-3` | #979da7 | #8a867d | stone |
| `--gold` | #c9a24a | #e8c547 | gold (one primary, chased numbers) |
| `--gold-3` | #b8893e | #a8743a | bronze 2 |
| `--red` | #dc5f4c | #c23a2a | blood 1 |
| `--green` | #7f9a4f | #73944c | leaf |
| `--steel` | #7a8791 | #6e727a | iron 2 |
| `--hl` | #d6e0f0 | #e6dcbc | bone 1 (the lit lip) |
| `--bg-card` | gradient | #231d1f | raised, flat (no gradient, §10) |

Added: `--iron-0..3` (#2c2e33, #4a4d54, #6e727a, #969aa1), `--bronze-0..3` (#4a2e18, #7a4f26, #a8743a, #cfa25c), `--earth-2` (#553a26, the rule), `--stone-2` (#6a6865, disabled only), `--frost-0` (#4fa8e8, mana), `--water-1` (#2b4a6a, mana low half), `--blood-0` (#8e1f1f), `--torch-0` (#f2a03a, low supply warning), `--select` (= `--bronze-2`, the one lit state of a switch or tab), `--title` (= `--ink`, window titles are bone).

Changed meaning: `--role-action` stays gold but gold now means only the primary press and chased numbers. A picked tab, a lit tactic and the viewed hero use `--select`. `--line`, `--line-soft`, `--steel-rule`, `--steel-edge` and `--steel-sep` become `color-mix` of `--earth-2` and `--iron-1` over `--bg-1`, so no new literal is born.

Contrast measured on the prototype values: stone on void is 5.4:1, on raised 4.6:1, on hover 4.0:1. So stone text never sits on `--bg-3`, and `--stone-2` (2.6 to 3.6:1) is for disabled marks only. Blood 1 is 3.1 to 3.7:1, so red is for bars and marks, and a danger sentence uses `--ink` with a red mark.

Device pixel: `--art-px` gains a scale. A new `--art-scale` (2 default, 3 on a screen 2400 CSS px wide or more) replaces the fixed 2 in `max(1, round(down, var(--art-scale) * var(--dpr))) / var(--dpr)`. `src/render/device-px.js` writes `--art-scale` beside `--dpr` from the window width it already listens to, so no new `@media` spelling is needed and `tests/breakpoints.json` stays frozen. Type follows with a `--ui-room` multiplier (1, or 1.5 at the same width) folded into the eight `--t-*` steps next to `--ui-scale`.

Removed in Phase 10: the `midnight` and `iron` palette blocks (no JS sets `data-theme-palette` today, the token lane confirms and deletes them), the Cozy Day block's dead shadows, and the steel art once no rule reads it.

## 3. Lanes in order

Every lane branches from current `next`. Sizes target one sitting each. "Waits for" means merged into `next` first, because both touch the same files.

### Phase 7: Foundation (serial, these five files are shared by everything)

| # | Lane | Touches | Tests added or changed | Waits for |
|---|---|---|---|---|
| F1 | `lane/iron-tokens` | `tokens.css` block 9, `src/render/device-px.js` (`--art-scale`, `--ui-room`) | new `tests/ui-palette.mjs` (every literal in the hearthlight blocks is a palette value, `--selftest`), `device-px.mjs` (3 device px an art px at 2560, DPR 1.25 and 1.5 still whole), `type-tokens.mjs` (steps scale with `--ui-room`), `token-single-source.mjs`, `css-literal-ratchet.mjs` (only shrinks) | inventory-redesign, item-tip-uses, chat-redesign (all add to `tokens.css`) |
| F2 | `lane/iron-art` | new `tools/make-ui-iron-art.mjs` and `assets/ui/iron-*.png` (frame, bracket, plate, socket, button and pressed, shield, pip) | the tool's own `--check` and `--selftest` registered by `// ci-step:` and `node tests/ci-shape.mjs --write`, `tests/world-assets.mjs` palette read on the new PNGs | F1 |
| F3 | `lane/iron-frames` | `windows.css` `.hs-win` frame and title band, `app.css` frames, `hunt.css` tip, drop and buy plates, `shell.css` widget plates | `device-px.mjs` frame widths (6 and 5 art px), `alpha-windows-frame.mjs` header and fit, `window-rules.mjs` baseline re-written with the reason | F2, one-window (`alpha-windows-frame.mjs`, `window-manager.js`) |
| F4 | `lane/iron-controls` | `src/render/iron.js` (`socket`, `seg`, `bar`, `shield`, `pip`), `shell.css` ONE BUTTON SYSTEM and THE CONTROLS, section heading in `windows.css` | new `tests/iron-kit.mjs` (pure: each helper's markup, one lit state in a switch, bar widths from the server value only), `button-system.mjs` (one gold press, iron secondary), `dead-css.mjs`, `layering.mjs` | F3 |

F1 to F4 change how every screen looks at once, so the visual gate runs on the assembled set after F4: Hunt, Inventory and Combat at 1440x900 and 922x423, screenshots read.

### Phase 8: Production migration (one lane per screen, parallel where files differ)

| # | Lane | Touches | Tests | Waits for |
|---|---|---|---|---|
| S1 | `lane/hud-party-bar` | `widgets/party-panel.js`, `widgets/action-bar.js`, `widgets/vitals-hub.js` (removed), `widgets/party-leave.js`, `hunt.css` | `hunt-screen.mjs`, `hunt-screen-pure.mjs`, `hud-reachable.mjs`, `hud-layout-display-only.mjs`, `phone-touch.mjs`, a new case that the viewed hero's health shows once | F4, chat-redesign (`hunt.css`, `hud-reachable.mjs`) |
| S2 | `lane/hud-top` | `widgets/hunt-topbar.js`, `launcher.js`, `launcher-menu.js`, `shell.css` `.hs-launchers`, chat look in `chat.js` | `top-bar.mjs`, `window-doors.mjs`, `window-focus.mjs`, `hud-reachable.mjs` | S1 (both edit `hud-reachable.mjs`) |
| S3 | `lane/this-hunt-slip` | `windows/hunt-summary.js`, `hunt-summary-lines.js`, `hunt-view/hunt-report.js`, `summary.css` | `alpha-windows-hunts.mjs`, a case that the slip opens itself on return and its one action works with the hunt viewed and with the browser closed | F4 |
| S4 | `lane/return-card` | `windows/away.js`, `away-recap.js`, `away-party.js`, `notice.css` | `alpha-windows-return.mjs` | S3 (shared summary model) |
| S5 | `lane/inventory-iron` | `windows/inventory/*`, `item-tip.js`, `windows.css` bag rules | `alpha-windows-inventory.mjs`, `alpha-windows-pure.mjs`, `alpha-windows-storage.mjs`, `piece-client.mjs` | F4, inventory-redesign, item-tip-uses, upgrade-compare |
| S6 | `lane/hero-iron` | `windows/character/*`, `character.css` | `character-window.mjs` (dyes stay palette) | F4 |
| S7 | `lane/roads-iron` | `windows/talents.js`, `windows/talents/`, `roads.css`, `src/render/roads-layout.js` | `roads-window.mjs` | F4 |
| S8 | `lane/work-iron` | `windows/work.js`, `work-jobs.js`, `work-why.js`, `work.css` | `alpha-windows-work.mjs` | F4 |
| S9 | `lane/map-iron` | `windows/hunts.js`, `hunt-list.js`, `hunt-detail.js` | `alpha-windows-hunts.mjs` | S3 (same test file), one-window (Hunts pairing rule AW-94) |
| S10 | `lane/party-iron` | `windows/party.js`, `party-roster.js`, `party-guide.js` | `party-ui.mjs`, `party-flow.mjs` | S1 |
| S11 to S14 | `lane/town-iron-1..4` | the kit only, no layout redesign, four windows a lane: shop, market, storage, tally / farm, house, hearth, tower / wiki, honor, friends, clan / settings, account, report, credits | each window's own test (`market-window`, `tower-window`, `wiki-window` and so on) | F4, S5 for storage |

S3, S5, S6, S7 and S8 touch different files and can run together (about six lanes, CLAUDE.md §3.1). S1 and S2 are serial. Each screen lane is done only after its own screenshots at 1366x768, 1920x1080 and 922x423 are read by someone other than its author.

### Phase 9: Validation (one lane, `lane/iron-validate`)

The assembled set, played as a new account through `node tools/qa/local-world.mjs` and as a settled hero. Visual gate on every migrated screen at all sizes in section 4. `window-rules.mjs` whole, `device-px.mjs` at 100 to 175 %, `hud-reachable.mjs`, `phone-touch.mjs`. Frame rate with four heroes in combat through `tools/qa/pane-probe.js`, no worse than v0.3.34. The brief §8 states (empty and full bag, long names, Level 1 and high Level, locked content, loading, error, disabled) each get one screenshot. The art-director reads them, the designer re-reads the new-player path.

### Phase 10: Polish (one lane, `lane/iron-polish`)

Fix what Phase 9 found. Retire `tools/make-ui-steel-art.mjs` and `assets/ui/steel-*.png`, the old palette blocks and any rule `dead-css.mjs` now finds. Re-record `css-literal-ratchet` and `token-single-source` downward. Update `docs/ART_DIRECTION.md` §9 and §10 and `docs/DESIGN_STANDARDS.md` to the system as built, so later agents extend it without drift.

## 4. Responsive plan

| Screen | CSS width | DPR | Art px (device) | HUD | Windows |
|---|---|---|---|---|---|
| 1366x768 | 1366 | 1 | 2 | 300 px party rows, 56 px slots, Leave moves into Menu, menu labels stay | dock right, one at a time, beside pairs stay (one-window) |
| 1920x1080 | 1920 | 1 | 2 | prototype as drawn, 340 px party rows, 76 px slots | dock right |
| 2560x1440 | 2560 | 1 | 3 | everything ×1.5 through `--art-scale` 3 and `--ui-room` 1.5 | same layout, frames 18 device px |
| 1920 at 125 % | 1536 | 1.25 | 2 (1.6 CSS px) | the 1920 layout, frames whole | dock right |
| 1920 at 150 % | 1280 | 1.5 | 3 (2 CSS px) | the 1366 layout (width under 1500), frames whole | dock right, HUD fold at 1280 as today |
| 2560 at 150 % | 1706 | 1.5 | 3 | the 1920 layout | dock right |
| Ultrawide 3440x1440 | 3440 | 1 | 3 | party left and action bar centred stay at ×1.5, the world fills the middle, no stretch | the dock keeps its 60 % cap, measured from the right edge |
| Phone 922x423 landscape | 922 | 2 to 3 | 2 CSS px | party rows fold to faces and one health line, action bar keeps moves and Food and Drink, tactics move to the Party sheet | every window is a slide-out sheet, `min(400px, 48vw)`, one at a time |

The layout choice between the 1366 and 1920 forms reads the window width in JS (the `--hud-fold-below` pattern in `shell.js`), so the only `@media` in play stays the frozen mobile query. Icons stay at `--icon-1` and `--icon-2`, whole multiples of 32 art px. The world renderer's own pixel type and zoom are not touched by this plan.

## 5. Risks and what needs Tyler

Risks:
- Shared files. `tokens.css`, `windows.css`, `hunt.css` and `shell.css` are edited by three of the five running lanes. F1 waits for them, and each later lane rebases on `next` before it starts.
- Every screen changes at once after F4. The visual gate on the assembled set after F4 is the stop point, and F3 and F4 are small enough to revert alone.
- Removing `vitals-hub.js` moves the viewed hero's health and mana to the party rows. S1's test proves each value still renders from the envelope and nothing reads a prediction.
- `window-rules` density baselines will move on every screen. Each lane re-writes only its own windows' rows, with the reason in the commit.
- 2560 at ×1.5 and the phone fold are untested on real content until S1. If a window will not fit at 1366 after the frames grow, the frame drops to 5 art px there, never a non-integer scale.
- Bone titles and bronze lower the gold's share of the screen. Read receipts and the play gate must confirm the one gold press still reads as the next step.

Needs Tyler (approvals only):
1. Phase 6 approval of the hybrid direction, which starts F1.
2. CLAUDE.md §7 says "UI is Charcoal & Gold only". The approved direction is iron, bronze and bone with gold for the primary. The rule text needs his OK to change.
3. The two overrules already named in DECISIONS.md: bronze corner fittings (ART_DIRECTION §9) and bone titles (§10).
4. Retiring the Midnight and Iron theme palette options and the Forged Steel skin he approved on 2026-10-24.
5. Removing the vitals ring from the action bar, a visible change to a control players use.
