// armory-bids: S-98 the five armory weapons' Shop price against what the vendor and the recipes give back (the reviewer's aid)
import { ITEMS } from '../../../src/data/items.js';
import { SUPPLY_SHOP_OFFERS, SHOP_ARMORY } from '../../../src/data/supply-basics.js';
const cat = await import('../../../supabase/functions/hr-accrue/catalogue.js');
for (const id of SHOP_ARMORY.items) {
  const o = SUPPLY_SHOP_OFFERS.find((x) => x.item === id);
  const it = ITEMS[id];
  console.log(id, 'price', o && o.price, 'book v', it.v, 'iL', it.iL, 'bound', it.bound, 'rarity', it.rarity, 'keys', Object.keys(it).join(','));
}
console.log('catalogue exports', Object.keys(cat).filter((k) => /bid|vend|sell|value/i.test(k)));
