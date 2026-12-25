import {readFileSync,writeFileSync} from 'node:fs';
const R='file:///R:/the%20game/new-weapons/';
export const P=await import(R+'tools/world-art/png.mjs');
export const {decodePNG,encodePNG,createImage,blit,scaleNearest}=P;
const {openManifest}=await import(R+'src/data/world/art-budget.js');
export const ROOT='../../../';
export const load=p=>decodePNG(readFileSync(p));
export const save=(p,i)=>writeFileSync(p,encodePNG(i));
const C={};
export function atlas(set){return C[set]??=(()=>{const a=openManifest(JSON.parse(readFileSync(ROOT+`assets/world/atlas-${set}.json`)));a.imgs=[load(ROOT+'assets/world/'+a.image)];return a})()}
export function frame(set,id,anim,dir,i=0){const a=atlas(set),s=a.sprites[id];const [x,y]=s.anims[anim].dirs[dir][i];const c=createImage(...s.frame);blit(c,a.imgs[0],x,y,s.frame[0],s.frame[1],0,0,false);return c}
export function fill(w,h,r,g,b){const c=createImage(w,h);for(let i=0;i<c.data.length;i+=4){c.data[i]=r;c.data[i+1]=g;c.data[i+2]=b;c.data[i+3]=255}return c}
export function grid(list,cols,k,bg=[92,98,84]){const w=Math.max(...list.map(i=>i.width))*k+6,h=Math.max(...list.map(i=>i.height))*k+6;const c=fill(cols*w,Math.ceil(list.length/cols)*h,...bg);list.forEach((im,n)=>{const s=scaleNearest(im,k);blit(c,s,0,0,s.width,s.height,(n%cols)*w+3,Math.floor(n/cols)*h+3,true)});return c}
