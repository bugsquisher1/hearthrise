// ════════════════════════════════════════════════════════════════════════
// src/shell/market-watch.js — THE WEIGHHOUSE'S NOTICES: A SALE WHILE ONLINE, AND WHILE AWAY.
//
// The seller is paid inside the buyer's transaction, online or not, so the only news is
// the account's own history (hr_market_mine). On sign-in that read is compared with the last
// sale this player was told about (residue `marketSeen`): anything newer is ONE away line,
// "While you were away the Weighhouse sold 4 lots for 1,727 gold. You received 1,657 gold." After that THE SERVER
// TELLS OF EACH SALE AS IT HAPPENS (1803-market-sale-push.sql, SocialSession.onSale), whichever device listed the
// goods: "The Weighhouse sold 1 Iron Platelegs for 240 gold. You received 230.", with the gold already in the purse
// (AccountSession.tellPurse) and nothing read. The same for what else happens without a press: a Wanted met by a seller, goods or gold
// back from an expiry (1804-market-word-push.sql). One the socket missed is asked for, only while the account has a listing
// or a Wanted up and the page is showing. Once every ten minutes, a minute
// after the socket comes back, and once a minute on a page the server cannot tell. An account with nothing
// listed makes no reads at all. The lines go through the alert centre, so they are also the
// chat's System lines. Every number is the server's; nothing here gates or spends anything.
// ════════════════════════════════════════════════════════════════════════
import { marketMine, mineNow } from '../session/market-intents.js';
import { uiIron } from '../render/ui-skin.js';
import { noticesSince, noticeLines } from './market-news.js';
import { noteTradingRules } from './windows/market-door.js';
import { MARKET_TOLD_MAX } from '../session/residue.js';

const EVERY_MS = 60 * 1000;             // a page that is told nothing asks this often
const TOLD_EVERY_MS = 10 * 60 * 1000;   // ...and one the server tells of its sales
const GATHER_MS = 700;                  // the sales of one moment are one notice: a buyer's one order may take several lots
const HEAR_MS = 5 * 1000;   // how soon an answer the open window was given is heard here (no read of its own)

const lengthOf = (list) => (Array.isArray(list) ? list.length : 0);
/* what the account has up: its stacks and its single Rares, and its Wanted */
const upIn = (body) => lengthOf(body.listings) + lengthOf(body.pieces) + lengthOf(body.wanted);

