// ════════════════════════════════════════════════════════════════════════
// src/shell/market-watch.js — THE WEIGHHOUSE'S NOTICES: A SALE WHILE ONLINE, AND WHILE AWAY.
//
// The seller is paid inside the buyer's transaction, online or not, so the only news is
// the account's own history (hr_market_mine). On sign-in that read is compared with the last
// sale this player was told about (residue `marketSeen`): anything newer is ONE away line,
// "While you were away the Weighhouse sold 4 lots for 1,727 gold. You received 1,657 gold." After that, only while
// the account has a listing up and the page is showing, one read a minute: a sale reads
// "The Weighhouse sold 1 Iron Platelegs for 240 gold. You received 230." and the purse is
// re-read from the server. Goods back from an expiry say so too. An account with nothing
// listed makes no reads at all. The lines go through the alert centre, so they are also the
// chat's System lines. Every number is the server's; nothing here gates or spends anything.
// ════════════════════════════════════════════════════════════════════════
import { marketMine, mineNow } from '../session/market-intents.js';
import { uiIron } from '../render/ui-skin.js';
import { noticesSince, noticeLines } from './market-news.js';
import { noteTradingRules } from './windows/market-door.js';

const EVERY_MS = 60 * 1000;
const HEAR_MS = 5 * 1000;   // how soon an answer the open window was given is heard here (no read of its own)

const lengthOf = (list) => (Array.isArray(list) ? list.length : 0);
/* what the account has up for sale: its stacks and, under the new interface, its single Rares */
const upIn = (body, rares) => lengthOf(body.listings) + (rares ? lengthOf(body.pieces) : 0);

/** Tell the player what they have not heard; mounted once per signed-in page. @returns {{destroy(): void}} */
export function mountMarketWatch(win, account, alerts) {
  let timer = 0, gone = false, told = false, busy = false, open = 0, readAt = 0, heard = null;
  const iron = () => uiIron(win.document);
  const viewed = () => (account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null);
  const seenOf = () => account.characters().reduce((m, c) => {
    const r = c.record && c.record.residue && c.record.residue.marketSeen;
    return Number.isSafeInteger(r) ? Math.max(m, r) : m;
  }, 0);

  async function check() {
    const cs = viewed();
    if (gone || busy || !cs || cs.status === 'closed' || !cs.record) return;
    busy = true;
    readAt = Date.now();
    let r;
    try { r = await marketMine(cs); } catch (e) { r = null; }
    busy = false;
    if (gone || !r || !r.ok) return;
    hear(cs, r.body);
  }

  /* one answer of the account's market: what is up for sale, and what this player was not told yet */
  function hear(cs, body) {
    heard = body;
    /* the rules are the market's, the same for every hero: the bag's List on market reads them (windows/market-door.js tradingShut) */
    for (const c of account.characters()) noteTradingRules(c, body.rules);
    open = upIn(body, iron());
    const history = Array.isArray(body.history) ? body.history : [];
    const seen = seenOf();
    const { rows, newest } = noticesSince(history, seen);
    if (rows.length) {
      /* the first read after a load is not a return: a player who only reloaded was told "while you were away" of a sale they were playing through
         (town review). The new interface says the sale itself, true either way. */
      for (const n of noticeLines(rows, !told && !iron())) alerts.say(cs, { id: 'market:' + n.key + '.' + n.at, kind: 'market', session: null, item: n.item, text: n.text });
      cs.setResidue('marketSeen', newest);
      cs.load();
    }
    told = true;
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
    if (iron()) hearNewest();
    if (open > 0 && !win.document.hidden && (!iron() || Date.now() - readAt >= EVERY_MS)) check();
    timer = win.setTimeout(tick, iron() ? HEAR_MS : EVERY_MS);
  }

  /* The first read waits for a hero: the account opens its characters after this mounts. */
  const off = account.subscribe((why) => { if (!told && why === 'opened') check(); });
  if (viewed()) check();
  timer = win.setTimeout(tick, iron() ? HEAR_MS : EVERY_MS);
  return { destroy() { gone = true; win.clearTimeout(timer); if (typeof off === 'function') off(); } };
}
