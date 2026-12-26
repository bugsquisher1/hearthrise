// tools/real-parties/copy.mjs — A LIVE READ INTO parties.json, WITH NOBODY'S NAME ON IT.
//
//   node tools/real-parties/copy.mjs read.json perks.json     write parties.json beside this file (raw reads stay off the repository)
//   node tools/real-parties/copy.mjs read.json perks.json --check live.json     play each hunt on from the read's own instant and compare with the journal
//
// read.json   [{ iid, risk, r }]: `select i.id iid, i.risk, public.hr_hunt_instance_read(s.user_id, s.slot) r` for one open member of each open hunt
// perks.json  { "user:slot": hr_perks_of(user, slot) } for every open member
// live.json   { iid: { to, kills, levelXp } }: player_ledger `combat` rows from the read's settled_to to `to`, kills of one member, Level XP of all
// All three are read in a READ ONLY transaction (CLAUDE.md section 2).
import { isMain } from '../../tests/_is-main.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGame, play } from './run.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** The part of a hero's state the settle reads: never a name, a mail or a purse. */
const STATE = ['ok', 'buffs', 'skills', 'talents', 'version', 'equipment'];

export async function anonymous(rows, perks, G) {
  const out = rows.map((row) => {
    const read = structuredClone(row.r), lines = {};
    read.instance.world = null; delete read.instance.secret;
    for (const m of read.members) {
      lines[m.user + ':' + m.slot] = perks[m.user + ':' + m.slot];
      const s = m.state;
      m.state = { ...Object.fromEntries(STATE.filter((k) => k in s).map((k) => [k, s[k]])), inventory: {},
        state: { hp: s.state.hp, gold: 0, level_xp: s.state.level_xp, bank_cap: s.state.bank_cap } };
      if (m.drops) delete m.drops.seen;
    }
    return { hunt: read.instance.hunt, levels: read.members.map((m) => G.XP.charLevelFromXp(Number(m.state.state.level_xp) || 0)), read, perks: lines };
  }).sort((a, b) => Math.max(...a.levels) - Math.max(...b.levels) || (a.hunt < b.hunt ? -1 : 1));
  out.forEach((p, i) => { p.id = 'P' + (i + 1); });
  /* every id becomes a made one, the same id the same way everywhere */
  const ids = new Map();
  return JSON.parse(JSON.stringify(out.map(({ id, hunt, levels, read, perks: k }) => ({ id, hunt, levels, read, perks: k })))
    .replace(UUID, (u) => { const k = u.toLowerCase(); if (!ids.has(k)) ids.set(k, '00000000-0000-4000-8000-' + String(ids.size + 1).padStart(12, '0')); return ids.get(k); }));
}

async function main() {
  const [readFile, perksFile] = process.argv.slice(2), at = process.argv.indexOf('--check'), root = process.argv.indexOf('--root');
  const rows = JSON.parse(readFileSync(readFile, 'utf8')), perks = JSON.parse(readFileSync(perksFile, 'utf8'));
  const G = await loadGame(resolve(root > 0 ? process.argv[root + 1] : join(HERE, '..', '..')));
  if (at < 0) { const p = await anonymous(rows, perks, G); writeFileSync(join(HERE, 'parties.json'), JSON.stringify(p) + '\n'); console.log(p.map((x) => x.id + ' ' + x.hunt + ' ' + x.levels).join('\n')); return; }
  const live = JSON.parse(readFileSync(process.argv[at + 1], 'utf8'));
  let bad = 0;
  for (const row of rows) {
    const want = live[row.iid]; if (!want) continue;
    const from = Number(row.r.instance.settled_to_ms), got = await play(G, { id: row.iid.slice(0, 4), read: row.r, perks }, { exact: true, stance: row.risk, hours: (Date.parse(want.to) - from) / 3600000 });
    const kills = got.log.reduce((n, w) => n + w.kills, 0), xp = got.log.reduce((n, w) => n + w.lx, 0), same = kills === want.kills && xp === want.levelXp;
    if (!same) bad++;
    console.log(row.r.instance.hunt.padEnd(20), ((Date.parse(want.to) - from) / 60000).toFixed(0).padStart(4) + ' min', 'kills', kills, 'live', want.kills, 'Level XP', xp, 'live', want.levelXp, same ? 'the same' : 'APART');
  }
  process.exitCode = bad ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
