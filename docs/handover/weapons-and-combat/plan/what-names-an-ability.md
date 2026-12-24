# What names an ability, and where it goes (2026-12-23)
Read from src/data on claude/project-thread-teuoh4 8e28bf2203 (v0.3.39 + borrowed skills removed). Nothing here is built yet.

## The rule that keeps every point and every Signature working
Each new ability carries `takes`: the ability whose place it takes. A Talent road, a Vow or a Signature that names the old ability
works on the new one for a weapon that has it. So nothing changes in a player's build, and no Signature goes quiet.
Tested in the lab engine for Talents (row field `as`); Signatures still to be tested.

| Old ability | Stays with | Taken over by |
|---|---|---|
| Power Strike | Sword and Shield | Sword: Lunge. Hammer: Crack Plate |
| Turning Blow | Hammer | Sword: Cross Cut. Axes: Harrow |
| Flame Strike | Sword and Shield | Sword: Kindled Edge |
| Mend | nobody | Sword and Shield: Stand Fast. Sword: Reprisal. Hammer: Dig In. Axes: Red Harvest. Bow: Bind Wounds. Crossbow: Take Cover |
| Precision Shot | Bow | Crossbow: Siege Bolt |
| Raking Shot | Bow | Crossbow: Skewer |
| Flame Volley | Bow | Crossbow: Firepot |
| Hunter's Mark | Bow | Crossbow: nothing (see gaps) |
| (new) | | Staff: Clear Spring |

## Talents on today's tree
| Talents | What they name | After |
|---|---|---|
| Power Strike road (10), Vows Duelist's Guard, Pressing Attack | power_strike | work on Lunge and Crack Plate through `takes` |
| Flame Strike road (10), Vow Pressing Attack | flame_strike | work on Kindled Edge |
| Turning Blow road (10), Vows Quake, Heavy Hand | turning_cut | work on Cross Cut and Harrow |
| Mend road (10) | mend | works on the six recovery abilities. **Wand and Staff have none: points come back unspent** (2 live heroes hold any) |
| Precision Shot, Raking Shot, Flame Volley roads (30), Vow Hail of Arrows | the three shots | work on Siege Bolt, Skewer, Firepot |
| Hunter's Mark road (10), Vow Marked Prey | hunters_mark | Bow only. **Nothing on a Crossbow** |
A few choices need reading again on the new ability, because they change its shape:
- Mend: Second Wind, Deep Mend, Light Mend work on any heal. Steady Mend (heal over 6 s) and Shared Mend do nothing on Reprisal, Red Harvest (Health from damage) and Take Cover (a shield).
- Turning Blow: Close Turn (3 targets max, +40%) is only a bonus on Cross Cut, which already stops at 3.
- Power Strike: Breaking Strike (Armor Break) repeats what Crack Plate already does.
- Raking Shot: Pinning Rake (target only) works on Skewer. Flame Volley: Focused Volley (target only) removes Firepot's burning ground.
The new Talent tree names types, so these last only until it ships.

## Rare and Very Rare Traits
None of the 74 Traits names an ability. 10 name a KIND of blow: area (File Breaker), spell (seven), ranged (Bottom of the Quiver, Long Draw). 14 raise healing.
Each new ability therefore has to be the right kind:
- area: Cross Cut, Harrow, Red Harvest, Skewer, Firepot, Lunge (when it hits two)
- ranged: Siege Bolt, Skewer, Firepot
- heal: Dig In, Bind Wounds, Stand Fast, Clear Spring. Reprisal and Red Harvest (Health from damage) and Take Cover (shield) are not heals today.

## Signatures
| Signature | Names | After |
|---|---|---|
| Barrow Knight's Blade (sword) | Turning Blow | works on Cross Cut. **Does nothing with a shield, today and after** |
| Charred Saber (sword) | Flame Strike | works for both sword types (Kindled Edge) |
| Pikeman's Gauntlets | Flame Strike makes Power Strike ready | Sword: Kindled Edge makes Lunge ready |
| Kobold Idol | Flame Strike | also Kindled Edge |
| Teamster's Mitts | Power Strike | also Lunge and Crack Plate |
| Ferry Pennies | Mend | the six recovery abilities. **Needs a second trigger: Reprisal, Red Harvest and Take Cover don't send a heal event** |
| Flesher's Strop | Precision Shot | also Siege Bolt |
| Wyvern Barb Crossbow | Raking Shot | Skewer. **Would do nothing without this** |
| Provost's Longbow, Coal Runner's Bow | the Bow's shots | unchanged, bow only |
| Ash Wolf's Fang (necklace) | Hunter's Mark | Bow only. **Nothing on a Crossbow** |
| Stable Troll's Maul, Troll Picker's Hooks, Floodwater Hatchets, Ledgehide Breeches | Stagger, Gash, Rend, Parry | unchanged |
The other Signatures that name an ability name ones that don't move (Greater Mend, Fireball and so on).
Lines should name the type and the wearer's own ability, such as "Primary (Lunge)", so a buyer in the Market knows it fits.

## Imbuements, Tempering, Blessings
None names an ability.

## Other places to change with the batch
Saved action bars (swap the old ability for the one that took its place, same slot and conditions), basic setups, starting bars, the server's list of abilities,
the new-ability prompt, hunt effects, icons, three languages. `mend` is also the name of a monster attack shape (Krell's Hold, Ox Road): that one is not touched.
One Signature boon (statuses.js, the next Fire cast) lists fireball, flame_strike and flame_volley: Kindled Edge and Firepot join it.

## Gaps to settle
1. Hunter's Mark on a Crossbow (road, Vow, Ash Wolf's Fang): proposal, it stays the Bow's identity and points come back when the new tree ships.
2. Barrow Knight's Blade with a shield: already does nothing today. Proposal: Power Strike hits count when a shield is worn.
3. Ferry Pennies on Health-from-damage and shield abilities: count the cast below 45% Health, not the heal.
