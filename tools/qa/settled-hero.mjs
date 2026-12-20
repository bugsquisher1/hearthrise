// tools/qa/settled-hero.mjs — A HERO WITH SOMETHING TO SHOW: Marlow, Level 25, geared, with gold and goods, every window open to him
// (tools/qa/window-census.mjs, tests/window-rules.mjs). In a local world only (tools/qa/local-world.mjs): it writes to that process's own database.
// mutant-anchors: none — a helper, no guard
/** Makes the hero on `p`'s account and settles him. `fresh`: run while he is still Level 1 with nothing. Returns his user id; reload the page to see it. */
export async function settleHero(p, sql, fresh = async () => {}) {
  await p.createHero('Marlow');
  await fresh();
  const uid = (await sql("select user_id from public.character_names where name = 'Marlow'"))[0].user_id;
  const L = 25;
  await sql('update public.player_state set level_xp = public.hr_char_xp_for_level($2), stamina_ms = 28800000, stamina_at = now() where user_id = $1 and slot = 0', [uid, L]);
  for (const sk of ['melee', 'ranged', 'magic', 'defense', 'woodcutting', 'mining', 'fishing', 'cooking', 'smithing']) {
    await sql(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, $2, public.hr_skill_xp_for_level($2, $3))
      on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [uid, sk, sk === 'melee' || sk === 'defense' ? 27 : 12]).catch((e) => console.log('skill ' + sk + ': ' + e.message));
  }
  await sql('update public.account_wallet set gold = 48250 where user_id = $1', [uid]);
  for (const [slot, item] of Object.entries({ weapon: 'iron_sword', body: 'iron_platebody', helmet: 'iron_helm' })) {
    await sql(`insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id`, [uid, slot, item]).catch((e) => console.log('gear ' + item + ': ' + e.message));
  }
  for (const [item, qty] of [['steel_sword', 1], ['bronze_helm', 2], ['cooked_shrimp', 60], ['raw_shrimp', 120], ['normal_log', 84], ['copper_ore', 95], ['iron_ore', 40], ['coal', 22]]) {
    await sql(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, item, qty]).catch((e) => console.log('bag ' + item + ': ' + e.message));
    await sql('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, $3, now()) on conflict do nothing', [uid, item, qty * 2]).catch(() => {});
  }
  await sql(`update public.player_state set client_state = coalesce(client_state, '{}'::jsonb) || jsonb_build_object('showEveryWindow', jsonb_build_object('on', true, 'at', $2::bigint)) where user_id = $1`, [uid, Date.now()]);
  return uid;
}
