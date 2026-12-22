// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/mounts.js — THE TOWN MOUNTS ON THE SHELVES (?ui=iron): a shelf of their own at the end of Buy, and one at the counter.
//
// Nothing of it is drawn while the server sends no `mounts` section (the `mounts` switch: session/mount-sections.js mountsOf). A mount is the
// account's, bought once: the counter asks first, sends ONE hr_mount_buy at the price it showed, and the hero on screen rides it. An owned one is
// equipped here on the hero on screen, by the press the Outfit tab has (../character/mount.js). A mount is no item: no tip, no count, no numbers.
// It is drawn from the World's own sheet (assets/world/atlas-mounts.png) at whole px: standing on the shelf, walking at the counter.
// `view.pick` holds 'mount:<id>'; the question is `sc.ask`, held by what it said, so a moved price ends it.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import '../../../data/text/late/mounts.js';
import { IK } from '../../../render/iron-kit.js';
import { mountOf, mountSprite } from '../../../data/mounts.js';
import { say } from '../../../data/lang.js';
import { mountsOf } from '../../../session/mount-sections.js';
import { buyMount, pickMount } from '../../../session/mount-intents.js';
import { nameOf } from '../../../session/item-sections.js';
import { loadAtlasSet } from '../../../world/atlas.js';
import { gold } from '../../../render/format.js';
import { attr } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { runIntent } from '../../intent-words.js';
import { t } from '../../../render/player-text.js';
import { askHtml, heroesOf, pairsHtml, saidHtml } from './parts.js';

const KEY = 'mount:';
/* the 64 px of the 72 px frame every mount stands in, walking east; its feet stay on the bottom row (tests/shop-iron.mjs SI-6 looks at the px) */
const CROP = Object.freeze([8, 6, 64, 64]), STEPS = 8;
const nameFor = (id) => say(mountOf(id).name);

/** The mounts for sale as the shelf reads them: [{ key, id, name, price, owned }], empty while the server sends none. Pure. */
export function mountWares(cs) {
  const m = mountsOf(cs);
  return m ? m.mounts.map((r) => ({ key: KEY + r.id, id: r.id, name: nameFor(r.id), price: r.price, owned: m.owned.includes(r.id) })) : [];
}

/** The picked mount, or null: another ware is picked, or the server no longer sells it. */
export const mountPicked = (cs, view) => mountWares(cs).find((w) => w.key === view.pick) || null;

const pictureHtml = (id, steps) => '<canvas data-mount="' + esc(id) + '" data-steps="' + steps + '" width="' + CROP[2] * steps + '" height="' + CROP[3] + '" aria-hidden="true"></canvas>';

/** One mount on the shelf: its price on the tag, or Owned in its place. */
export function mountWareHtml(w, purse) {
  const label = w.owned ? w.name + ', ' + t('stall.owned') : t('stall.ware', { name: w.name, price: gold(w.price) });
  return '<button type="button" class="sp-ware" data-hs-act="ware" data-offer="' + esc(w.key) + '" aria-label="' + esc(label) + '"><span class="sp-ic">' + pictureHtml(w.id, 1) + '</span><span class="sp-bd">' + esc(w.name) + '</span>'
    + '<span class="sp-pt">' + (w.owned ? '<span class="sp-ok"><i></i>' + esc(t('stall.owned')) + '</span>' : '<span class="sp-tag' + (purse !== null && purse < w.price ? ' is-short' : '') + '">' + gold(w.price) + '</span>') + '</span></button>';
}

/* the question before a purchase, or null once it cannot be made */
const askOf = (st, w) => (!w.owned && st.gold !== null && st.gold >= w.price
  ? { q: t('stall.mount_ask', { mount: w.name, price: gold(w.price) }), rows: [[t('stall.gold_left'), gold(st.gold - w.price)]], yes: t('stall.buy') } : null);
const asking = (st, sc, w) => { const now = sc.ask && sc.ask.key === w.key ? askOf(st, w) : null; return now && JSON.stringify(now) === sc.ask.said ? now : null; };

