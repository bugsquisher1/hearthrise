// ════════════════════════════════════════════════════════════════════════
// services/discord-bot/roles.js — SERVER ROLES EARNED IN THE GAME, kept as the database says (2242-discord-link.sql, 2921-beta-players.sql).
//
// On the database's own call (./feed.js) the bot asks who is owed a change, gives or takes the roles, and says what each member wears now. It only ever
// touches the roles in config.roles: made by tools/discord-bot.local.mjs with no permissions of any kind, so an earned role opens nothing in the server.
// `deps`: { rolesTake(done), role(on, member, roleId) -> 'ok' | 'gone' | 'no', config: { roles: { key: id } } }.
// ════════════════════════════════════════════════════════════════════════

/** The roles a linked player can earn, highest first: what hr_discord_roles_of answers, and how each looks in the server. */
export const ROLES = [
  { key: 'record_holder', name: 'Record Holder', color: 0xe8c547 },
  { key: 'signature_finder', name: 'Signature Finder', color: 0xd9793b },
  { key: 'boss_slayer', name: 'Boss Slayer', color: 0xb5463c },
  { key: 'level_75', name: 'Level 75+', color: 0x9b72d0 },
  { key: 'level_50', name: 'Level 50+', color: 0x4fa8e8 },
  { key: 'level_25', name: 'Level 25+', color: 0x73944c },
  { key: 'level_10', name: 'Level 10+', color: 0xaaa49a },
  /* hours with the game open, twelve a day at most: 500, 200, 75, 25 and 5 (2921-beta-players.sql hr_play_rank). One at a time, the highest */
  { key: 'play_5', name: 'Old Guard', color: 0xc9a24b },
  { key: 'play_4', name: 'Townsfolk', color: 0x5b8fa8 },
  { key: 'play_3', name: 'Regular', color: 0x7a9a4e },
  { key: 'play_2', name: 'Lodger', color: 0xa67c52 },
  { key: 'play_1', name: 'Passerby', color: 0x8f8a80 },
  /* an account made and confirmed before the beta ended (hr_beta_player) */
  { key: 'beta_tester', name: 'Beta Tester', color: 0xd9a441 },
];
const MOVES = 20, REFUSALS = 3;   // changes a call: Discord allows about this many in a few seconds

/** Brings the roles up to date; how many changed. */
export async function syncRoles(deps) {
  const ids = deps.config.roles || {};
  if (!Object.keys(ids).length) return 0;
  const r = await deps.rolesTake([]), done = [];
  let moved = 0, refused = 0;
  for (const m of (r && r.ok && r.members) || []) {
    let has = m.has.slice();
    for (const [on, key] of [...m.drop.map((k) => [false, k]), ...m.add.map((k) => [true, k])]) {
      if (moved >= MOVES) break;
      /* a role this server no longer has is nobody's */
      const said = Object.hasOwn(ids, key) ? await deps.role(on, m.id, ids[key]) : on ? 'skip' : 'ok';
      if (said === 'gone') { has = []; break; }
      if (said === 'no') { refused++; break; }   // this member waits; the next still gets its turn
      if (said === 'ok') { moved++; has = has.filter((k) => k !== key).concat(on ? [key] : []); }
    }
    done.push({ id: m.id, roles: has });
    if (moved >= MOVES || refused >= REFUSALS) break;
  }
  if (done.length) await deps.rolesTake(done);
  return moved;
}
