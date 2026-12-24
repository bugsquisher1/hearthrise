import {LOOKS,reapFx} from './looks.mjs';import {save,createImage,blit,frame,atlas} from './lib.mjs';import {writeFileSync} from 'node:fs';
const D='./concept/';
const f=atlas('bellstone').sprites.turncoat_bowman,e=frame('bellstone','turncoat_bowman','hit','w',2);
const sh=createImage(192,400),sprites={};let y=0;
const add=(id,im,shadow)=>{blit(sh,im,0,0,im.width,im.height,0,y,false);const dirs={};for(const d of ['s','e','n','w','se','sw','ne','nw'])dirs[d]=[[0,y]];
 sprites[id]={class:'character',layer:'unit',frame:[im.width,im.height],anchor:[32,58],footprint:[1,1],overhang:[0,0,0,0],hover:0,height:38,contact:[27,37],shadow:shadow?{kind:'ellipse',w:26,h:9,dx:2,dy:2}:null,anims:{idle:{fps:5,loop:true,dirs}}};y+=64};
for(const k of Object.keys(LOOKS)){/* six 64 px frames, one a row */add('cs_'+k,LOOKS[k](),true)}
save(D+'atlas-scythe.png',sh);
const s2=createImage(192,192);const sp2={};['gleaner','gaoler','knight'].forEach((k,i)=>{const im=reapFx(k,e,...f.anchor);blit(s2,im,0,0,192,64,0,i*64,false);sp2['cs_fx_'+k]={...sprites.cs_gleaner,frame:[192,64],shadow:null,anims:{idle:{fps:5,loop:true,dirs:Object.fromEntries(['s','e','n','w','se','sw','ne','nw'].map(d=>[d,[[0,i*64]]]))}}}});
save(D+'atlas-scythefx.png',s2);
const base={version:2,palette:'hr-world-56-v2',T:32,terrain:{}};
writeFileSync(D+'atlas-scythe.json',JSON.stringify({...base,set:'scythe',image:'atlas-scythe.png',size:[192,400],sprites}));
writeFileSync(D+'atlas-scythefx.json',JSON.stringify({...base,set:'scythefx',image:'atlas-scythefx.png',size:[192,192],sprites:sp2}));
