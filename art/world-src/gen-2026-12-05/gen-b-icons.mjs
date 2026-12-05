import { writeFileSync } from 'node:fs';
const EMB = { description: 'a single ability emblem for an action bar tile, a bold simple symbol drawn in a few colours on a transparent background, no frame, no border, no tile, lit from the upper left, nothing else appears in the frame',
  styles: ['styles/ab-power_strike.png', 'styles/ab-rend.png', 'styles/ab-protective_ward.png', 'styles/ab-spring_tide.png'] };
const em = {
  a: { arcane_barrier: 'a round violet-blue ward of light with a rune ring around its edge', challenge: 'a raised war horn with a short red shout blast from its mouth', circle_of_renewal: 'a ring of green leaves circling a small white light', fireball: 'a round ball of orange fire with a short flame tail', flame_strike: 'a sword blade wreathed in orange flame cutting downward', flame_volley: 'three arrows in a fan, their heads on fire', frost_slam: 'a gauntleted fist striking the ground, a burst of pale blue ice shards around it' },
  b: { gash: 'two deep red diagonal claw-like axe cuts', greater_mend: 'a large green leaf with a bright white plus shape over it', green_sickness: 'a bubbling green flask with a sickly green vapour', hoarfrost: 'a spreading white and pale blue frost crystal', hunters_mark: 'a red target ring with an arrowhead at its centre', power_strike: 'a heavy sword swing with a bright white impact flash at its tip', precision_shot: 'a single arrow flying straight through a small ring' },
  c: { protective_ward: 'a green kite shield with a gold rim', raking_shot: 'three parallel arrows streaking past with red streaks behind them', rend: 'three bleeding red slash marks', spring_tide: 'a curling blue wave', turning_cut: 'a sword sweeping in a full circle with a white arc trail', undertow: 'a dark blue spiral whirlpool' } };
const W8 = ['bierguard_sword', 'iron_warhammer', 'bonesetters_staff', 'duskwood_bow', 'apprentice_staff', 'maple_crossbow', 'bronze_sword', 'cobalt_warhammer'];
const BUST = { description: 'a townsfolk portrait bust for a window, head and shoulders, facing the viewer, 48 px pixel art, dark 1 px outline, lit from the upper left, transparent background, nothing else appears in the frame', slots: 16,
  styles: ['styles/head48-farmhand.png', 'styles/head48-gatekeeper.png', 'styles/head48-drover.png', 'styles/head48-hasks_lookout.png'] };
