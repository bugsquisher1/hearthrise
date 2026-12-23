// crop the idle SE first frame of each creature's world sheet (row order: anim, then s e n w se sw ne nw)
import {readFileSync,writeFileSync} from 'node:fs';import {decodePNG,encodePNG,crop} from '../../../../tools/world-art/png.mjs';
const R=new URL('../../../world/',import.meta.url),O=new URL('ref/',import.meta.url);
for(const[p,c]of[['forest/gray_wolf',48],['forest/grayjaw',64],['hunt/cistern_spider',48],['hunt/rat_king',64]]){
 const i=decodePNG(readFileSync(new URL(p+'.png',R)));writeFileSync(new URL(p.split('/')[1]+'.png',O),encodePNG(crop(i,0,4*c,c,c)))}