/** A picked mount's panel and foot. `head` is the counter's own (counter.js headHtml). */
export function mountPickedHtml(ctx, st, sc, w, head) {
  const cs = ctx.character, hero = nameOf(cs) || '', riders = heroesOf(ctx).filter((h) => (mountsOf(h) || {}).riding === w.id).map((h) => nameOf(h) || ''), on = (mountsOf(cs) || {}).riding === w.id;
  const pan = head(w.name, t('stall.mount_type'), t('stall.sec_party')) + '<div class="sp-mount"><div class="sp-paddock"><span>' + pictureHtml(w.id, STEPS) + '</span></div><dl>'
    + [[t('stall.mount_owner'), t('stall.mount_owner_all')], [t('stall.mount_seen'), t('stall.mount_seen_town')], w.owned ? [t('stall.mount_riders'), riders.join(', ')] : [t('stall.mount_auto'), hero]].filter(([, v]) => v)
      .map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></div>';
  const now = sc.pending ? null : asking(st, sc, w);
  if (now) return { pan, foot: askHtml(now) };
  if (sc.ask && !sc.pending) sc.ask = null;
  if (w.owned) return { pan, foot: '<div class="sp-acts">' + IK.btn(on ? t('mounts.worn') : t('controls.equip'), { act: 'mount-equip', primary: !on, off: sc.pending || on, cls: 'is-wide' }) + '</div>' + saidHtml(sc.msg) };
  const short = st.gold === null ? 0 : Math.max(0, w.price - st.gold);
  return { pan, foot: IK.sec(t('stall.sec_purchase')) + pairsHtml([[t('stall.total'), gold(w.price), { tone: 'gold' }], short ? [t('stall.gold_needed'), gold(short), { tone: 'loss' }] : [t('stall.gold_left'), gold(st.gold === null ? null : st.gold - w.price)]])
    + '<div class="sp-acts">' + IK.btn(t('stall.buy_one', { price: gold(w.price) }), { act: 'buy', primary: true, off: sc.pending || !askOf(st, w), cls: 'is-wide' }) + '</div>' + saidHtml(sc.msg) };
}

/** A press at a picked mount's counter. True when it was this one's. */
export function actMount(ctx, st, sc, w, action, repaint) {
  const cs = ctx.character;
  if (action === 'buy') { const now = askOf(st, w); sc.ask = now ? { key: w.key, said: JSON.stringify(now) } : null; sc.msg = ''; repaint(); return true; }
  if (action === 'confirm-no') { sc.ask = null; repaint(); return true; }
  if (action === 'confirm-yes') {
    const go = asking(st, sc, w);
    sc.ask = null;
    if (go && !sc.pending) runIntent(sc, repaint, () => buyMount(ctx.account, cs, w.id, w.price), t('town.buying'), (r) => t('stall.bought_one', { item: w.name, price: gold(r.gold) }), cs); else repaint();
    return true;
  }
  if (action !== 'mount-equip') return false;
  if (w.owned && !sc.pending) runIntent(sc, repaint, () => pickMount(ctx.account, cs, w.id), t('mounts.showing'), () => t('mounts.shown'), cs); else repaint();
  return true;
}

let sheet = null;   // Promise<{ manifest, image }>: the mounts' sheet, asked for with the first mount drawn, once a page

/** The mounts under `root` drawn, each once a canvas. */
export function paintMounts(root, doc) {
  const due = Array.from(root.querySelectorAll('canvas[data-mount]:not([data-drawn])'));
  if (!due.length || !doc.baseURI) return;
  for (const c of due) attr(c, 'data-drawn', '1');
  if (!sheet) sheet = loadAtlasSet({ doc, version: new URL(import.meta.url).searchParams.get('v') || '' }, 'mounts');
  sheet.then(({ manifest, image }) => {
    for (const c of due) {
      const row = manifest.sprites[mountSprite(c.getAttribute('data-mount'))], at = row && row.anims.walk.dirs.e, g = c.getContext('2d');
      if (!at || !g) continue;
      g.imageSmoothingEnabled = false;
      for (let i = 0; i < Number(c.getAttribute('data-steps')); i++) g.drawImage(image, at[i][0] + CROP[0], at[i][1] + CROP[1], CROP[2], CROP[3], i * CROP[2], 0, CROP[2], CROP[3]);
    }
  }).catch(() => { sheet = null; for (const c of due) attr(c, 'data-drawn', null); });   // the next paint asks again
}
