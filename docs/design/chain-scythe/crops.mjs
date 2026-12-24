import {load,save,blit,createImage,scaleNearest,ROOT} from './lib.mjs';import {icon,LOOKS,reapFx} from './looks.mjs';
const D='./concept/';
const crop=(im,x,y,w,h)=>{const c=createImage(w,h);blit(c,im,x,y,w,h,0,0,false);return c};
const f=load(D+'fight.png');save(D+'fight_zoom.png',crop(f,410,416,300,150));
for(const t of ['iron','steel','mithril','rune'])save(D+'ic_'+t+'.png',icon(t));
for(const k of Object.keys(LOOKS))save(D+'l_'+k+'.png',crop(LOOKS[k](),0,8,64,54));
for(const n of ['iron_warhammer','steel_warhammer','iron_hatchets','rune_warhammer','stone_maul','longbow'])save(D+'x_'+n+'.png',load(ROOT+'assets/icons-bundle/pixel/items/'+n+'.png'));
import {frame,atlas} from './lib.mjs';
const tb=atlas('bellstone').sprites.turncoat_bowman,e=frame('bellstone','turncoat_bowman','hit','w',2);
for(const k of ['gleaner','gaoler','knight']){const d=createImage(192,64);blit(d,LOOKS[k+'_reap'](),0,0,64,64,0,0,true);const c=reapFx(k,e,...tb.anchor);blit(d,c,0,0,192,64,0,0,true);save(D+'t_'+k+'.png',crop(d,4,12,160,50))}