const crops = { turnip: 'turnip', carrot: 'carrot', wheat: 'wheat', potato: 'potato', tomato: 'tomato vine', pumpkin: 'pumpkin', goldenroot: 'goldenroot, a golden-leaved root herb', moonbloom: 'moonbloom, a pale silver-white night flower', emberfruit: 'emberfruit, a low bush of glowing orange-red fruit' };
const stage = { sprout: (c) => `a tiny ${c} sprout, two or three small leaves, on a small patch of dark tilled farm soil seen from above`, half: (c) => `a half-grown ${c} plant, leaves spreading, no crop showing yet, on a small patch of dark tilled farm soil seen from above`, ripe: (c) => `a ripe ${c} plant ready to harvest, the crop clearly showing, on a small patch of dark tilled farm soil seen from above` };
const cropStyles = ['turnip', 'carrot', 'wheat', 'pumpkin'];
const G = { description: 'a single game item icon, 32 px pixel art, dark 1 px outline, lit from the upper left, transparent background, nothing else appears in the frame', groups: {
  'b46-a': { ...EMB, items: em.a }, 'b46-b': { ...EMB, items: em.b }, 'b46-c': { ...EMB, items: em.c },
  'b48-wands': { styles: W8, items: {
    duskwood_wand: 'a short wand of dusky purple-brown wood drawn corner to corner, a carved crescent head, a wrapped grip',
    runewood_wand: 'a short pale wand drawn corner to corner, glowing blue runes cut along it, a wrapped grip',
    chandlers_wand: 'a short wand drawn corner to corner made like a tall thin taper candle, a small flame at the tip, a wax-dripped grip',
    kindling_wand: 'a short wand drawn corner to corner made of a bundle of bound kindling twigs, an ember glowing at the tip',
    lamplighters_wand: 'a short brass lamplighter rod wand drawn corner to corner, a small hooked lamp cap at the tip with a warm glow',
    sextons_wand: 'a short black wand drawn corner to corner, a tiny iron bell hanging at its head, a grave-cloth wrapped grip' } },
  'b48-bows': { styles: W8, items: {
    yew_bow: 'a dark red-brown yew longbow drawn corner to corner, thick limbs, a leather grip, a taut pale string',
    rowan_bow: 'a rowan wood bow drawn corner to corner, thick limbs, red berry beads at the grip, a taut string',
    maple_bow: 'a pale golden maple bow drawn corner to corner, thick limbs, a green wrapped grip, a taut string',
    juniper_bow: 'a grey-green juniper bow drawn corner to corner, thick twisted limbs, a blue bead at the grip',
    practice_bow: 'a plain short practice bow drawn corner to corner, thick pale limbs, a cloth grip',
    fowling_bow: 'a short fowling bow drawn corner to corner, thick limbs, a feather tied at the grip',
    willow_longbow: 'a long willow bow drawn corner to corner, pale thick limbs, a green cord grip',
    runewood_bow: 'a pale runewood bow drawn corner to corner, thick limbs with glowing blue runes' } },
  'b48-rings': { styles: ['cobalt_ring', 'ember_ring', 'dawn_ring'], items: {
    copper_ring: 'a large copper ring seen at an angle, a visible round orange-brown stone, a dark shadow line under the band',
    cobalt_ring: 'a large cobalt-blue steel ring seen at an angle, a visible deep blue stone, a dark shadow line under the band',
    wolfram_ring: 'a large heavy dark grey wolfram ring seen at an angle, a visible white stone, a dark shadow line under the band',
    ember_ring: 'a large red-gold ring seen at an angle, a visible glowing orange ember stone, a dark shadow line under the band',
    dawn_ring: 'a large pale gold ring seen at an angle, a visible pale yellow dawn stone, a dark shadow line under the band',
    spellstone_ring: 'a large silver ring seen at an angle, a visible violet spellstone with a tiny rune, a dark shadow line under the band' } },
  'b48-earrings': { styles: ['cobalt_earrings', 'ember_earrings', 'dawn_earrings'], items: {
    cobalt_earrings: 'a pair of large cobalt steel hook earrings, each with a visible deep blue stone drop',
    wolfram_earrings: 'a pair of large dark grey wolfram hook earrings, each with a visible white stone drop',
    ember_earrings: 'a pair of large red-gold hook earrings, each with a visible glowing orange stone drop',
    dawn_earrings: 'a pair of large pale gold hook earrings, each with a visible pale yellow stone drop',
    dragon_gem_earrings: 'a pair of large dark gold hook earrings, each with a visible red dragon gem drop' } },
  'b48-samite': { styles: ['samite_body', 'samite_helmet', 'samite_boots'], items: Object.fromEntries(['belt', 'body', 'boots', 'cloak', 'gloves', 'helmet', 'pants'].map((p) => ['samite_' + p, `a samite cloth ${p === 'body' ? 'robe' : p === 'helmet' ? 'hood' : p}, rich white and pale gold silk with deep folds, a gold trim line, a second darker value in the folds`])) },
  'b48-cerecloth': { styles: ['cerecloth_body', 'cerecloth_helmet', 'cerecloth_boots'], items: Object.fromEntries(['belt', 'body', 'boots', 'cloak', 'gloves', 'helmet', 'pants'].map((p) => ['cerecloth_' + p, `a cerecloth ${p === 'body' ? 'robe' : p === 'helmet' ? 'hood' : p}, waxed burial linen in pale grey-yellow, wound in bands with folds, a dark trim line, a second darker value in the folds`])) },
  'b48-eelskin': { styles: ['eelskin_body', 'eelskin_helmet', 'eelskin_boots'], items: Object.fromEntries(['belt', 'body', 'boots', 'gloves', 'helmet', 'pants'].map((p) => ['eelskin_' + p, `an eelskin ${p === 'body' ? 'jerkin' : p === 'helmet' ? 'cap' : p}, glossy dark green-brown eel leather with a sheen, stitched seams, a trim line, a second lighter value along the sheen`])) },
  'b47-busts-a': { ...BUST, items: { shopkeeper: 'a plump cheerful shopkeeper, a flat cap, a striped apron over a green shirt, rosy cheeks', arms_master: 'a grizzled arms master, a short grey beard, a broken nose, a padded gambeson with a sword belt strap over the shoulder', gate_sergeant: 'a gate sergeant, an open iron kettle helm, a red tabard over mail, a thick dark moustache', town_crier: 'a town crier, a tricorn hat with a feather, a bright red coat, a brass handbell held up beside his face' } },
  'b47-busts-b': { ...BUST, items: { smith: 'a broad blacksmith woman, short dark hair tied back, a soot-smudged face, a thick leather apron, bare strong arms', recruit_sword: 'a young sword recruit, short hair, a dented open helm, a simple mail coif', recruit_club: 'a stocky club recruit, a shaved head, a thick neck, a padded leather jerkin', recruit_axes: 'a wild dual axe recruit, braided red hair, fur on the shoulders, a scar across the cheek' } },
  'b47-busts-c': { ...BUST, items: { recruit_ranged: 'a ranger recruit, a green hood down, a quiver strap across the chest, sharp eyes', recruit_destruction: 'a young mage recruit, a dark blue hood up, a faint orange glow under the chin', recruit_shield: 'a shield recruit, a heavy round iron helm, a broad jaw, a steel gorget', recruit_restoration: 'a healer recruit, a white linen headscarf, a green sash, a calm kind face' } },
  'b47-crops-sprout': { styles: cropStyles, items: Object.fromEntries(Object.entries(crops).map(([k, c]) => [k + '_sprout', stage.sprout(c)])) },
  'b47-crops-half': { styles: cropStyles, items: Object.fromEntries(Object.entries(crops).map(([k, c]) => [k + '_half', stage.half(c)])) },
  'b47-crops-ripe': { styles: cropStyles, items: Object.fromEntries(Object.entries(crops).map(([k, c]) => [k + '_ripe', stage.ripe(c)])) },
  'b47-badges': { styles: ['copper_ring', 'hunter_necklace', 'bronze_gauntlets'], description: 'a single small title badge emblem, 32 px pixel art, a bold readable object, dark 1 px outline, lit from the upper left, transparent background, nothing else appears in the frame', items: {
    badge_rat_tail: 'a rat tail tied in a knot', badge_wolf_fang: 'a single large wolf fang on a cord', badge_wardens_horn: "a warden's curved hunting horn with a brass rim", badge_broken_crown: 'a small broken gold crown, one point snapped off', badge_pot_lid: 'a dented copper pot lid with a handle', badge_sewer_key: 'a rusty iron sewer key with a square bow', badge_slag_hammer: 'a small smith hammer crusted with dark slag' } } } };
writeFileSync('b-icons.json', JSON.stringify(G, null, 1)); console.log(Object.keys(G.groups).length, 'groups');
