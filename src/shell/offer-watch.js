// ════════════════════════════════════════════════════════════════════════
// src/shell/offer-watch.js — A TRADE OFFER SAYS IT ARRIVED.
//
// The designer, 2026-11-29 (CONFLICTS.md (9)): "A reserved offer the friend never sees is a dead order". An offer made to or by
// this account rides the inbox's one nudge (1095-offer-nudge.sql on 1091's sender: nothing in it but "read yourself"), so this
// watch answers each coalesced burst (SocialSession.onNudge) with ONE hr_offer_view, one in flight and at most one waiting, and
// reads once when the first hero opens (an offer made while the game was closed). What it says is the account's one view
// (offer-view.js onOffers), whoever read it, the Trade tab included. The offers this page had not spoken for become ONE line
// in the server's names, with Open Trade (the Weighhouse on its Trade tab):
//   one offer    "Wren offered you 5 Iron Ore"
//   several      "3 trade offers for you"   (every offer waiting, so a reload counts what is there, not what is new)
// A line goes as soon as no offer it spoke for is listed (taken, declined, canceled, sent home by the sweep), wherever that was
// done. It is said once per hero (the alerts' seen list), and it waits for an answer, so it does not fade. Nothing here gates,
// spends or decides anything.
// ════════════════════════════════════════════════════════════════════════
import { readOffers } from '../session/offer-intents.js';
import { onOffers, offersNow } from '../session/offer-view.js';
import { offersOf } from './market-news.js';
import { itemNameFor } from './widgets/bits.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';

/** @returns {{destroy(): void}} */
export function mountOfferWatch(account, alerts) {
  const told = new Set();   // the offers this page has spoken for, or found already said
  let busy = false, again = false, gone = false, opened = false;
  const viewed = () => (account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null);

  /* ONE READ AT A TIME: a nudge while one is out waits for it, and any number of them read once more after it. */
  async function read() {
    if (gone) return;
    if (busy) { again = true; return; }
    const cs = viewed();
    if (!cs || cs.status === 'closed') return;
    busy = true;
    try { await readOffers(account, cs); } catch (e) { /* the next nudge, (re)join or open reads again */ }
    busy = false;
    if (again && !gone) { again = false; read(); }
  }

  function heard(body) {
    const view = offersOf(body);
    if (!view) return;
    const listed = new Set(view.forYou.map((o) => o.id));
    for (const a of alerts.list()) if (a.kind === 'offer' && !(a.offers || []).some((id) => listed.has(id))) alerts.dismiss(a.key);
    const cs = viewed();
    if (!cs) return;
    const fresh = view.forYou.filter((o) => !told.has(o.id));
    if (!fresh.length) return;
    for (const o of fresh) told.add(o.id);
    const one = fresh.length === 1 ? fresh[0] : null;
    alerts.say(cs, { id: 'offer:' + fresh[0].id, kind: 'offer', session: null, offers: fresh.map((o) => o.id),
      text: one ? t('shop.offer_alert', { name: one.who, qty: whole(one.qty), item: itemNameFor(one.item, one.qty) })
        : t('shop.offer_alert_many', { count: view.forYouTotal }) });
  }

  const offView = onOffers(account, heard);
  const social = account.social;
  const offNudge = social && typeof social.onNudge === 'function' ? social.onNudge(read) : () => {};
  /* The first read waits for a hero: the account opens its characters after this mounts. */
  /* ...unless the page's start read already carried the view (hr_boot social.offers, 1183-boot-one-read.sql: SocialSession.start) */
  const offAccount = account.subscribe((why) => { if (!opened && why === 'opened') { opened = true; if (!offersNow(account)) read(); } });
  const now = offersNow(account);
  if (now) heard(now);
  if (viewed()) { opened = true; read(); }
  return { destroy() { gone = true; offView(); offNudge(); if (typeof offAccount === 'function') offAccount(); } };
}
