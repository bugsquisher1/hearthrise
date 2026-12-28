// tests/_lent-buffs.mjs — A LONG BUFF LENT TO A FOOD, for a test. No food in the game carries one since 2026-12-27 (tools/gen-catalogues.mjs
// BUFF_FOODS), while hr_apply, the buff queue, the `eat` verb and an item's card still play one, so what guards them lends it.
//
//   lendBuffs(items, rows, query)   `rows` { item id: [type, magnitude, durationMs] } onto `items` (the ITEMS the code under test reads) and,
//                                   given `query(sql, params)`, onto the server's list hr_item_buffs. Judge the real lists BEFORE it.
export async function lendBuffs(items, rows, query = null) {
  for (const [id, [type, magnitude, durationMs]] of Object.entries(rows)) {
    items[id].buff = { type, magnitude, durationMs };
    if (query) await query(`insert into public.hr_item_buffs (item_id, type, magnitude, duration_ms) values ($1, $2, $3, $4)
      on conflict (item_id) do update set type = excluded.type, magnitude = excluded.magnitude, duration_ms = excluded.duration_ms`, [id, type, magnitude, durationMs]);
  }
}
