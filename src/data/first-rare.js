// ════════════════════════════════════════════════════════════════════════
// src/data/first-rare.js — A NEW HERO'S FIRST RARE (the designer, lane v0311-rare-rate, 2026-12-13).
//
// v0.3.10 said "Rares from Level 1", but on the real engine a fresh hero's first Rare came about 17 hunted hours in and Levels 1-10 found
// one in 80 hero-hours: pity (src/data/party.js PERSONAL_LOOT) starts at none and its first rolls run at 0.341 x the chance. A hero that
// has never found a Rare now starts its Rare pity `owedPm` thousandths of a find owed, so its first comes about 4 hunted hours in and
// a newcomer four usually sees one in its first hour or two (playtest loop 3, 2026-12-20: at 350, about 9 hours, a blind player's first came
// after the minute it quit). The first find resets the row to 0 like any find, so the long-run
// rate (src/data/drop-hours.js rare everyHours 15) does not move.
// THE SERVER OWNS IT: supabase/migrations/1376-first-rare-sooner.sql seeds hero_pity 'rare' once, when a hero row is made (the twin of
// src/core/first-rare.js freshPity). The edge never reads this file: it reads the seeded row through hr_trait_drops_of like any pity.
// tests/first-rare.mjs holds the first Rare (FR-1), the long run (FR-2) and the twin (FR-3) on the real engine.
//
// PURE ESM. Data only. No import.
// ════════════════════════════════════════════════════════════════════════

export const FIRST_RARE = Object.freeze({ owedPm: 1500 });
