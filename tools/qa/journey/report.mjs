#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/journey/report.mjs — WHAT EACH VISIT OF A MOCK PLAYER HELD THAT WAS NEW, AND THE STRETCHES THAT HELD NOTHING (run.mjs's files, read).
//
//   node tools/qa/journey/report.mjs DIR|FILE...  [--json]
//
// A visit's NEWS is every first since the last visit ended: a ground, a creature, a Trait, a piece worn of a new base (a finer make of a piece
// already worn is no news), a Tower record, a buy, a chest, a called boss, a job. A Level is listed, never counted: every visit has some.
// MEASURED: all of it. A visit is QUIET when it holds no ground, creature, piece or buy, and EMPTY when it holds no news at all. Whether a
// quiet visit bores anyone is the reader's guess; the tool does not make it.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), asJson = process.argv.includes('--json');
const files = args.flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => join(a, f)) : [a]));
const base = (id) => String(id).replace(/_(fine|fitted|reinforced)$/, '');
const BIG = new Set(['ground', 'monster', 'gear', 'bought', 'boss_call', 'recruits']);
const REPEATS = new Set(['chest', 'task_paid', 'boss_call', 'hours_bought', 'cache']);   // paid each time: counted, not a first

export function readRun(r) {
  const seen = new Set(), visits = [];
  for (const v of r.visits) {
    const news = [], paid = {};
    for (const e of r.events) {
      if (e.visit !== v.no && !(e.visit === v.no - 1 && !e.online)) continue;
      if (e.kind === 'item' || e.kind === 'level' || e.kind === 'level_lost') continue;
      const key = e.kind + ':' + base(e.what);
      if (REPEATS.has(e.kind)) paid[e.kind] = (paid[e.kind] || 0) + 1;
      if (seen.has(key)) continue;
      seen.add(key);
      if (e.kind !== 'cache' && e.kind !== 'task_paid' && e.kind !== 'hours_bought') news.push({ kind: e.kind, what: base(e.what) });
    }
    const buy = v.leave.buys.filter((b) => b.gold);
    visits.push({ no: v.no, day: +(v.min / 1440).toFixed(1), stayed: v.stayed, level: [v.arrive.levels[0], v.leave.levels[0]], gold: [v.arrive.gold, v.leave.gold], stamina: v.leave.stamina[0], out: v.out, hunt: v.leave.hunting[0], depth: v.leave.step[0],
      nextBuy: buy.length ? { title: buy[0].title, gold: Math.max(...buy.map((b) => b.gold)), short: buy.some((b) => b.short) } : null,
      news, paid, state: news.length === 0 ? 'EMPTY' : news.some((n) => BIG.has(n.kind)) ? '' : 'QUIET' });
  }
  const ends = {};
  for (const h of r.hunts) if (h.slot === 0) { const k = h.hunt + ' ' + h.end; ends[k] = (ends[k] || 0) + 1; }
  return { who: r.who, says: r.says, way: r.way, days: +(r.at.min / 1440).toFixed(1), hunted: r.at.hunted, screen: r.at.screen, level: r.visits.length ? r.visits.at(-1).leave.levels : [], lost: r.events.filter((e) => e.kind === 'level_lost').length, visits, ends };
}

const runs = files.map((f) => readRun(JSON.parse(readFileSync(f, 'utf8'))));
if (asJson) console.log(JSON.stringify(runs));
else for (const r of runs) {
  console.log(`\n${r.who} (${r.says}; ${r.way}): ${r.days} days, ${r.screen} min at the screen, ${r.hunted} h hunted, Levels ${r.level}, Levels lost ${r.lost}`);
  for (const v of r.visits) {
    const by = {};
    for (const n of v.news) (by[n.kind] ||= []).push(n.what);
    console.log(` day ${v.day} ${String(v.stayed).padStart(5)} min  L${v.level.join('-')}  ${Math.round(v.gold[0] / 1000)}k to ${Math.round(v.gold[1] / 1000)}k gp  ${v.hunt || 'town, ' + v.out} ${v.depth ?? ''}  next ${v.nextBuy ? v.nextBuy.title + (v.nextBuy.short ? ' SHORT' : '') : 'none'}  ${v.state}\n     `
      + Object.entries(by).map(([k, w]) => k + ' ' + (k === 'tower' ? w.at(-1) : w.length > 5 ? w.length : w.join(', '))).join('; ') + (Object.keys(v.paid).length ? '  paid ' + JSON.stringify(v.paid) : ''));
  }
  console.log(' hunts: ' + Object.entries(r.ends).map(([k, n]) => k + ' x' + n).join(', '));
}
