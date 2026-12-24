# Boss attacks stopped by a Counter, an hour (from the Bosses thread, 2026-12-23)
1.5-hour test hunts on Steady. For sizing the Counter Talents' second effect.

Sewer, Level 8, five hunts a party. Starting bars, then each Counter set to its attack:
- Bow (Hunter's Mark) 12, then 92 to 102 (three quarters are the bats' Roost)
- Sword and Shield (Stand Fast) 1 to 2, then 65 to 74
- Staff (Clear Spring) 27 to 41, then 46 to 53
- Hammer (Crack Plate) 14, then 36 to 39
- Axes (Rend) 16, then 28
- Whole party 40 to 69, then 144 to 253

Later bosses, test version only, three or four hunts each:
- Chief Coppercap, Level 40: Crossbow 7, then 34. Hammer 26, then 25
- Captain Hask, Level 63: Sword 24, then 46. Bow 7, then 28. Staff 30, then 27

Not measured: Sword, Crossbow and Wand have nothing to stop in the Sewer, and the Wand's Counter isn't built.
Where it hangs: the fight event `counter` with `ok: true` (hero, monster, attack, ability), written by `say` in
src/core/hunt/foe-attacks.js on claude/project-thread-vf72nq.
Design consequence: the Bow stops three times as many as the Axes, so the bonus must not stack and needs a minimum time between starts.
