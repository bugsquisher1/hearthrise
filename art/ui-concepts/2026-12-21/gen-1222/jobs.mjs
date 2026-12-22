// every take of the 2026-12-22 queue. A job: block key, asset, take, size, prompt. Seeds are fixed here.
import {readFileSync} from 'node:fs';import {decodePNG} from '../../../../tools/world-art/png.mjs';
export const HUD=JSON.parse(readFileSync(new URL('../gen-hud/manifest.json',import.meta.url))).palette;
const refCols=id=>{const i=decodePNG(readFileSync(new URL(`ref/${id}.png`,import.meta.url))),s=new Set;for(let q=0;q<i.data.length;q+=4)if(i.data[q+3])s.add('#'+[...i.data.subarray(q,q+3)].map(v=>v.toString(16).padStart(2,'0')).join(''));return[...s]};
const uniq=a=>[...new Set(a)];
export const BLOCKS={work:{dir:'gen-work',cap:45,scale:5},book:{dir:'book/illus',cap:108,scale:3},market:{dir:'gen-market',cap:85,scale:5},character:{dir:'character/gen-icons',cap:80,scale:6}};
export const TOTAL_CAP=321;
const LOOK=' Light from the upper left, crisp hard pixels, no anti-aliasing, no glow, no halo, no letters, no numbers.';
const W=' Pixel art game UI object, dark fantasy, handcrafted, restrained, hard pixels, dark outline, transparent background, no text. Side view at a slight three-quarter angle, standing on a thin dark stone floor strip along the bottom edge, nothing else.'+LOOK;
const J=[];const add=(block,asset,size,prompt,takes,o={})=>{for(const n of takes)J.push({key:`${asset}:${n}`,block,asset,take:n,size,prompt:prompt+(o.tail??''),seed:2200+n,palette:o.palette||HUD,ref:o.ref,est:size[0]*size[1]>9216||size[0]>96?6:5})};
const w={
'kitchen-t1':'a small clay bread oven, rough grey fieldstone body, a low dark arched mouth with a few orange coals inside.',
'kitchen-t3':'a stone bread oven with a short stone chimney, an iron door frame around the glowing arched mouth with a small bronze handle, established orange fire inside.',
'kitchen-t5':'a grand stone kitchen hearth with a tall chimney, aged bronze trim along the top edge, an iron rack hanging two copper pots at the left, a roaring golden fire in the arched mouth and a second small firebox at the right.',
'forge-t1':"a smith's corner: a small iron anvil on an oak stump at the left, a low fieldstone forge box at the right with orange coals on top, nothing else."};
for(const k in w)add('work',k,[64,40],w[k],[1,2],{tail:W});
const IL=' Full body, three-quarter side view facing left, filling almost the whole canvas. Natural history plate quality, a pixel art bestiary illustration with visible texture and a clear dark outline. Keep the markings, gear and colors of the creature in the reference image. Transparent background, no ground, no cast shadow, no frame, no text.'+LOOK;
const c={
gray_wolf:'a gray wolf, lean, brown-gray fur with a paler belly and pale paws, head held low, mid-step, alert.',
grayjaw:'an old she-wolf pack leader, heavy build, pale ash-gray shaggy fur with a dark saddle along the back, old scars across the muzzle, bared teeth, standing her ground.',
cistern_spider:'a giant cistern spider, dark violet-black hide with acid green stripe on the abdomen and green bands on the legs, body raised high, all eight legs separate and readable.',
rat_king:'the Rat King, a stout upright gray-brown rat, a crown made from a bent drain grate, a torn red cloak, a bone staff in hand, several knotted rat tails visible behind him, red eye, long white whiskers.'};
for(const k in c)add('book',k,[128,128],c[k],[1],{tail:IL,ref:k,palette:uniq([...HUD,...refCols(k)])});
const SK=' Three separate studies side by side in one row with wide clear gaps between them. Brown ink line drawing with light hatching, like a page of a naturalist field notebook, only dark brown ink lines and medium brown hatching, no fill color. Transparent background, no labels, no letters, no numbers, no text, no frame, crisp hard pixels, no anti-aliasing.';
const s={gray_wolf:'left: a wolf skull in profile. middle: a wolf front paw seen from below showing the pads. right: a single curved wolf dewclaw.',
grayjaw:'left: an old wolf skull in profile with worn blunt teeth. middle: a wolf paw. right: a bushy wolf tail.',
cistern_spider:'left: a pair of curved spider fangs. middle: a cluster of eight round spider eyes. right: one bent hairy spider leg joint.',
rat_king:'left: a crown made from a bent drain grate. middle: several rat tails tied in one knot. right: a pair of long rat front teeth.'};
for(const k in s)add('book',k+'-study',[128,64],s[k],[1],{tail:SK,palette:['#3a2a1c','#5a4330']});
// second takes, reworded after seeing the first: bigger, facing left, eight legs; studies as open line work with paper inside the lines (finish.mjs clears the paper)
const BIG=' Drawn large: it spans the canvas from the left edge to the right edge with only a few pixels of margin. The head is on the LEFT side of the canvas and looks left.';
const c2={gray_wolf:c.gray_wolf+BIG,cistern_spider:'a giant cistern spider, dark violet-black hide with one acid green stripe on the abdomen and green bands on the legs, body raised high. Exactly eight long legs, four on the near side and four on the far side, spread wide in a fan so that every leg is separate and can be counted.'+BIG,rat_king:c.rat_king+' He is turned to face left, his snout points to the left edge, his tails fan out behind him at the right.'+BIG};
for(const k in c2)add('book',k,[128,128],c2[k],[2],{tail:IL,ref:k,palette:uniq([...HUD,...refCols(k)])});
export const PAPER='#d8c6a0';
const SK2=' Exactly three separate studies side by side in one row, each about a third of the width, with wide clear gaps. A pen and ink line drawing on pale paper: thin dark brown contour lines, the inside of every object is left as blank pale paper, with only a few short parallel hatching strokes on the lower right side for shade. Open line art, not a silhouette, not filled in, mostly pale. No labels, no letters, no numbers, no text, no frame, crisp hard pixels, no anti-aliasing. Transparent background.';
for(const k in s)add('book',k+'-study',[128,64],s[k],k==='cistern_spider'?[2,3]:[2],{tail:SK2,palette:['#3a2a1c','#5a4330',PAPER]});
const G=[...HUD,'#c89b3c','#f0d27c','#8a6320'],M=' Seen slightly from above. Pixel art game UI object, dark fantasy, handcrafted, dark outline, transparent background, no ground, no shadow, no glow, no text.'+LOOK;
const GM=' Warm gold coins with pale gold highlights and dark gold shadows. The pile sits on the bottom edge of the canvas, centered.'+M;
const g={'gold-a':'exactly three loose gold coins lying flat, close together.','gold-b':'a small scatter of gold coins with two short stacks of coins.','gold-c':'a low heap of gold coins, wide and shallow.','gold-d':'a tall heap of gold coins with one tied brown leather coin sack standing in it.','gold-e':'a large heaped mound of gold coins with two tied brown leather coin sacks, one on each side.'};
for(const k in g)add('market',k,[48,40],g[k],[1,2],{tail:GM,palette:G});
add('market','weights',[32,24],'three brass balance weights in a row from large to small, each a short cylinder with a round knob on top, aged bronze.',[1,2],{tail:M});
add('market','inkwell',[24,40],'a small dark glass inkwell with an upright cream feather quill standing in it, aged bronze collar.',[1,2],{tail:M});
add('market','pan',[56,16],'one shallow empty round brass scale pan, a wide flat ellipse, the far rim and the near rim both visible, no chain, no beam.',[1,2],{tail:M});
const I=' A single object on its own, filling about 26 of the 32 pixels, few large shapes, readable at 32 pixels, clean edges, muted steel, aged bronze and ivory colors. Pixel art game UI icon, dark fantasy, handcrafted, dark one pixel outline, transparent background, no frame, no tile, no text.'+LOOK;
const i={'skill-melee':'a broad steel sword standing diagonally, bronze crossguard, leather grip.','skill-ranged':'a drawn wooden longbow with one nocked arrow pointing up and to the right, pale string.','skill-magic':'a short bronze-capped wooden staff holding one amber ember.','skill-defense':'a round-topped iron heater shield, bronze rim, one central boss.',
precision_shot:'one steel arrowhead striking the center of a small iron ring sight, thin bright glint.',challenge:'a bronze war horn, mouth facing right, with three short bold sound arcs in warm gold.',green_sickness:'a cracked clay vial tipping out thick sickly green fumes, two droplets.',hunters_mark:'a deep red wax-like target brand, two broken rings with four short notches, a single point in the middle.'};
for(const k in i)add('character',k,[32,32],i[k],k==='skill-defense'?[1]:[1,2],{tail:I,palette:k==='green_sickness'?[...HUD,'#2f4a1c','#567a2a','#8fae3c']:HUD}); // one take fewer keeps the block at its cap of 75
// redraws of five faulty pieces, up to 30 more generations approved by the owner on 2026-12-22 (caps above raised for exactly these)
add('work','kitchen-t1',[64,40],'a very small, low, round clay bread oven shaped like a plain beehive dome, rough grey fieldstone body. The top of the dome is smooth and closed, there is NO chimney, no pipe and nothing on top. A low dark arched mouth with a few orange coals inside.',[3],{tail:W});
add('book','cistern_spider',[128,128],'a giant cistern spider seen from the side and slightly above, dark violet-black hide with one acid green stripe on the abdomen and green bands on the legs, body raised high. EIGHT long legs: four legs reach out to the left of the body and four legs reach out to the right, evenly spread like a fan, none hidden, none overlapping.'+BIG,[3],{tail:IL,ref:'cistern_spider',palette:uniq([...HUD,...refCols('cistern_spider')])});
add('book','gray_wolf-study',[128,64],'left: one complete small wolf skull in profile, the whole snout and all teeth inside the picture with empty margin on every side. middle: a wolf front paw seen from below showing the pads. right: a single curved wolf dewclaw.',[3],{tail:SK2,palette:['#3a2a1c','#5a4330',PAPER]});
add('market','pan',[56,16],'one very wide shallow empty brass scale pan like a flat dish, a long thin horizontal ellipse about four times wider than tall, its left rim touches the left edge of the canvas and its right rim touches the right edge, the far rim and the near rim both visible, no chain, no beam.',[3],{tail:M});
add('character','skill-defense',[32,32],'a knight heater shield: flat straight top edge, straight sides that curve in to one sharp point at the bottom, like a pointed coat of arms. Iron face, bronze rim, one round bronze boss in the middle. Not round, not oval.',[2],{tail:I});
export const JOBS=J;
