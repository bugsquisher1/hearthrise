// src/session/account-items.js — the account-wide item search's answer, read (AccountSession.findItems).
// Pure: the server's hr_account_items rows, kept only when well formed. The Storage is the ACCOUNT's, so its
// rows carry no slot and no name; a bag or worn row names its character.

/** The rows of an hr_account_items answer ({ ok, body, error }): { ok, rows, error? }; anything unknown is an empty list. */
export function itemRowsOf(ans) {
  const b = ans.body;
  if (!ans.ok || !b || b.ok !== true || !Array.isArray(b.rows)) return { ok: false, rows: [], error: (b && b.error) || ans.error || 'refused' };
  const rows = [];
  for (const r of b.rows.slice(0, 200)) {
    if (!r || typeof r.item !== 'string' || !/^[a-z0-9_]{1,64}$/.test(r.item)) continue;
    if (!Number.isSafeInteger(r.qty) || r.qty < 1 || !['bag', 'bank', 'worn'].includes(r.where)) continue;
    if (r.where === 'bank' ? r.slot !== null : !Number.isInteger(r.slot)) continue;
    rows.push({ slot: r.slot, name: r.where !== 'bank' && typeof r.name === 'string' ? r.name.slice(0, 40) : null, item: r.item, qty: r.qty, where: r.where });
  }
  return { ok: true, rows };
}
