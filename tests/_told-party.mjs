// tests/_told-party.mjs: A PARTY IS TOLD BEFORE A START THAT CAN KILL (1912-party-told-before-bold.sql), the press as every door's own test makes it.
//
// pressTold(db, press): press; where the party's other players are told first (`party_told`), the wait is moved over and the press goes again,
// as the page does it. pressTold(db, press, look): the same, and what is wrong with the refusal: it must name who was told and a wait of ten seconds at
// most, leave each of them one line, and move nothing `look` reads (the purse, the bag, who is out).

const linesOf = async (db) => (await db.query("select user_id, slot, hunt_id, risk from public.party_notices where kind = 'ground_warn' and at > now() - interval '2 minutes' order by 1, 2")).rows;

export async function pressTold(db, press, look = null) {
  const was = look ? JSON.stringify(await look()) : '', lines = look ? (await linesOf(db)).length : 0;
  const first = await press();
  if (!first || first.error !== 'party_told') return look ? { made: first, wrong: 'the party was not told first: ' + JSON.stringify(first).slice(0, 160) } : first;
  const wrong = [];
  if (look) {
    if (!Array.isArray(first.seats) || !first.seats.length || !first.seats.every((s) => s.name)) wrong.push('nobody is named: ' + JSON.stringify(first));
    if (!(first.wait_ms > 0 && first.wait_ms <= 10000)) wrong.push('the wait is ' + first.wait_ms + ' ms');
    if (JSON.stringify(await look()) !== was) wrong.push('it moved ' + was + ' to ' + JSON.stringify(await look()));
    if ((await linesOf(db)).length - lines !== (first.seats || []).length) wrong.push('it left ' + JSON.stringify(await linesOf(db)));
  }
  /* each friend's open page reads its line at once, and its ten seconds pass (hr_load's own stamp: tests/party-flow.mjs PF-TOLD) */
  await db.query("update public.party_notices set at = at - interval '10 seconds', read_at = coalesce(read_at, now()) - interval '10 seconds' where kind = 'ground_warn'");
  const made = await press();
  if (look && (await linesOf(db)).length - lines !== (first.seats || []).length) wrong.push('the press that went told them again');
  return look ? { made, wrong: wrong.join('; ') } : made;
}
