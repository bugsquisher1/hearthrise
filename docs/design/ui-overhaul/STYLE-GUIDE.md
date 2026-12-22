# Hearthrise interface editorial guide

Tyler's ruling, 2026-12-21. Every agent that writes or lays out interface text follows this. It replaces, for interface text, the sentence-first rules in `docs/DESIGN_STANDARDS.md` section 3 ("Tyler's voice", "Natural RPG voice" and rules 1 and 2 of "One headline, one next step"). "Controls say one word", "Say it once", "A number earns its place" and "Locked things don't fill the list" still stand.

Why it exists: the interface had become conversational, over-explained and personalized ("Who can die", "Open her Road", "All four are Blessed. A death costs 3% of a Level."). Tyler's words: it made the game feel "artificially whimsical, juvenile, and AI-generated". Hearthrise is a mature, old-school fantasy MMORPG with real mechanical depth. The interface should read like one.

## 1. Two voices, kept apart

| | World voice | Interface voice |
|---|---|---|
| Where | Names of places, systems, creatures, items, Traits, factions, titles. Lore lines, item and creature descriptions, discoveries, achievements. | Headings, labels, values, buttons, tabs, menus, tooltips, warnings, confirmations, system messages. |
| Job | Identity and immersion. | Fast, exact reading by a player on their thousandth visit. |
| Sounds like | Hearthrise. | A well-made MMORPG. |

A screen usually carries both. The fiction supplies the proper noun and the interface supplies everything around it.

| World voice (keep) | Interface voice (beside it) |
|---|---|
| The Roads | View Talents |
| The Weighhouse | Buy / Sell |
| The Hearth | Return to Town |
| The Barrow March | Entry Requirements |
| The First Flame | Faction Reputation |
| Ledge Footing | Trait Effects |
| Meadowbrook Thicket | Hunting Statistics |

Never invent a fictional word for an ordinary function. A bag is Inventory. A button that opens talents says View Talents.

## 2. Interface voice

Confident, concise, precise, natural, consistent, mature, familiar to RPG players.

### Headings
- A noun phrase in title case. Entry Requirements, Death Penalty, Equipment, Combat Statistics, Survival Analysis, Supply Consumption, Production Summary, Completion Settings, Loot Acquired.
- Never a question, never a clause, never narration. Not "Who can die", "What she carries", "How close it came", "If you hunt again".
- Use the established genre term when one exists. See the glossary in section 5.

### Controls
- A verb, or verb and object, in title case: Equip, Sell, Enter, View Talents, Post Order, Return to Town.
- A tab or menu item is a noun: Equipment, Talents, Alerts, History.
- A price or amount on the button is fine and is then not repeated beside it: "Sell 22 · 803 gp" is wrong, "Sell 22 for 803 gp" is right.
- The same action has the same word in every window.

### Facts are rows, not sentences
State a fact as a label on the left and a value on the right, aligned in a column.

```
ENTRY REQUIREMENTS
Level Range                5–15
Party Eligibility       ✓ 4 / 4

DEATH PENALTY
Blessings               ✓ 4 / 4
Experience Loss             3%*

* 3% of the experience required for the level.
```

- Do not join facts with dots, commas or "and" on one line. One row carries one fact.
- A count that is a pass or fail carries a mark: ✓ 4 / 4, ✗ 2 / 4. The failing row is the warning color.
- A detail that only some players need goes in a footnote line or a tooltip, marked with an asterisk on the value.
- If a bar, an icon, a color or position already says it, do not also write it.

### No personalization
- No he, she, his, her, they, their in interface text.
- No hero name where the window is already that hero's. "Equipment", not "What Maela wears". "Inventory", not "Maela's bag".
- Use a name only to tell heroes apart: a roster row, "At Risk: Aldric, Tamsin", "First Out: Maela".
- Never address the player as "you" in a heading or label. Tooltips and confirmations may, sparingly.

### Trust the player
- No standing instructions ("Press an item to see what it is for"). An empty panel is empty or shows a single dim noun ("No Selection").
- No sentence that explains a visible control, repeats a value on screen, or reassures ("Nothing changes until...").
- A genuinely unfamiliar mechanic is taught once in onboarding and after that lives in a tooltip or the Help panel.
- No permanent headline sentence on a window. A window title is enough. A status line appears only when there is a state to act on.

### Warnings and consequences (always kept)
- A warning is a labeled fact in the warning color, placed beside the control that causes it: "At Risk   Aldric, Tamsin", "Experience Loss   6%*".
- An irreversible action gets one confirmation that lists what is lost as rows: "Destroyed   Warlock Sash", "Cost   16,365 gp".
- Never soften a consequence, and never bury one in a tooltip.

