// src/data/checks/index.js: every row check of the hunt's data, asked at once by tools/gen-ground-stats.mjs --check (the Talents', the time blocks',
// the work day's and the imbuements' are asked by their own generators). Never by the game or the server's engine. Pure ESM.
import { ITEMS } from '../items.js';
import { MONSTERS } from '../monsters.js';
import { validate as abilities } from './abilities.js';
import { validate as auras } from './auras.js';
import { validate as conditionMetrics } from './condition-metrics.js';
import { validate as consumables } from './consumables.js';
import { validate as elements } from './elements.js';
import { validate as huntGrounds } from './hunt-grounds.js';
import { validate as huntRoles } from './hunt-roles.js';
import { validate as monsterSpells } from './monster-spells.js';
import { validate as runes } from './runes.js';
import { validate as statuses } from './statuses.js';

/** Every problem with the rows a hunt reads, each with its table's name. Empty = valid. */
export const rowProblems = () => Object.entries({ abilities: abilities(), auras: auras(), 'condition metrics': conditionMetrics(), consumables: consumables(),
  elements: elements(), 'hunting grounds': huntGrounds(), 'hunt roles': huntRoles(), 'monster spells': monsterSpells(MONSTERS), runes: runes(ITEMS), statuses: statuses() })
  .flatMap(([table, list]) => list.map((why) => table + ': ' + why));
