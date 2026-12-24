import { writeFileSync } from 'node:fs';
const A='R:/the game/new-weapons/art/world-src/gen-2026-12-14/skins5/';
const base='Full body game hero sprite standing still, facing straight toward the viewer, feet at the bottom. ';
const wep=' In one hand the reaper holds a tall harvest scythe upright, its wooden pole longer than the body is tall, a huge curved steel blade arcing out over the head, a bright steel edge. A heavy iron chain hangs in a loop from the foot of the pole to the other hand. The scythe blade is the largest and brightest thing in the picture. Plain empty background, no glow, no ground.';
const V={
 a:'A menacing grim reaper: a deep pointed hood with nothing but black inside and two small pale cold eyes, a tattered charcoal black robe that ends in ragged strips, broad iron-plated shoulders, bone-pale skeletal hands, chain wrapped around the chest.',
 b:'A menacing grim reaper: a bone skull face half hidden under a tall black hood, a torn layered black cloak spreading wide at the hem, ribcage breastplate of old bone, iron gauntlets, chain wrapped around one forearm.',
 c:'A hooded executioner of the harvest: a huge ragged ash-black cowl and mantle, face lost in shadow with two ember orange eyes, dark iron armor under the torn cloak, belt of keys and chain, tall and lean.',
};
const jobs={};for(const[k,t]of Object.entries(V))jobs['r1'+k]={path:'/create-image-pro-flash',body:{description:base+t+wep,image_size:{width:64,height:64},no_background:true,seed:7,style_image:{image:{$file:A+(k==='b'?'barrow_king':'pyre_sworn')+'/clean/twohand/idle/south/0.png'},size:{width:48,height:48},usage_description:'Match only the pixel art style, the body size, the proportions, the dark single outline and the camera angle. Do not copy the character or the weapon.'},style_options:{color_palette:false,outline:true,detail:true,shading:true}}};
writeFileSync('r1.json',JSON.stringify(jobs));
