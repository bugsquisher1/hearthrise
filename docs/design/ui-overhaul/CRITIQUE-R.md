# Critique of the R- refinement renders (independent, Dec 21)

I read all 50 R- renders at 1920, a 2560 render of every screen, and the ten H- renders. Zoom crops are in /tmp/crit4/.

## 1. Verdict on Tyler's points

1. **Material depth.** Partly met. The rarity sockets, the trade beam in Work, the brass caps on Return and the Level medallion are real material moments. Every window body is still the same near-black charcoal, and the steel frame reads as a thin gray line at 1920 (R-heroes-advanced, R-report-advanced).
2. **Typography.** Body and headline sizes improved clearly over H- (R-return-early vs H-return). The small-caps label role at 15 px renders its small letters about 10 px tall, and it carries every button, tab, toggle and field label (crop p-btn.png, R-party-early).
3. **Parchment.** Well judged. It sits on records only: Return, Map, Roads, the Work recipe, the Market ledger, the Bestiary.
4. **Personality.** Map, Roads, Bestiary and Work now have their own identity. Heroes, Party, Report, Rules and Market still read as the same charcoal panel with rows (R-heroes-advanced, R-market-browse).
5. **Parity.** Strongly met in substance. Fighting style, five target modes, First target, Chase, If out, gold floor, the 20-slot bar, setups, loot plan, Key Ring, Report tabs and party rules are all drawn (R-party-advanced, R-rules-advanced, R-report-training).
6. **Roads.** A real step up from H-talents. The country map with Sword, Shield and Restoration regions finally looks like a place. Owned power still reads as small green dots, and the popover covers a third of the map in every state (R-roads-advanced, R-roads-taken).
7. **Gameplay separation.** Met. Proposals carry a visible chip or banner (R-return-proposal, R-market-wanted, "Proposal" on Bestiary kill marks and Work favorites).
8. **Real content.** Met. Real heroes, grounds, monsters, runes, drops and numbers appear throughout.
9. **Screenshots.** Met. 25 states drawn at both sizes, early and advanced, four heroes, live combat (R-hunt-advanced, R-hunt-multi).

## 2. Per screen

- **Hunt.** Good: the 20-slot bar with rule tooltips and the fight panel restore real depth. Problems: HUD chrome covers about 45 percent of the scene in R-hunt-advanced, so the hunt no longer feels alive. **Visually worse than H-hunt**, though far better in parity.
- **Report.** Good: "What the bar did" is the feedback loop advanced players need. Problems: three dense columns of 15 to 16 px sublines with no material change at all, a spreadsheet in charcoal.
- **Rules.** Good: the condition sentence builder reads well. Problem: no identity of its own.
- **Inventory.** Good: rarity sockets with shape cues and the paper doll are the best craft in the set. Problem: the two grids use different socket sizes for no reason.
- **Character.** Good: the portrait arch and trophy row feel personal. Problems: the Traits tab is four identical rows with two iron buttons each. "Talents" as a tab conflicts with The Roads as its own screen.
- **Heroes.** Good: the place vignettes over each card give instant status. Problems: four identical cards with identical button rows is the "wall of cards" §10 forbids.
- **Party.** Good: the march order and per-hero supply wells are honest and complete. Problems: four columns of identical dropdowns and toggles read as a form. **Visually worse than H-party**, which read as a roster.
- **Return.** Good: the hour-by-hour chart on parchment is the signature moment of the set. Problems: the parchment speckle reads as stray hyphens beside names ("Brannoc-", crop return-corner.png).
- **Map.** Good: Barrow March and Greenhaven read as drawn country. Problems: label collisions (The Tanyards under the river, Coppercap Warrens, Lime Kilns). Faux italic on river and region names breaks the no-italic rule.
- **Roads.** Good: it is finally a map with regions and a compass of weapons. Problems: node marks are 8 px dots with labels the same color as terrain, so the path does not lead the eye. Vows and Border towns are small signposts, not milestones. Taking a point gives no visible reward on the map.
- **Work.** Good: the trade beam with hanging icons and the recipe parchment are bespoke. Problems: the right column is a generic stat block.
- **Market.** Good: the balance icon and the ask slider on Sell. Problems: the 30-day chart is beige bars on charcoal, a dashboard widget.
- **Bestiary.** Good: the open book is the right object. Problems: the portrait is a world sprite blown up and framed in a plain box (best-sprite.png). Kill marks are an eight-box grid.

