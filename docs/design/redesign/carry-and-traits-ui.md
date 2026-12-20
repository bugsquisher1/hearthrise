# Carry over and the Book's Traits page: build sheet

Designer's spec for lane/carry-rank, 2026-12-19. Two screens: Carry over (Inventory) and Traits (Book). Words follow `docs/DESIGN_STANDARDS.md` section 3 as it stands on `origin/lane/declutter` (one headline, one next step, no telegraph, controls say one word). Every class, token, type step and breakpoint below already exists unless it is listed under "New CSS".

Mocks (static, built from the repo's own data and the game's real stylesheets; not in the repo):
`C:\Users\tyler\AppData\Local\Temp\claude\s\542419983311\scratchpad\mock\carry-over.html` (`?state=ready|armed|short|gold|loading|empty|done`, `&lang=pt`) and `...\mock\traits.html` (`?slot=boots&rank=3&open=carry_over`). Screenshots sit beside them. The builder is `...\scratchpad\build-mock.mjs`.

## 1. Carry over

### 1.1 What changes

Today the panel is a block inside the slot line, about 370 px wide under the bag grid, with a telegraph line and one button a row. It becomes **a page of the Inventory window**: the window's body is replaced, the head shows Back and reads "Inventory › Carry over". The whole window width goes to one job.

The page reads top to bottom as: one headline, the move (old piece, new piece, the Trait as it will be), the pieces to choose from, the price and the one press.

Entry is unchanged: `Carry over` on a free Rare's row in the slot line (`data-hs-act="carry-piece"`).

### 1.2 DOM

Built once inside `.hw-inv`, as its last child. `.hw-inv` gets `is-carry` while `sc.carry` is set; everything else in it is hidden by CSS.

```html
<div class="hw-co">
  <div class="hw-co-scroll">
    <p class="hw-co-lead"><span><!-- headline --></span>
      <button type="button" class="hs-goto" data-hs-goto="…">How it works</button></p>

    <div class="hw-co-stage">            <!-- + is-done after the carry -->
      <div class="hw-co-card is-old">
        <span class="hw-ico"><!-- itemIconHtml(piece) --></span>
        <b>Iron Sword</b><small>Item Level 20</small><small class="hw-co-tag">Destroyed</small>
      </div>
      <span class="hw-co-arrow" aria-hidden="true"></span>
      <div class="hw-co-card is-new">    <!-- is-none while loading or with no target: an empty well, no words -->
        <span class="hw-ico"><!-- itemIconHtml of the base, drawn as a Rare --></span>
        <b>Rune Sword</b><small>Item Level 80</small><small class="hw-co-tag">From your bag</small>
      </div>
      <!-- one block a Trait, from the quote's traits [{id, rank}] -->
      <div class="hw-co-trait" role="status" aria-live="polite">
        <p class="hw-co-trait-head">
          <span class="hw-pips" role="img" aria-label="Rank 3 of 3, up from rank 1"><i class="is-on"></i><i class="is-on is-new"></i><i class="is-on is-new"></i></span>
          <span>Soft Scale</span>
          <span class="hw-co-ranks"><s>I</s><i aria-hidden="true">→</i><b>III</b></span>   <!-- same rank: only <b class="is-same">I</b> -->
        </p>
        <p class="hw-co-rule">+3.5% damage vs targets weak to your attack</p>
        <p class="hw-co-up">Up from +1.5%.</p>      <!-- same rank under III: class is-hint, "Rank II needs Item Level 40 or higher." -->
      </div>
    </div>

    <h3 class="hw-hd-h hw-co-h" id="co-onto">Carry onto</h3>
    <ul class="hw-fits hw-co-list" role="radiogroup" aria-labelledby="co-onto">
      <li class="hw-fit" role="radio" aria-checked="true" tabindex="0" data-base="rune_sword" data-hs-act="carry-pick">
        <span class="hw-ico"><!-- itemIconHtml(base) --></span>
        <span class="hw-fit-name"><b>Rune Sword</b><small class="hw-fit-delta">Item Level 80</small><small class="hw-fit-need"><!-- Short of parts | Not enough gold | '' --></small></span>
        <span class="hw-co-rank is-up"><span class="hw-pips" aria-hidden="true">…</span><b>III</b></span>
      </li>
    </ul>
    <details class="hw-co-cant"><summary>1 piece can't take it</summary>
      <ul class="hw-fits"><li class="hw-fit">icon, <b>Bronze Sword</b>, <small class="hw-fit-delta">Lower tier than Iron Sword</small></li></ul>
    </details>
  </div>

  <div class="hw-co-foot">
    <p class="hw-why" role="status" aria-live="polite"></p>     <!-- + is-ask for the confirm -->
    <dl class="mf-facts hw-co-costs">
      <div class="mf-fact"><dt>Parts</dt><dd>6 from Mosslight Glade (you have 9)</dd></div>   <!-- one a ground; is-short when have < need -->
      <div class="mf-fact"><dt>Work</dt><dd>1 h (8 h 40 m left today)</dd></div>
    </dl>
    <button type="button" class="hh-tool is-primary" data-hs-act="carry-to">Carry over · 35,452 gp</button>
  </div>
</div>
```

