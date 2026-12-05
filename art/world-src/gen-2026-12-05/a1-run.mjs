import { call, poll, get, balance, bytes, opaqueCrop, palette, save, encodePNG, join } from './plx.mjs';
import { writeFileSync } from 'node:fs';
const DIR = 'a1-signatures';
const ITEMS = '../../../assets/icons-bundle/pixel/items/';
const styles = ['bronze_rimmed_shield', 'bierguard_sword', 'bronze_gauntlets', 'bonesetters_staff'];
const style_images = styles.map((s) => { const im = opaqueCrop(ITEMS + s + '.png'); return { type: 'base64', base64: encodePNG(im).toString('base64'), format: 'png', _wh: [im.width, im.height] }; });
const pal = palette();
const items = {
  bannermans_pavise: 'a tall standing pavise shield, painted in vertical halves of deep red and bone white, a raised centre ridge, a small red pennon on a short staff over its top edge',
  pikemans_gauntlets: 'one heavy iron gauntlet with flared cuff and riveted plates, the knuckles scorched and glowing ember orange, a frayed red cord at the wrist',
  barrow_knights_blade: 'an old straight longsword with a broad dark iron blade, a bronze crossguard shaped like a curled barrow-mound arch, a pale bone grip, a faint pale blue sheen down the fuller',
  bargemans_pole: 'a long wooden barge pole held diagonally, iron-shod hook at the top end, a coil of rope wound under the hook, a small green-glass lantern charm hanging from it',
  cairn_belt: 'a thick leather belt coiled in a loop, its buckle a cluster of stacked grey cairn stones bound with bronze wire, one stone carved with a pale rune',
};
const ids = Object.keys(items);
const item_descriptions = [...ids, ...ids, ...ids].map((k) => items[k]);
const body = {
  description: 'a single game item icon, top-down item view, 32 px pixel art, dark 1 px outline, lit from the upper left, transparent background, named relic gear',
  view: 'top-down',
  style_images: style_images.map(({ _wh, ...s }) => s),
  item_descriptions,
  target_palette: { colors: pal.colors, name: pal.id },
};
const r = await call('/create-1-direction-object', body, 25);
console.log(JSON.stringify({ ok: r.ok, before: r.before, status: r.status, error: r.error, res: r.res }, null, 1).slice(0, 1500));
writeFileSync(join(DIR, '_call.json'), JSON.stringify({ styles, style_wh: style_images.map((s) => s._wh), ids, item_descriptions, before: r.before, res: r.res, error: r.error }, null, 1));
