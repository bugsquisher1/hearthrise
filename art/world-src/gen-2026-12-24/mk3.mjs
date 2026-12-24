import { writeFileSync } from 'node:fs';
const A='R:/the game/new-weapons/art/world-src/gen-2026-12-14/skins5/';
const small='Full body game hero sprite standing still, facing straight toward the viewer. From hood to boots the figure takes up only the lower three quarters of the picture; the scythe rises above it to the top edge. ';
const body='A menacing grim reaper: a bright bone white skull face under a tall pointed black hood, black eye sockets, a bone white ribcage breastplate on the chest, broad shoulders, a torn charcoal black cloak spreading into ragged strips at the hem, iron gauntlets, dark boots. ';
const wep='One gauntlet holds a tall harvest scythe upright, warm brown wooden pole, a very wide thick curved steel blade sweeping out over the hood, bright silver steel with a white cutting edge. A pale iron chain hangs in a loop from the pole to the other gauntlet. Crisp hard pixels, one dark outline, few flat shades, high contrast. Plain empty background, no glow, no ground shadow.';
const py={image:{$file:A+'pyre_sworn/clean/twohand/idle/south/0.png'},size:{width:48,height:48},usage_description:'Match only the pixel art style: the body size in pixels, chunky proportions, clean dark single outline, hard flat shades and camera angle. Do not copy the character or the weapon.'};
const mk=(seed,w,h)=>({path:'/create-image-pro-flash',body:{description:small+body+wep,image_size:{width:w,height:h},no_background:true,seed,style_image:py,style_options:{color_palette:false,outline:true,detail:true,shading:true}}});
const jobs={r3a:mk(21,52,52),r3b:mk(22,52,52),r3c:mk(23,48,52),r3d:mk(24,52,56),r3e:mk(25,48,48)};
writeFileSync('r3.json',JSON.stringify(jobs));