Window head: `renderInventory.inner = (ctx) => sc.carry ? 'carry-back' : null` shows the head's Back; `renderInventory.title` returns `t('bag.carry')` while the page is up, so the head and the dialog's `aria-label` read "Carry over" (`window-head.js paintHead`). The crumb "Inventory › " is not drawn for an inner page today; add it or leave the title alone. Either is fine.

### 1.3 Rules of the page

- **Order of the rows.** Rows that may go first, then rows short of parts or gold, each group by rank after the move (high first), then Item Level (high first), then fee (low first). Rows the server refused for a reason the player can't fix here (`lower_tier`, already a Trait, any other `q.ok === false` that is not `short_parts`) go in the closed `details`, never in the list.
- **The pick.** The first row is picked when the answer lands. One target: the list and its head are hidden, the stage alone shows it. Picking a row repaints the stage and the foot only.
- **Gold is said once**, on the button. Rows carry no price: the pick shows it. Parts and Work are the two lines beside the button.
- **Why line, one sentence at a time**, in `carryOffWhy`'s order (the function stays, judged on the picked row): slot line's lock, loading, the server's refusal for the whole ask or the piece, the row's own (parts), the day's carries, Work, gold. With a why, the button is disabled (flat slab) and the sentence stands on the line above it.
- **Confirm.** Two presses, the house rule for burned gold (`armed-ask.js`, 30 s). First press: the why line turns red and bold with the ask, the button reads `controls.sure`. Second press sends. Picking another row, Back or the 30 s drops the ask. No modal.
- **Done.** On the ok answer the page stays. Headline changes, the stage gets `is-done` (one card, the new piece; the gained pips pop in, 240 ms, none under reduced motion), list and costs go, the one press is `Equip` (`controls.equip`, the existing `wear-piece` intent on the new piece; off with its own why while hunting). Back returns to the bag with the slot line open on the piece. System chat gets one line (sound rule: any chime here must also say it in System chat).
- **Loading.** Old card and the Trait at its current rank show at once from the client's piece; new card is `is-none`; why line "Reading the price…"; button "Carry over", disabled.
- **Empty** (no target at all, or only refused ones): headline says so, stage shows old card, empty well and one help sentence. No button. If refused rows exist, the `details` still shows under the stage.
- **Very Rare.** One `.hw-co-trait` block a Trait, one Parts line a ground, row rank column shows each Trait's numeral joined by ", " with the pips of the highest.
- **Piece gone** (sold, worn, carried by another hero): `sc.carry = null`, page closes, as today.

### 1.4 Strings

New keys in `src/data/text/bag.js`. `{traits}` is Trait names joined with "and", `{ground}` in `co_short_parts` is a link.

| Key | English |
|---|---|
| `co_lead` | Move {traits} onto another piece. |
| `co_lead_none` | You have no piece to move {traits} onto. |
| `co_lead_done` | Your {base} now has {traits}. (`{traits}` with ranks: "Soft Scale III") |
| `co_none_help` | Any plain piece for the same slot works if it's the same tier or higher. It can be in your bag or Storage. |
| `co_book` | How it works |
| `co_old` | Destroyed |
| `co_from_bag` | From your bag |
| `co_from_storage` | From Storage |
| `co_up` | Up from {was}. (`{was}`: "+1.5%") |
| `co_next` | Rank {rank} needs Item Level {level} or higher. |
| `co_rank_aria` | Rank {rank} of 3 |
| `co_rank_up_aria` | Rank {rank} of 3, up from rank {from} |
| `co_onto` | Carry onto |
| `co_row_parts` | Short of parts |
| `co_row_gold` | Not enough gold |
| `co_cant` | one: 1 piece can't take it / other: {count} pieces can't take it |
| `co_cant_lower` | Lower tier than {name} |
| `co_l_parts` | Parts |
| `co_v_parts` | {need} from {ground} (you have {have}) |
| `co_l_work` | Work |
| `co_v_work` | {need} ({left} left today) |
| `co_pay` | Carry over · {gold} (same shape as `sinks.reroll_for`) |
| `co_ask` | This destroys your {name}. Press again to carry over. |
| `co_short_parts` | You need {more} more parts. They drop in {ground}. |
| `co_short_gold` | You need {more} more gp. |
| `co_no_work` | Your hero has no Work left today. |
| `co_chat` | Carried {traits} over to {base}. |