/** Tell the player what they have not heard; mounted once per signed-in page. @returns {{destroy(): void}} */
export function mountMarketWatch(win, account, alerts) {
  let timer = 0, gone = false, told = false, busy = false, open = 0, readAt = 0, heard = null, missed = false, gather = 0;
  const waiting = [];   // rows told of, not said yet
  const social = account.social || null;
  const iron = () => uiIron(win.document);
  const viewed = () => (account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null);
  const seenOf = () => account.characters().reduce((m, c) => {
    const r = c.record && c.record.residue && c.record.residue.marketSeen;
    return Number.isSafeInteger(r) ? Math.max(m, r) : m;
  }, 0);
  /* the rows said as they happened, newer than the last read of the History */
  const toldOf = (c) => (c.record && c.record.residue && c.record.residue.marketTold) || [];
  const toldAt = () => account.characters().flatMap(toldOf);

  async function check() {
    const cs = viewed();
    if (gone || busy || !cs || cs.status === 'closed' || !cs.record) return;
    busy = true;
    const caught = missed;
    readAt = Date.now(); missed = false;
    let r;
    try { r = await marketMine(cs); } catch (e) { r = null; }
    busy = false;
    if (gone) return;
    if (r && r.ok) hear(cs, r.body);
    else missed = missed || caught;
  }

  /* one answer of the account's market: what is up for sale, and what this player was not told yet */
  function hear(cs, body) {
    heard = body;
    /* the rules are the market's, the same for every hero: the bag's List on market reads them (windows/market-door.js tradingShut) */
    for (const c of account.characters()) noteTradingRules(c, body.rules);
    open = upIn(body);
    /* news this page was not told as it happened: the purse is read again too */
    const { rows, newest } = tell(cs, Array.isArray(body.history) ? body.history : []);
    if (rows.length) cs.load();
    if (newest > seenOf()) cs.setResidue('marketSeen', newest);
    for (const c of account.characters()) {
      const later = toldOf(c).filter((at) => at > newest);
      if (later.length < toldOf(c).length) c.setResidue('marketTold', later);
    }
    told = true;
  }

  /* say what this player has not heard of these rows: which they were, and the newest row's time */
  function tell(cs, history) {
    const { rows: since, newest } = noticesSince(history, seenOf()), before = toldAt();
    const rows = since.filter((r) => !before.includes(r.at));
    /* the first read after a load is not a return: a player who only reloaded was told "while you were away" of a sale they were playing through
       (town review). The new interface says the sale itself, true either way. */
    for (const n of noticeLines(rows, !told && !iron())) alerts.say(cs, { id: 'market:' + n.key + '.' + n.at, kind: 'market', session: null, item: n.item, text: n.text });
    return { rows, newest };
  }

  /* A SALE, A WANTED MET OR A RETURN THE SERVER JUST TOLD OF, or null: the inbox was joined again, and one may have been missed. */
  function onSale(sale) {
    if (gone) return;
    if (!sale) { missed = true; return; }
    waiting.push(sale.row);
    open = Math.max(open, 1);   // goods are up, wherever they were listed: the next read says what is left
    if (!gather) gather = win.setTimeout(sayGathered, GATHER_MS);
  }
  function sayGathered() {
    gather = 0;
    if (gone) return;
    const cs = viewed();
    /* before the sign-in read answered, that answer says it: what it told is old by the time these are looked at again */
    if (!told || !cs || cs.status === 'closed' || !cs.record) { gather = win.setTimeout(sayGathered, HEAR_MS); return; }
    /* only a read moves `marketSeen`: a row the socket missed before this one is still to be said */
    const { rows } = tell(cs, waiting.splice(0));
    if (!rows.length) return;
    if (rows.some((r) => r.what !== 'sold' || r.piece)) cs.load();   // the message brings the gold; Storage and the Rares are the hero's own read, a Rare sold leaving them
    const kept = [...toldAt(), ...rows.map((r) => r.at)];
    cs.setResidue('marketTold', kept);
    if (new Set(kept).size > MARKET_TOLD_MAX / 2) check();   // a busy seller's list never fills: a read clears it
  }

  /* A LISTING MADE SINCE THE LAST CHECK IS WATCHED TOO, AND SO IS A SALE THE OPEN WINDOW READ FIRST (town review, Market 1: an account that
     signed in with nothing listed was never told of a sale, and its gold stayed old). The Market reads the account's listings after every press;
     its newest answer is heard here as this watch's own is (market-intents.js mineNow). */
  function hearNewest() {
    const cs = viewed();
    const last = account.characters().map(mineNow).filter(Boolean).sort((a, b) => b.at - a.at)[0];
    if (!busy && last && last.body !== heard && cs && cs.status !== 'closed' && cs.record) hear(cs, last.body);
  }

  function tick() {
    if (gone) return;
    hearNewest();
    const every = social && social.hearsSales && !missed ? TOLD_EVERY_MS : EVERY_MS;
    /* a first read that got no answer is asked again: until one does, a sale can't be told from an old one */
    if ((open > 0 || !told) && !win.document.hidden && Date.now() - readAt >= (told ? every : EVERY_MS)) check();
    timer = win.setTimeout(tick, HEAR_MS);
  }

  /* The first read waits for a hero: the account opens its characters after this mounts. */
  const off = account.subscribe((why) => { if (!told && why === 'opened') check(); });
  const offSale = social && typeof social.onSale === 'function' ? social.onSale(onSale) : null;
  if (viewed()) check();
  timer = win.setTimeout(tick, HEAR_MS);
  return { destroy() { gone = true; win.clearTimeout(timer); win.clearTimeout(gather); for (const f of [off, offSale]) if (typeof f === 'function') f(); } };
}