### System messages
- Past-tense fact, no subject, no narration: "Sold 22 Grayjaw Whisker. +803 gp." "Listing created. Fee 9 gp." Not "Maela put on the sash. The old one is in her bag."

### Format
- Title case for headings, labels, buttons, tabs. Sentence case for tooltips, descriptions, footnotes and messages.
- Capitalize defined game terms only: Level, Depth, Blessing, Trait, Rare, Storage, Premium, and proper names. Do not capitalize ordinary nouns for emphasis.
- Ranges use an en dash without spaces: 5–15. Counts of a set use spaced slashes: 4 / 4. Durations: 2 h 50 m. Rates: 232,800 XP/h, 14,730 gp/h. Percent with no space: 3%.
- Abbreviations a genre player knows are fine in labels and values: XP, HP, MP, gp, Lv in tight columns. Spell out Level in headings.
- American spelling. No exclamation marks. No ellipses for effect.

## 3. Composition follows the wording

Shorter text is not the goal by itself. Redraw the layout once the sentences are gone.

- Group rows under a heading. Align every value in a group to one right edge.
- Put the control beside the fact it changes, in the same group.
- One primary action per window, and only the decision being made is brass.
- Do not keep a box whose only job was to hold a paragraph. Fewer, larger groups read better than many small panels.
- Density is welcome when it is aligned. An MMORPG player wants the numbers.
- Check every window at 1366 x 768 and 1920 x 1080.

## 4. World voice

- Short and concrete. One line for an item or a creature, in a fixed place (a flavor line under the name), never mixed into mechanics.
- Plain English. No semicolons or em dashes. No filler names (Shadow, Void, Ancient, Eternal, Dark, Forgotten).
- Names connect to the world: a place, a person, a trade, an event.
- Flavor never carries a rule. If a player needs it to decide, it is a row in the interface voice.

## 5. Glossary

Use these terms. The left column is retired.

| Retired wording | Use |
|---|---|
| Who can go | Entry Requirements |
| Who can die | Death Penalty |
| What runs out, What she carries (supplies) | Supplies, Supply Consumption |
| What she carries, Maela's bag | Inventory |
| What Maela wears, Gear | Equipment |
| Open her Road | View Talents |
| What they did | Combat Statistics |
| How close it came, Lowest health this hunt | Survival Analysis |
| Who lives here | Creatures |
| Where it lives | Habitat |
| What it drops, Drops | Loot |
| What she found, Best find | Loot Acquired |
| The things you kept | Retained Items |
| What 80 batches are worth | Production Summary |
| What happens next, When it completes | Completion Settings |
| What you need | Requirements |
| What you get | Rewards |
| How long it takes | Duration |
| Who needs you | Alerts |
| If you hunt again | Next Hunt |
| What the bar did | Ability Usage |
| Who holds the pack | Tanking |
| Who leads | Party Leader |
| Who she fights | Targeting |
| Gold she keeps | Gold Reserve |
| How this works | Help |
| Dispatch loot | Dispatch Loot (kept, it is a Hearthrise term) |

Standard row labels: Level Range, Party Eligibility, Blessings, Experience Loss, Risk, Depth, Duration, Cost, Fee, Quantity, Price Each, Total, Net Proceeds, Shop Price, Highest Buy Order, Lowest Sell Order, Last Sale, Drop Chance, Kills, Health, Mana, Max Hit, Attack Speed, Damage Type, Weaknesses, Resistances, XP/h, Profit/h.

## 6. The patterns to catch in review

These are the habits that produced the retired wording. A reviewer rejects a string that shows one.

1. **Question headings.** Who, what, how, where, when, if at the start of a heading.
2. **Narrated state.** A full sentence with a subject and verb that reports what a row could show. "All four can enter."
3. **Pronoun or name padding.** "her", "his", "she", or the hero's name inside the hero's own window.
4. **Clean-state reporting.** Text that says nothing is wrong. Show a ✓ or show nothing.
5. **Control narration.** A sentence under a toggle describing what the toggle visibly does.
6. **Standing instructions.** "Press", "Pick", "Drag" printed permanently.
7. **Reassurance.** "Nothing happens until", "You can change this later", "Don't worry".
8. **Second-person chat.** "You keep", "your heroes are", in a heading or label.
9. **Storybook verbs for functions.** "Put it on", "comes home", "went to Storage" where Equip, Return, Deposited is meant.
10. **Dot or comma chains.** Several facts on one line.
11. **Echo.** The headline, the row and the button all saying the same thing.

## 7. Before a UI change is reported as done

- Every heading is a noun phrase from the glossary or built the same way.
- No pronoun, no unneeded name, no question, no standing instruction.
- Every fact is a row, a mark, a bar or an icon. Remaining sentences are tooltips, footnotes, warnings, confirmations or world voice.
- The layout was redrawn after the text was cut.
- Read by someone who did not write it.