Kept: `bag.carry` (entry button, page title, loading button), `bag.carry_asking`, `bag.carrying`, `bag.carried` (the slot line's answer after Back), `item.piece_item_level`, `controls.sure`, `controls.equip`, `controls.back`, `refusalWords()` for every other server code. Two of those read as telegraph and should be rewritten while here: `work_cap` "No job time left today · Resets 00:00 UTC" (use `co_no_work` on this page) and `lower_tier` "Lower tier than the piece" (use `co_cant_lower`).

Row for a screen reader: the `li`'s `aria-label` is "{name}, Item Level {level}, {trait} {rank}" plus the row's short word when it has one. Pips inside rows are `aria-hidden`.

### 1.5 Data the page needs

From the quote, per target: `il`, `fee`, `parts[{ground, need, have}]`, `traits[{id, rank}]` (after the move), `bag`, `storage`, `ok`/`error`/`short`. From the answer: `work`, `day`, `pieceWhy`, `off`/`why`.

One new pure reader in `src/render/source-names.js`: `traitGain(id, rank)`, the first signed percent in `traitRule(id, rank)` (`/[+−-]\d+(?:[.,]\d+)?\s?%/`), for "Up from +1.5%." Null leaves the line out.

`co_next` needs the Item Level each rank starts at (40, 80). Put it in `GEAR_STEPS.carryOver` beside the server's rule so the page and the Book read one row.

### 1.6 Keys, focus, reader

- Opening the page moves focus to the picked row. Rows are one tab stop (roving `tabindex`); Up and Down move the pick, Home and End jump. Enter or Space on a row picks it and moves focus to the button.
- Tab order: Back, list, the `details` summary, a link in the why line when there is one, the button, "How it works".
- The Trait blocks are `role="status" aria-live="polite"`, so a new pick reads "Soft Scale, rank 3 of 3, up from rank 1, +3.5% damage…". The why line is the second live region.
- Escape and Back close the page and put focus on the row's `Carry over` button in the slot line.
- Done: focus goes to `Equip`; the headline is `role="status"`.
- Every press is at least 44 px tall on a phone (rows 44, button 44, summary 36 desktop).

### 1.7 Phone landscape (922x423)

The sheet is `min(400px, 48vw)` wide and scrolls as one, as the Inventory already does there. Same DOM. The foot is sticky at the sheet's foot with the window's floor behind it, so the price and the press never leave the screen; the list scrolls under it and a newly picked row is scrolled into view (`block: 'nearest'`). Stage icons drop to `--icon-1`. Long names wrap inside their card (`overflow-wrap: anywhere`); a 30% longer language wraps the why line to two lines and the button keeps its own row end (checked in Portuguese in the mock).

### 1.8 Links

- "How it works" opens the Book on Traits with the Carry over fold open: `targetOf({ kind: 'book', tab: 'traits', find: 'carry_over' })` → `{ win: 'wiki', tab: 'traits', find: 'carry_over' }` (new kind in `goto.js`; the wiki sets its tab from the target and opens a found `details`).
- `{ground}` in `co_short_parts` is `linkHtml(huntName(ground), targetOf({ kind: 'hunt', hunt }))`.

### 1.9 Delete

- `carryLineHtml()` out of `slotLineHtml()`; `patchCarry`'s inline rows, its `scrollIntoView` block and `data-shown`; `carrySubWords` and `tests/carry-over-client.mjs` CC-4, which pins its telegraph (rewrite CC-4 to the row order and the one why).
- Keys: `carry_head`, `carry_destroys`, `carry_moves`, `carry_work`, `carry_to`, `carry_needs`, `carry_parts`, `carry_short`, `carry_none`, `carry_ask`, `carry_sure`.
- CSS: `.hw-carry-to` in the two shared selectors, `.hw-carry` in the block rule. Keep `.hw-carry-head` and `.hw-carry-sub`: the reroll panel and the party guide still wear them.

## 2. The Book: Traits

### 2.1 Layout

A sixth tab, `traits`, between Hunting grounds and Formulas. Top to bottom:

1. One line: what a Trait is.
2. Two folds, closed: Carry over, Reroll. Each summary is the short answer by itself.
3. The tools, sticky on desktop: gear slot chips, then the rank shown (I, II, III) with one sentence on where that rank comes from, then the column heads.
4. The Traits that can be found, grouped by slot under a section head, each group ordered by its ground's Level. A slot with none has no group in All.
5. One closed fold at the end: the Traits that don't drop yet.

The rank control repaints every row's sentence with that rank's number, so "what does rank III give" is one press for all 56. Pips on a row show the highest rank it **drops** at on its ground; the sentence beside the rank control says Carry over can take it higher.

```html
<section class="wk-sec" data-wk-sec="traits"><h3 class="hw-hd-h wk-sec-h">Traits</h3>
  <p class="wk-text wk-trait-lead">…</p>
  <details class="wk-fold" data-wk-id="carry_over" data-hs-find="carry_over"><summary>…</summary><p class="wk-text">…</p>…</details>
  <details class="wk-fold" data-wk-id="reroll" data-hs-find="reroll"><summary>…</summary><p class="wk-text">…</p>…</details>

  <div class="wk-trait-tools">
    <div class="hw-cats wk-trait-slots" role="group" aria-label="Gear slot">
      <button type="button" class="hw-cat" data-hs-act="wk-slot" data-slot="all" aria-pressed="true">All</button>
      <!-- weapon, shield, helmet, body, pants, boots, gloves, belt, cape, necklace, ring, earrings -->
    </div>
    <div class="wk-trait-rank">
      <span class="hh-segs" role="group" aria-label="Show rank">
        <button type="button" class="hh-seg" data-hs-act="wk-rank" data-rank="1" aria-pressed="true">Rank I</button>…</span>
      <p class="wk-trait-say" role="status" aria-live="polite">Rank I drops on every hunting ground.</p>
    </div>
    <p class="wk-trait-cols" aria-hidden="true"><span>Trait</span><span>Drops in</span><span>Drops up to</span></p>
  </div>

  <section class="wk-trait-group" data-slot="weapon"><h4 class="hw-hd-h wk-trait-h">Weapon</h4>
    <article class="wk-page wk-trait" data-wk-sec="traits" data-wk-id="soft_scale" data-slot="weapon">
      <h4 class="wk-trait-name">Soft Scale</h4>
      <p class="wk-trait-rule">+1.5% damage vs targets weak to your attack</p>
      <p class="wk-trait-home"><!-- linkHtml(ground, targetOf({kind:'hunt', hunt})) --><small>Levels 16–31</small></p>
      <span class="hw-pips" role="img" aria-label="Drops up to rank 1"><i class="is-on"></i><i></i><i></i></span>
      <p class="wk-trait-fixed">Always on Sower's Apron at rank II.</p>   <!-- only with fixedOn -->
    </article>
  </section>
  <!-- a slot's group with nothing findable is drawn only when that slot is picked: -->
  <section class="wk-trait-group" data-slot="ring" hidden><h4 class="hw-hd-h wk-trait-h">Ring</h4><p class="wk-text wk-trait-none">No Traits drop for this slot yet.</p></section>

  <details class="wk-fold wk-trait-later"><summary>16 Traits don't drop yet</summary>
    <p class="wk-text">…</p>
    <article class="wk-page wk-trait is-later" …>name, rule, <p class="wk-trait-home"><span>Doesn't drop yet</span></p>, no pips, no ground, no link</article>
  </details>
</section>
```

### 2.2 Rules

- **Findable** = the Trait is in `groundTraits(hunt)` of its home (the roller's own rule), or a named piece that players can get today always carries it. Everything else is in the closed fold, drawn dim, **with no ground name and no link**, so nothing sends a player hunting for it. The fold's count follows the slot filter and the fold hides at 0.
- **Only on a named piece** (does not drop, but `fixedOn` an obtainable item, today Captain's Due on the Barrow-King's Mantle): in the main list, home column "Only on {item}" with "Rank {rank}" under it, pips at that rank.
- **Drops and also fixed:** the home column as usual, plus the `wk-trait-fixed` line. One item or two by name; more as a count.
- **Search** is the Book's own (`patchWiki`): each Trait is a `.wk-page`, so the box finds it by name, sentence, ground or slot from any tab. While a query stands the slot filter is ignored, group heads with no hit hide, and the later fold opens when a hit is inside it. The two explanation folds are matched as pages and opened on a hit.
- **Rank control** rewrites `.wk-trait-rule` from `traitRule(id, rank)` and clears the row's `data-wk-find`. It does not filter.
- State lives in the Book's scratch (`sc.slot = 'all'`, `sc.rank = 1`) and resets with the tab as the query does.
- Model: `traitPages()` in `src/shell/wiki-model.js` → `[{ id, name, slot, home: { hunt, name, band, maxRank } | null, fixed: [{ item, rank }], findable }]`. No screen file reads `TRAITS`.

### 2.3 Strings

New keys in `src/data/text/wiki.js` (late pack). Slot words are the doll's own (`satchel.weapon`, `satchel.offhand`, `satchel.legs`, …). `{level}`, `{il}` come from `GEAR_STEPS.rankFrom` and the carry rule's Item Levels.

| Key | English |
|---|---|
| `tab_traits` | Traits |
| `trait_lead` | A Trait is a bonus on a Rare piece. It has three ranks, and a higher rank gives more. |
| `carry_sum` | Carry over moves a Trait onto better gear |
| `carry_p1` | In your Inventory, press Carry over on a Rare you aren't wearing. Then pick a plain piece for the same slot from your bag or Storage. It has to be the same tier or higher. |
| `carry_p2` | The Trait moves to the new piece, and the old piece is destroyed. |
| `carry_p3` | The Trait grows to the rank the new piece can hold. That's rank II on Item Level {il2} or higher, and rank III on Item Level {il3} or higher. It never loses a rank. |
| `carry_p4` | You pay gold, parts from the Trait's hunting ground and 1 hour of your hero's Work. A higher rank costs more. You see the whole price before you pay, and nothing is random. |
| `reroll_sum` | Reroll swaps a Trait for another one |
| `reroll_p1` | In your Inventory, press Reroll Trait on a Rare. You pay gold and see two other Traits for the same slot, at the same rank. |
| `reroll_p2` | Take one of them or keep yours. The gold is spent either way. |
| `trait_slots` | Gear slot (aria) |
| `trait_all` | All |
| `trait_rank` | Rank {rank} |
| `trait_rank_show` | Show rank (aria) |
| `trait_rank_1` | Rank I drops on every hunting ground. |
| `trait_rank_2` | Rank II drops on grounds from Level {level}. Carry over also gives it on Item Level {il} or higher. |
| `trait_rank_3` | Rank III drops on grounds from Level {level}. Carry over also gives it on Item Level {il} or higher. |
| `trait_col_name` / `trait_col_home` / `trait_col_rank` | Trait / Drops in / Drops up to |
| `trait_pips` | Drops up to rank {rank} (aria) |
| `trait_only` | Only on {item} |
| `trait_only_rank` | Rank {rank} |
| `trait_fixed_one` | Always on {item} at rank {rank}. |
| `trait_fixed_two` | Always on {a} at rank {ra} and on {b} at rank {rb}. |
| `trait_fixed_many` | Always on {count} named pieces. |
| `trait_none_slot` | No Traits drop for this slot yet. |
| `trait_later` | one: 1 Trait doesn't drop yet / other: {count} Traits don't drop yet |
| `trait_later_note` | Nothing drops these yet, so don't go hunting for them. They're here so you know what's coming. |
| `trait_no_drop` | Doesn't drop yet |

Kept: `wiki.band` for "Levels 16–31".

### 2.4 Keys, focus, reader

- Chips and the rank segment are plain toggle buttons (`aria-pressed`), each a tab stop, as `.hw-cat` and `.hh-seg` are everywhere else.
- The rank sentence is a polite live region; pressing a rank reads it.
- Each row's pips carry the label; the column heads are `aria-hidden` because every cell already says what it is.
- Folds are native `details`: Enter and Space open them, a reader hears collapsed or expanded.
- A link landing on `carry_over` or a Trait id opens the fold it is in, scrolls it to the top under the sticky tools and rings it (`.is-found`).

### 2.5 Phone landscape

Tabs already wrap to two lines. The tools are not sticky (the sheet is 383 px tall). Slot chips are one line that scrolls sideways, the picked chip scrolled into view (the Work window's Jobs chips do the same; `.hs-win .hw-cats` is hidden on a phone, so the rule names `.wk-trait-slots`). The rank sentence drops under the segment. A row becomes name and pips on one line, the sentence, then ground and Levels on one line; the middle column head hides.

## 3. New CSS

Paste the first two blocks into `src/styles/windows.css` (the pips beside `.hw-fit`, Carry over in place of the `.hw-carry` target rules) and the third into `src/styles/book.css`. Only existing tokens, type steps and the one phone query.

```css

/* ── RANK PIPS (shared: Carry over's stage and rows, the Book's Traits). Three diamonds; a held rank is gold, a rank just gained is the light gold. ── */
.hw-pips { display: inline-flex; align-items: center; gap: 6px; padding: 0 3px; flex: none; }
.hw-pips i { width: 8px; height: 8px; transform: rotate(45deg); background: var(--bg-0); box-shadow: inset 0 0 0 1px var(--ink-3); }
.hw-pips i.is-on { background: var(--gold); box-shadow: none; }
.hw-pips i.is-new { background: var(--gold-2); box-shadow: 0 0 0 2px var(--gold-bg), 0 0 8px var(--gold); }
@keyframes hw-pip-in { from { transform: rotate(45deg) scale(.2); opacity: 0; } to { transform: rotate(45deg); opacity: 1; } }
.hw-co-stage.is-done .hw-pips i.is-new { animation: hw-pip-in 240ms ease-out both; }
.hw-co-stage.is-done .hw-pips i.is-new + i.is-new { animation-delay: 160ms; }
@media (prefers-reduced-motion: reduce) { .hw-co-stage.is-done .hw-pips i.is-new { animation: none; } }

/* ── CARRY OVER, A PAGE OF THE INVENTORY (windows.css, in place of the .hw-carry block's target rows) ── */
.hw-co { display: none; }
[data-hs-win="inventory"] .hw-inv.is-carry { overflow: hidden; }
[data-hs-win="inventory"] .hw-inv.is-carry > :not(.hw-co) { display: none; }
[data-hs-win="inventory"] .hw-inv.is-carry > .hw-co { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.hw-co-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
/* the one headline, the Book's link at its end */
.hw-co-lead { display: flex; align-items: baseline; gap: 12px; margin: 0 2px 8px; font-size: var(--t-body); line-height: 1.3; color: var(--ink); }
.hw-co-lead > span { flex: 1; min-width: 0; }
.hw-co-lead > .hs-goto { flex: none; font-size: var(--t-micro); }
/* THE STAGE: the page's one well. Old piece, arrow, new piece; under them each Trait as it will be. */
.hw-co-stage { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: start; gap: 10px 12px; padding: 10px 12px 12px;
  background: var(--surf-sunken); box-shadow: var(--hw-well); }
.hw-co-card { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 10px; align-content: center; min-height: 64px; }
.hw-co-card > .hw-ico { grid-row: 1 / span 4; }
.hw-co-card > b { font-size: var(--t-small); line-height: 1.25; color: var(--ink); overflow-wrap: anywhere; }
.hw-co-card > small { font-size: var(--t-micro); line-height: 1.3; color: var(--ink-2); font-variant-numeric: lining-nums tabular-nums; }
.hw-co-card > .hw-co-tag { font-family: var(--f-label); font-weight: 700; letter-spacing: .04em; color: var(--ink-3); }
.hw-co-card.is-old > b { color: var(--ink-2); }
.hw-co-card.is-old > .hw-ico { opacity: .6; }
.hw-co-card.is-old > .hw-co-tag { color: var(--red); }
.hw-co-card.is-none > .hw-ico { background: var(--bg-0); box-shadow: var(--hw-well); }
.hw-co-arrow { align-self: center; width: 0; height: 0; border: solid transparent; border-width: 7px 0 7px 10px; border-left-color: var(--gold); }
.hw-co-trait { grid-column: 1 / -1; padding-top: 10px; border-top: 1px solid var(--line-soft); }
.hw-co-trait-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 0;
  font-family: var(--f-display); font-weight: 700; font-size: var(--t-lead); line-height: 1.2; letter-spacing: .04em; color: var(--gold-2); }
.hw-co-ranks { display: inline-flex; align-items: baseline; gap: 8px; margin-left: auto; font-size: var(--t-h2); }
.hw-co-ranks > s { text-decoration: none; color: var(--ink-3); }
.hw-co-ranks > i { font-family: var(--f-ui); font-style: normal; font-size: var(--t-small); color: var(--ink-3); }
.hw-co-ranks > b.is-same { color: var(--ink); }
.hw-co-rule { margin: 6px 0 0; font-size: var(--t-small); line-height: 1.4; color: var(--ink); }
.hw-co-up { margin: 2px 0 0; font-size: var(--t-micro); font-weight: 700; color: var(--green); font-variant-numeric: lining-nums tabular-nums; }
.hw-co-up.is-hint { font-weight: 400; color: var(--ink-2); }
.hw-co-stage.is-done { grid-template-columns: minmax(0, 1fr); }
/* THE CHOICE: one row a plain piece, a radio group. The picked row is lifted a rung and marked gold at its left edge. */
.hw-co-h { margin: 12px 2px 2px; }
.hw-co-list .hw-fit { padding: 4px 8px; cursor: pointer; }
.hw-co-list .hw-fit:hover { background: var(--surf-panel); }
.hw-co-list .hw-fit[aria-checked="true"] { background: var(--bg-3); box-shadow: inset 3px 0 0 var(--gold); }
.hw-co-list .hw-fit:focus-visible { outline: 2px solid var(--aqua-2); outline-offset: -2px; }
.hw-co-list .hw-fit-delta { font-weight: 400; }
.hw-co-rank { display: flex; align-items: center; gap: 8px; margin-left: auto; font-family: var(--f-display); font-weight: 700; font-size: var(--t-small); color: var(--ink-2); }
.hw-co-rank > b { min-width: 2.2ch; text-align: right; }
.hw-co-rank.is-up { color: var(--gold-2); }
/* the pieces that can never take it: one line, closed */
.hw-co-cant { margin-top: 2px; border-top: 1px solid var(--line-soft); }
.hw-co-cant > summary { display: flex; align-items: center; min-height: 36px; padding: 0 8px; cursor: pointer; font-size: var(--t-micro); color: var(--ink-2); list-style: none; }
.hw-co-cant > summary::-webkit-details-marker { display: none; }
.hw-co-cant > summary::before { content: ''; margin-right: 8px; border: solid transparent; border-width: 4px 0 4px 6px; border-left-color: var(--ink-3); }
.hw-co-cant[open] > summary::before { transform: rotate(90deg); }
.hw-co-cant > summary:focus-visible { outline: 2px solid var(--aqua-2); outline-offset: -2px; }
.hw-co-cant .hw-fit { padding: 4px 8px; opacity: .7; }
/* THE FOOT: what it costs beside the one press; the sentence that says what is missing, or asks, on its own line above. */
.hw-co-foot { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 8px; padding-top: 8px; border-top: 2px solid var(--steel-sep); }
.hw-co-foot > .hw-why { order: -1; flex: 1 0 100%; margin: 0; font-size: var(--t-small); line-height: 1.35; color: var(--ink); }
.hw-co-foot > .hw-why.is-ask { color: var(--red-line); font-weight: 700; }
.hw-co-costs { flex: 1 1 220px; margin: 0; column-gap: 10px; row-gap: 2px; }
.hw-co-costs dt, .hw-co-costs dd { font-size: var(--t-micro); }
.hw-co-costs .is-short dd { color: var(--red); }
.hw-co-foot > .hh-tool.is-primary { flex: none; margin-left: auto; min-height: 44px; padding: 0 18px; }
@media (max-width: 540px), (max-height: 540px) and (max-width: 1024px) {
  /* a phone's sheet scrolls as one (the Inventory's own phone rule): the foot stays at the sheet's foot, over the list */
  [data-hs-win="inventory"] .hw-inv.is-carry { display: block; overflow: visible; }
  [data-hs-win="inventory"] .hw-inv.is-carry > .hw-co { display: block; }
  .hw-co-scroll { overflow: visible; }
  .hw-co-foot { position: sticky; bottom: -10px; z-index: 1; margin: 8px -10px -10px; padding: 6px 10px 10px; background: var(--bg-1); }
  .hw-co-foot > .hh-tool.is-primary { padding: 0 12px; }
  .hw-co-lead { font-size: var(--t-small); margin-bottom: 6px; }
  .hw-co-stage { gap: 8px; padding: 8px 8px 10px; }
  .hw-co-card { column-gap: 8px; min-height: 0; }
  .hw-co-card > .hw-ico { width: max(36px, calc(var(--icon-1) + 4px)); height: max(36px, calc(var(--icon-1) + 4px)); }
  .hw-co-card > .hw-ico .hh-icon { width: var(--icon-1); height: var(--icon-1); }
  .hw-co-arrow { border-width: 5px 0 5px 7px; }
  .hw-co-trait { padding-top: 8px; }
  .hw-co-ranks { font-size: var(--t-lead); }
}

/* ── THE BOOK: TRAITS (book.css) ── */
.wk-trait-lead { margin-bottom: 6px; color: var(--ink); }
/* a folded explanation: its summary is the short answer, the rest opens under it */
.wk-fold { border-top: 1px solid var(--steel-sep); }
.wk-fold[hidden] { display: none; }
.wk-fold > summary { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 2px; cursor: pointer; list-style: none; font-size: var(--t-small); font-weight: 700; color: var(--ink); }
.wk-fold > summary::-webkit-details-marker { display: none; }
.wk-fold > summary::before { content: ''; flex: none; border: solid transparent; border-width: 4px 0 4px 6px; border-left-color: var(--ink-3); }
.wk-fold[open] > summary::before { transform: rotate(90deg); }
.wk-fold > summary:hover { color: var(--gold-2); }
.wk-fold > summary:focus-visible { outline: 2px solid var(--aqua-2); outline-offset: -2px; }
.wk-fold > .wk-text { margin: 0 2px 8px 16px; max-width: 62ch; }
/* the slot filter and the rank shown: they stay at the top of the page while the list scrolls */
.wk-trait-tools { position: sticky; top: -10px; z-index: 1; margin: 0 -2px; padding: 10px 2px 6px; background: var(--bg-1); border-top: 1px solid var(--steel-sep); }
.wk-trait-tools > .hw-cats { margin-bottom: 6px; }
.wk-trait-rank { display: flex; align-items: center; gap: 12px; }
.wk-trait-rank > .hh-segs { flex: none; }
.wk-trait-say { flex: 1; min-width: 0; margin: 0; font-size: var(--t-micro); line-height: 1.3; color: var(--ink-2); }
/* the list's column heads, once, under the tools */
.wk-trait-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 180px) auto; column-gap: 14px; margin: 8px 0 0; font-size: var(--t-micro); color: var(--ink-3); }
.wk-trait-cols > :last-child { min-width: 42px; text-align: right; white-space: nowrap; }
.wk-trait-group[hidden] { display: none; }
.wk-trait-h { margin: 14px 0 2px; }
.wk-trait-none { margin: 6px 2px 0; }
/* a Trait: its name and what it does, where it drops, the ranks it drops at. A row, never a card. */
.wk-page.wk-trait { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 180px) auto; column-gap: 14px; align-items: start; padding: 7px 2px 8px; border-top: 1px solid var(--line-soft); }
.wk-trait-h + .wk-page.wk-trait { border-top: 0; }
.wk-trait-name { grid-column: 1; margin: 0; font-family: var(--f-ui); font-size: var(--t-small); font-weight: 700; line-height: 1.3; letter-spacing: 0; color: var(--ink); }
.wk-trait-rule { grid-column: 1; margin: 0; font-size: var(--t-small); line-height: 1.35; color: var(--ink-2); font-variant-numeric: lining-nums tabular-nums; }
.wk-trait-home { grid-column: 2; grid-row: 1 / span 2; margin: 0; display: flex; flex-direction: column; font-size: var(--t-micro); line-height: 1.45; color: var(--ink); }
.wk-trait-home > small { font-size: var(--t-micro); color: var(--ink-3); font-variant-numeric: lining-nums tabular-nums; }
.wk-trait-home > .hs-goto { align-self: flex-start; color: var(--ink); text-decoration-color: var(--line-strong); }
.wk-trait-home > .hs-goto:hover { color: var(--gold-2); text-decoration-color: var(--gold); }
.wk-trait > .hw-pips { grid-column: 3; grid-row: 1; align-self: center; margin-top: 5px; }
.wk-trait-fixed { grid-column: 1 / -1; margin: 2px 0 0; font-size: var(--t-micro); color: var(--ink-3); }
.wk-trait.is-later .wk-trait-name, .wk-trait.is-later .wk-trait-home { color: var(--ink-3); }
.wk-trait.is-later .wk-trait-rule { color: var(--ink-3); }
.wk-trait-later { margin-top: 14px; }
.wk-trait-later > summary { font-weight: 400; color: var(--ink-2); }
@media (max-width: 540px), (max-height: 540px) and (max-width: 1024px) {
  .wk-trait-tools { position: static; padding-top: 8px; }
  .hs-win .wk-trait-slots.hw-cats { display: flex; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .wk-trait-cols { grid-template-columns: minmax(0, 1fr) auto; }
  .wk-trait-cols > :nth-child(2) { display: none; }
  .wk-trait-tools .hw-cat { flex: none; min-height: 36px; }
  .wk-trait-rank { align-items: flex-start; flex-direction: column; gap: 4px; }
  .wk-page.wk-trait { grid-template-columns: minmax(0, 1fr) auto; }
  .wk-trait-home { grid-column: 1 / -1; grid-row: auto; flex-direction: row; gap: 8px; margin-top: 2px; }
  .wk-trait > .hw-pips { grid-column: 2; }
}
```
