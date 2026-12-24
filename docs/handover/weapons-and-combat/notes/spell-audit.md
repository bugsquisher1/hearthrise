---
name: spell-audit
description: 2026-12-23 audit of every ability: findings, owner's pick, fixes built, how to rerun
---
# Spell and ability audit (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX6Wvj9eR3SUwti4j4De4Nr3k)
- OWNER 2026-12-23 02:09Z picked "Only the broken things": findings 3, 4, 5 and 10 are fixed. Bars and runes (1, 2) stay as they are.
- OWNER 02:15Z brief: "Never less than" goes; Hunter's Mark + Green Sickness (4) and Spring Tide (5) are tested by "Get an outside view on combat" (cmsg_01LfQ7jB6TUeyQ6ExmaqooX636rNYQz5V4Ccyd5sXpVdjq) first. ON HOLD until it reports.
- Doc: https://claude.ai/artifact/9sGBgx1VGA6YNR77raF1G9. Measured on set/v0.3.38 at 9dc427afa, 992 two-hour hunts. Under 1% is noise.
# Built, branch claude/project-thread-b3aj5x (check the releases for what is live)
- 3, save size, for v0.3.38: da1a18e5e1. Limit 16,384 to 32,768 (1595 regenerated, 1680, Security S-230 GO). Live and v0.3.38 could both pass the old limit from about Level 26. 1653-train-no-limit (v0.3.39) must be regenerated on the frozen v0.3.38 or it puts 16,384 back.
- 10, wrong lines, for v0.3.39: 6edcabb3a and later. Spell lines now read "{n}% of basic attack damage", an average, true on and off the Danger scale (tested). No minimum or maximum is ever true on a hunting ground.
# Findings, ranked
1. Recommended bar leaves out good abilities. 2. Heroes never move up from the cheapest rune. Both fixed: XP hammer +13%, sword +20%, axes +26%, Mage +16%; gold +2 to +14% on average (down up to 9% at Mosslight Glade and Pyre Field); supplies +25 to +51%. Needs v0.3.38's new default fight settings and a pace check.
4. Hunter's Mark and Green Sickness share one cap (about 7%), so the second adds nothing. Counted separately: XP +2 to +3%.
5. Spring Tide waits for the whole party under 85%, almost never cast from Level 41. "Two heroes under 80%": up to 58 casts an hour, supplies -3%, XP same.
6. No new ability after skill Level 20; recommended Talents finish at 38 to 56. No choice of what to bring.
7. Not worth casting: Frost Slam, Protective Ward, Circle of Renewal, Hunter's Mark.
8. Recommended Talents put 18 to 21 of 39 points into abilities off the recommended bar; 10 of 52 Signatures too.
9. Ability names float over the wrong hero when heroes stand together; Chill, Sickness and Parry leave no mark; Frost Slam shows no ice. Not started.
- Odd: at Coppercap Warrens a Mage party earns about 10% more XP without Challenge. Not checked: the Burning Tower, bosses.
# Rerun
/mnt/project-files/spell-audit/: scripts/, results/, save-size/ (largest saves by ground, and growth over 6 h: none), what-players-see.png.
# Traps
- The fixture silently skips windows over the save limit. Raise worldMaxBytes in a SCRATCH copy first.
- Full bars overlap in safety: measure an ability both added and removed.
- The edge bundle sits exactly at its size ceiling: even a comment in src/data or src/core can turn it red.
- New player lines need a reader who wrote none of them (tests/read-receipts.mjs --list, --sign).