## 3. Cross-screen drift

- **Top menu.** Five different sets of items, orders and hotkey displays across Hunt, Party/Map/Return, Roads, Work/Market/Bestiary and Heroes/Character.
- **Names.** Bag vs Inventory, Hero vs Character, Book vs Bestiary, Talents vs The Roads, Social present or missing.
- **Hotkeys.** Party window shows Y but Party menu shows P. P is also Hunt prep. Report close is A. Summary is L. Heroes is O. Book is /.
- **Place banner.** Centered plaque (Hunt, Party, Map, Return, Heroes), top-left plaque (Work, Market, Bestiary), full-width strip (Roads).
- **Party plate.** Hunt plate, the "Your heroes" plate with a Heroes O button, and none on Party, Work, Market, Bestiary and Roads.
- **Window frames.** Some full-bleed windows, some centered. Roads draws its own frame with a Close word.
- **Tabs.** Underlined small caps (Hero, Market), boxed segmented (Report This hero and Party), portrait tabs (Roads), hero cards as tabs (Work). Market puts a Refresh button inside the tab row.
- **Primary.** Top right in most windows, bottom right in Market detail, bottom center in Party early states, none in Bestiary.

## 4. Still generic, artificial or convenience-driven

- Charcoal fills almost every surface, so most windows are the same dark rectangle with rows.
- Charcoal grain strokes sit right under text and look like underscores (r-sub.png).
- Parchment speckle looks like hyphens next to text.
- The heroes, party and work hero cards are one component copied four times.
- Report, Rules, Market browse and Heroes alerts are tables that any game could ship.

## 5. Text size check at 1920

- Hunt socket numbers and STORE tags: about 12 to 13 px.
- Small-caps labels on buttons, toggles, tabs: 15 px token, small letters about 10 px tall (Party Buy more, Heroes Level 6).
- Report sublines ("from bag, 46 left", party healing lines): about 15 to 16 px running text.
- Map ground levels and river names: 15 px (SVG 7.5 at 2x).
- Bestiary kill mark tier numbers: about 14 px.
- Roads legend and node labels on early state: about 15 px.

## 6. Fifteen fixes, ranked

1. [shell] One top menu: one set of names, one order, hotkeys shown the same way everywhere, and settle P vs Y.
2. [shell] One place banner position and one party plate rule for every screen.
3. [shell] Raise the label and action roles to 16 px with a larger small-cap size, or set labels in regular case.
4. [Hunt] Fold the fight panel, report slip and chat by default so the scene is at least 70 percent visible.
5. [art needed] Redraw charcoal grain and parchment speckle so no mark sits near text height.
6. [art needed] Give the steel frame a visible bevel and real hammer marks, and use recessed iron wells under every list.
7. [Roads] Make owned roads bold, lit and continuous, and make vows and border towns large drawn milestones.
8. [Roads] Dock the choice panel beside the map instead of covering it.
9. [Party] Collapse the per-hero controls behind each hero, and lead with the roster and supplies.
10. [Heroes] Replace the four identical cards with a muster board ordered by need.
11. [Report] Split Report into one focus at a time, with the bar table as its own page.
12. [Map] Fix label collisions and remove faux italic.
13. [art needed] Draw bestiary plates for monsters instead of scaled sprites.
14. [Market] Give the Weighhouse a physical identity: scales, tallies, a chalk board for prices.
15. [shell] One tab style, one toggle style, one primary position.

## 7. Honest overall

Better than H-. Map, Roads, Return, Work and Bestiary now look like Hearthrise. It is not yet exceptional. Half the screens are dark tables, the shell drifts because each screen was drawn alone, and label type is too small. The biggest lift is one shell pass by one hand, then Roads milestone art.
