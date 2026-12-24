---
name: support-role
description: 2026-12-23 support weapons, buff and curse: owner's direction, corrected tests, traps
---
# Support role (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX6FFo3LZmX5U75PngZBdNiTf)
- A role that comes from a weapon: Hearthrise has no permanent classes and no class names (hunt-roles.js). Design and testing only; nothing is in the game.
- OWNER 01:40Z on round 1 (Bell-Ringer, Fire-Tender, Lamplighter): "I don't love any of the 3 weapons or names tbh". Don't bring those back.
- OWNER 02:15Z, in an uploaded brief: War Banner first, then the Grimoire if it earns a distinct role, compared with the Scythe, with one support and with none. The thread "Get an outside view on combat" (cmsg_01LfQ7jB6TUeyQ6ExmaqooX636rNYQz5V4Ccyd5sXpVdjq) reported 04:01Z: War Banner at about +15% (not +23%), a second support never pays, one banner with three standards and one raised at a time. Report: https://claude.ai/artifact/PiwBBijPnvSZuyQ1LcYrPR (3.7, 3.15). It has the War Banner 8% over an archer beside a Mage where the runs below say 1%; go by the review (the game's seat order).
- THE DESIGN MOVED 04:01Z to "Audit every spell and ability" (cmsg_01LfQ7jB6TUeyQ6ExmaqooX6Wvj9eR3SUwti4j4De4Nr3k), with the owner's plan of one ability of each type equipped. This thread is finished; nothing is approved to build.
- Doc (pictures, corrected tables): https://claude.ai/artifact/JVxEQJjw8PSikAZTjVMs1r. Round 1 doc: https://claude.ai/artifact/PtQ2vaWpJQhHECMCCkfymS
- Weapons: buff = War Banner (hits harder), Warhorn (faster), Lute (safer, fewer supplies). Curse = Scythe (front, Melee), Grimoire (back, Magic).
- Pictures: /mnt/project-files/support-role/weapons/ (hand drawn on game art). Older design never built: docs/design/redesign/22-fists-support.md.
# Results, CORRECTED 02:25Z (5 grounds, 2 x 2 h, no deaths)
- The first table's "with / without a Mage" was wrong: it replaced the archer in one and the hammer in the other. With the replaced weapon held the same, a Mage makes no clear difference to a support.
- XP replacing the archer: War Banner +1, Warhorn +1, Lute -1, Scythe -2, Grimoire -3. Replacing the hammer: +5 to +10 for all. Replacing the Mage: -12 to -14 for all.
- Mage over hammer +22%, Mage over archer +12%, archer over hammer +8% beside a Mage: the hammer is the weak seat.
- Second support beside a War Banner, against an archer: Scythe +2, Grimoire -3; against a Mage -11 and -15.
- Everything for a reviewer: /mnt/project-files/support-role/handover/READ-FIRST.txt (raw runs, supplies in gold, scripts, limits).
# What was learned
- In a party that already has a healer, only speed and damage raise XP. Protection, mana and healing mostly cut the supply bill (owner wants supplies and healers to matter).
- Party gains are capped at about 7% on hunting grounds, and Hunter's Mark and Sickness share that cap. A party bonus needs the rule a Tavern round uses (outside the power ledger); a curse needs its own rule too.
- Not a first weapon: offer it with the recruits from Level 5. Build cost (half again for a second) and art (150 generations each) are guesses.
# Traps
- Swap one seat at a time with the same three companions, or the replaced hero's strength reads as the support's.
- The tested Scythe also silenced and interrupted one enemy and the Grimoire's curse was half single-target: not a fair pair yet.
- At Muster Barrows the saved hunt reaches 16,384 bytes and play-ground.mjs silently skips refused windows. Raise worldMaxBytes in a SCRATCH copy before measuring; the live limit must be raised before any support ships.
- 2 h runs read about 2% lower XP than 3 h runs. Results are already per hour. Supports had no Talents.
- The engine trial patch is lab only, never merge it.
