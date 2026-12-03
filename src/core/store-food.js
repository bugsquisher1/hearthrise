// src/core/store-food.js — THE STORE FOOD OF A LEVEL (the designer, lane/pace-20plus, 2026-12-03; docs/design/redesign/12-targets.md 22.8).
// The weakest store food one bite of which heals START_FOOD_PM of a Level's bare health (src/data/start-kit.js), else the strongest. The bar a hero
// never touched buys it (conditions.js heroSlots; the server's twin hr_start_food, 1120-start-food.sql), and a bar that buys less is told
// (src/shell/weak-food.js). PURE ESM, dual-runtime.
import { BASIC_SUPPLIES } from '../data/supply-basics.js';
import { START_BAR, START_FOOD_PM } from '../data/start-kit.js';
import { maxHpFor } from './vitals.js';

const FOODS = BASIC_SUPPLIES.filter((b) => b.kind === 'heal').sort((a, b) => a.heals - b.heals);
/** The store food (its row id) of Level `level`. */
export const storeFoodAt = (level) => (FOODS.find((f) => f.heals * 1000 >= maxHpFor(level, 0) * START_FOOD_PM) || FOODS[FOODS.length - 1]).id;
/** The start bar at Level `level`: START_BAR with its store food slot buying that Level's. */
export const startBarAt = (level) => START_BAR.map((s) => (s.id === 'd_food_store' ? { ...s, action: { ...s.action, id: storeFoodAt(level) } } : s));
