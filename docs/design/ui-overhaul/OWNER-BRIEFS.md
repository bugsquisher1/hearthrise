# UI overhaul: the owner's briefs and rulings (read before any overhaul lane starts)

Owner (Tyler), 2026-12-21: "keep track of all the prompts i gave you to do this. make THE BEST decisions. to create a real studio quality game." This file indexes every brief and ruling that governs building the new interface into the game. Every lane reads all of it before writing code, and self-reviews against all of it before handing back. Where two disagree, the newer dated ruling wins (CLAUDE.md §0).

## 1. The briefs (read in full)

| # | Brief | Where | What it rules |
|---|---|---|---|
| B1 | Independent Judgment and Professional Responsibility | `CLAUDE.md`, top section | Think critically, challenge assumptions (the owner's too), separate verified from assumed, no reflexive agreement, own the completeness of the work. |
| B2 | §11 The game's voice (2026-12-21) | `CLAUDE.md` §11 | Two voices kept apart. Interface text uses standard MMORPG terms in title case, with facts as label and value rows. Personality goes in proper names and lore. No pronouns in labels, never "we", no reassurance and no standing instructions. |
| B3 | The UI/UX overhaul brief | `HEARTHRISE-UI-OVERHAUL.md` (repo root) | The whole vision: handcrafted, distinctive, mature, never a generic AI-made app. Its critique questions are the review rules. |
| B4 | Interface editorial style guide | `docs/design/ui-overhaul/STYLE-GUIDE.md` (branch `claude/project-thread-f5rq57`) | The term list, heading and control rules, row format, number format and glossary of retired wording. |
| B5 | Design review of the prototype | `/mnt/project-files/ui-review/2026-12-21/ui-overhaul-design-review.md` | Verdicts per screen. Cross-screen P0s: no full-screen takeovers, works at 1366, no standing sentences, reward moments are not table rows, the same apparatus for Level 6 and Level 60. |
| B6 | Independent review (the owner's reviewer) | `/mnt/project-files/uploads/hearth/b53d1280-3332-4474-900e-50d49e6b4e7d` | Decision clarity. Work puts amount, time, cost, yield and action together. Party and Return show who leaves first, why and when. Hunt Prep starts from the active rule. Market and reports name owner, period, unit and basis for every value. Example numbers must agree. |
| B7 | Art direction | `docs/ART_DIRECTION.md`, plus `docs/design/ui-overhaul/MATERIALS.md` and `DECISIONS.md` (prototype branch) | Pixel art at whole scales, one palette (hr-world-56-v2), one light, no glow or gradient decoration, materials used for their stated job. |
| B8 | Interface art spend list | `/mnt/project-files/ui-review/2026-12-21/interface-art-spend-list.md` | Drawn frame and portrait art is commissioned separately. No spend without the owner's approval. Until it lands, art is procedural, in swappable slots. |
| B9 | Functional parity | `docs/design/ui-overhaul/PARITY.md` (prototype branch) | What the live game has that the prototype dropped. Keep the live feature unless a ruling cuts it. |
| B10 | Build plan | `docs/design/ui-overhaul/BUILD-PLAN.md` (prototype branch) | Component list, token mapping, risks. Superseded where this file's conventions differ. |

## 2. The rulings (each dated, each binding)

| Date | Ruling |
|---|---|
| 2026-12-21 05:45Z | Windows float over the world. No full-screen takeovers. Sizes are S, M and L, and only a map or a board is L. |
| 2026-12-21 05:45Z | 1366×768 is the smallest screen drawn for. Every window fits at that size. |
| 2026-12-21 | Keep the name **Talents** for the window and its controls ("View Talents"). **The Roads** stays as the system's proper name. |
| 2026-12-21 | **Storage** opens as its own window beside Inventory, never inside it. |
| 2026-12-22 | **Inventory follows the selected hero.** With Inventory open, selecting another hero shows that hero's bag and equipment in the same window, same place, same tab (Storage stays the account's). Character and every per-hero window do the same. Guarded by DP-14 (tests/death-popup.mjs). |
| 2026-12-21 | No he, she, his, her, they or their in any label, heading or button. A hero's name appears only where it tells heroes apart. |
| 2026-12-21 | Never "we" in player-facing text, patch notes or Discord notes. |
| 2026-12-21 | Personality lives in proper names: The Roads, The Weighhouse, The Hearth, places and factions. Controls stay standard: View Talents, Buy / Sell, Return to Town, Entry Requirements. |
| 2026-12-21 | Owner rejects the interface as "conversational, over-explanatory, unnaturally personalized, patronizing ... AI-generated". The quality bar is a professionally designed, distinctive MMORPG the owner would play for thousands of hours. |
| 2026-12-21 06:46Z | Needed as soon as possible, because the current UI is making players quit. Everything is built behind the `?ui=iron` switch and stays off until the owner has played it and said yes. |
| 2026-12-21 06:50Z | "Make THE BEST decisions, to create a real studio quality game." |
| standing | Server-authoritative: the client renders server state and never authors a number (CLAUDE.md §1, §6). A skin changes no server number, intent or RPC. |

## 3. Build conventions (every lane)

The full header is in `src/render/ui-skin.js`. In short:

- **Switch.** `?ui=iron` turns the new interface on for a device and `?ui=off` turns it off. When on, `<html data-ui="iron">` is set and `uiIron(doc)` returns true. With the switch off, the game is exactly today's.
- **CSS.** Every new rule is scoped `:root[data-ui="iron"] …`. Each sheet has marked blocks (`/* ══ IRON · <lane> … ══ */`), and a lane writes only inside its own. `tests/ui-skin.mjs` US-2 goes red on an unscoped rule. Colours come only from the `--m-*` tokens in `tokens.css`, type from the one scale `--t-*` and the faces `--f-*` (tests/type-tokens.mjs; no second scale). Use the materials in `windows.css`: `.m-steel-frame`, `.m-list-well`, `.m-socket`, `.m-btn`, `.m-btn.primary`, `.m-bar`, `.m-parchment`, `.m-rule` and `.mt-*` type.
- **JS.** A renderer that draws differently branches on `uiIron(ctx.doc)` and keeps today's branch untouched until the owner says yes. Keep every live feature (B9).
- **Sizes.** Set the window row's `size` in `src/data/shell-windows.js` to `'s'`, `'m'` or `'l'`. The widths are in `src/shell/iron-sizes.js`: S is 560 (456 under 1600), M is 880 (800), L is the world less its edges. Design every window at 1366×768 and at 1920×1080.
- **Words.** A lane re-words its own surfaces' text tables (`src/data/text/<surface>.js`) to B2 and B4. A changed line needs a read receipt from a fresh reader (`tests/read-receipts.mjs --list`, signed by an agent that did not write it). The Portuguese and Polish rows for a changed key are updated in the same lane.
- **Art.** Images come from `assets/ui/iron/<slot>.png`, one file per slot. A slot with no drawn art yet uses the procedural file. Never stretch art, and use whole art-pixel scales only.
- **Checks.** Run `node tools/guards-for.local.mjs --run`, plus `node tests/ui-skin.mjs`. Screenshot every touched window with the switch on at 1366×768 and 1920×1080 (`tools/qa/local-world.mjs`, `?ui=iron`). Read the screenshots, then answer `docs/QUALITY_CHECKLIST.md` and every brief above in the hand-back.

## 4. Self-review before handing back (answer each, with evidence)

1. Does every heading, label and button pass B2 and B4? List any line that is a sentence, a question, a pronoun or "you".
2. Are facts shown as aligned label and value rows, and does every value have its unit, owner and period (B6)?
3. Is the decision being made the only brass or gold press in the window?
4. Does it fit at 1366×768 with no clipped text, no sideways scroll and no full-screen takeover?
5. Is every live feature still reachable (B9)? List each control the lane moved and where it went.
6. Would a veteran MMORPG player call this professionally designed, and is it recognisably Hearthrise rather than a generic dashboard (B3)? Name the weakest part honestly.
7. With the switch off, is the game byte-for-byte today's (US-2, plus a screenshot)?
