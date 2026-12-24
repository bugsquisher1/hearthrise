---
name: fires-check
description: 2026-12-23 which Traits, Signatures, Talents, imbuements really fire, and how to recount
---
# Which item powers really fire (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX658hK5eK52KewX6Q224bn8e)
- Report: https://claude.ai/artifact/LaQtUGqX5QzG235i83hLjW. OWNER APPROVED 12-23 15:00Z ("yes looks good") all 20 item changes in this table: https://claude.ai/artifact/DU3hxBfWNWR1uMWvWg41qD. Where a line below says coordinator's call, the owner has said yes since. Each release still needs its own yes to go live. Tables, scripts, raw hunts: /mnt/project-files/fires-check/ (README.md first). Run again after the new abilities and the Talent rework.
- IN set/v0.3.40: 8011da0f12 (Soft Scale reads a weapon weakness; Ram's Head drops on Wand) and dbcdd03f6b (eleven Trait lines moved, Keepers count as bosses, a Requires row). Coordinator's calls. The player decisions thread (claude/project-thread-djrvqr) makes weapon resistance real and, measured there, KEEPS Ram's Head on the Wand (a hammer's hits are almost never resisted).
- FOR THE RELEASE AFTER v0.3.40, on claude/project-thread-it94d5 (never merge that branch head into v0.3.40), all coordinator's calls:
  - 069c0564be: Liquor Soak between Challenge and the next ability, Den Watch 2+ below 80%, Covering Shot tank below 75%, Ash Walker target below 20%; Floodmark is the tank's, Tarred Through the ranger's. Staged 1798 (after 1695; write it again with tools/gen-trait-pieces.mjs at the merge) and 1813 (after 1697), S-263.
  - 95ee17cbfc: Requires row for the six Signatures with a rune `family`. Client only.
  - The commit after 507e47a501: new rules for Drowned Signet (hitting a target below 50% health, party damage +7% for 4 s) and Fledgling Claw (1 more Bleed stack), Kobold Idol's text says 7%. Engine and client, no migration. Drowned Signet's text changes for players: name it in the release note.
  - JOINED into claude/project-thread-djrvqr c5bdec4939 (stats by rarity, 12-23 17:08Z): take all of this from there. Pair check passed with its stats. Single Signatures were not sized again on them: the abilities thread's recount does that.
- Full Very Rare party: same XP on Steady, within 1% on Bold. No purple pair over a ban line.
- SIGNATURE SIZES are PARTY XP, aim 2.1% (1.5 to 2.8% is right), margin 0.4 to 0.8%. Right: Cairn Belt 1.4, Lock-Keeper's Chain 1.7, Ferry Pennies 2.1 with Mend, Night Carter's Boots 1.3, Drowned Signet 2.5, Fledgling Claw 1.0 (2.9 with Gash). Too strong: Bargeman's Pole 9.9, Convoy Bell with Lead Rein 8.8. No gain: The Cellar Key. These four and the Boots and Pennies are the abilities thread's to recount. Hearth Mason's Cloak works on Bold only (4 deaths, not 9, in 96 h).
- 13 of 222 Talents never do anything: list sent to the Talent rework.
# Traps
- Size a Signature by payX.exact in v1-climb.mjs, 12 seeds x 8 h, seed by seed. Held Depth reads three times too big. One pace step is 0.214% XP.
- A bonus to damage dealt is held to 7.2%: 8%, 10% and 15% all deal 7%. signature-rules `gain-as-dealt` keeps the text true.
- Rend lays two Bleed stacks a cast; most monsters die at two.
- Two Traits with the same `key` never add up on one hero, and nothing on the item says so (ask: thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX6Br6YdCsxvDDrTNHbffAwh4).
- A health line under 60% is almost never reached. Steady's useful band is 65 to 85%. Not true for a Signature with a cooldown at the edge of a fall-back: size it first.
- Monsters cast at the hero they are fighting, so "casting on you" is a tank's condition.
- Moving one Trait can make another of its slot pointless (gear-steps GS-5). A test keeps the moved Traits over 5% at home.
- Changing a Trait's key, seat or slot moves two server catalogues: run every tools/gen-*.mjs --check. After any Trait line moves, run the purple pair check (very-rares.md) and tell the safety thread.
- tests/lineup-v4.mjs V4-3 is red on v0.3.40 itself. run-smoke ends exit 1 in the cloud only because it can't reach the live server.
