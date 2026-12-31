// ════════════════════════════════════════════════════════════════════════
// src/data/clan-map.js — THE TORN MAP: A CLAN'S TREASURE MAP, ONE SCRAP A MEMBER (supabase/migrations/3902-clan-map.sql).
//
// A member's hunt turns up a map torn in pieces. Each scrap says one true thing about the creature that sits on the treasure, and is seen by the one
// member who holds it until that member shares it. No scrap names the creature alone; together they leave one. A member then picks a creature and digs:
// that many of it defeated in ordinary hunts. The right one opens a chest for everyone who shared a scrap or finished a dig.
//
// The server holds its own copy, written by tools/gen-clan-map.mjs (hr_clan_map_rule, hr_clan_map_foes, hr_clan_map_facts; --check holds them equal).
// Every fact is one the Bestiary states of the creature. PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

/*   scrapsMin/Max  scraps a map is torn in: one a member who hunted lately, never fewer than the least (a small clan holds two each)
     members        members who hunted lately a clan needs before one is found
     activeDays     "lately"
     shareHours     a scrap still held after this long is shared by itself
     days           how long a map lasts
     gapHours       from one map's end to the next one's find
     digHours       from a dig's end to the same account's next
     grounds        the map's creature lives on one of this many of the clan's highest grounds
     alone          one scrap alone leaves at least this many creatures
     caches         sealed caches in each member's chest
     chestHours     one chest an account in this long, whatever clans it was in */
export const CLAN_MAP = Object.freeze({
  switch: 'clan_map',
  scrapsMin: 4, scrapsMax: 6,
  members: 2, activeDays: 7,
  shareHours: 48, days: 7, gapHours: 48, digHours: 20,
  grounds: 4, alone: 3,
  caches: 3, chestHours: 40,
});

/* a dig is about an hour of a full party's hunting: `perHour` a party's kills an hour (tools/real-parties, 2026-12-31: 330 to 800), a creature's by its
   part of the ground's spawns, in fives, never under `least` */
export const CLAN_MAP_DIG = Object.freeze({ perHour: 300, step: 5, least: 10 });

/** Grounds no map leads to: the tutorial's and the three the game keeps for history. */
export const CLAN_MAP_NEVER = Object.freeze(['mill_cellar', 'bramble_edge', 'goblin_warren', 'ridge_camp']);

/** What a scrap can say, in the order the page lists a creature's facts. */
export const CLAN_MAP_FACTS = Object.freeze(['family', 'weapon', 'resists', 'element', 'wards', 'deals', 'ability', 'spawn', 'drop', 'over', 'under', 'tough', 'frail']);
