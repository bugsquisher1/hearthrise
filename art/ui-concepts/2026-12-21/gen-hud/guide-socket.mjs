// 22px pouch-well blockout centred on a 32px canvas (the edit tool's smallest size)
import {writeFileSync} from 'node:fs';import {encodePNG,createImage} from '../../../../tools/world-art/png.mjs';
const c=createImage(32,32),R=(x,y,w,h,k)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)c.data.set([...[1,3,5].map(q=>parseInt(k.slice(q,q+2),16)),255],((j+5)*32+i+5)*4)};
R(1,0,20,22,'#050607');R(0,1,22,20,'#050607');R(1,1,20,20,'#4d3a33');R(1,1,20,1,'#6b5632');R(1,20,20,1,'#3a2a22');R(4,4,14,13,'#050607');R(5,5,12,11,'#171918');R(5,5,12,2,'#0b0c0e');R(5,15,12,1,'#2a2f36');
for(const x of[2,18]){R(x,18,2,2,'#b59658');R(x,18,1,1,'#e6c986')}
writeFileSync('guide/socket-guide.png',encodePNG(c));
