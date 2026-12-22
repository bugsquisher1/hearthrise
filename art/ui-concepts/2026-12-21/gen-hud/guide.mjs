// flat 96px blockout for the medallion: fixes ring sizes so the UI can draw its arcs in the two channels
import {writeFileSync,mkdirSync} from 'node:fs';import {encodePNG,createImage} from '../../../../tools/world-art/png.mjs';
const N=96,c=createImage(N,N),hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=x-47.5,dy=y-47.5,r=Math.hypot(dx,dy);if(r>47.6)continue;const lit=-dx-dy>0;let k;
 if(r>46.4)k='#050607';else if(r>41)k=lit?'#6a7380':'#3d434b';else if(r>39.4)k=lit?'#b59658':'#8f7445';else if(r>38.6)k='#050607';else if(r>34)k='#171918';else if(r>33.2)k='#050607';else if(r>32)k='#8f7445';else if(r>31.2)k='#050607';else if(r>25)k='#171918';else if(r>24.2)k='#050607';else if(r>22.6)k=lit?'#b59658':'#8f7445';else if(r>21.8)k='#050607';
 else{k='#1d2024';if(dy>4)k=(Math.round(dy)%4===0||(Math.round(dx)+(Math.floor(dy/4)%2)*3+60)%6===0)?'#261816':'#3a2a22';
  if(dy>13)k='#b24e1e';if(dy>15)k='#261816';if(Math.abs(dy-13)<.6&&Math.abs(dx)<14)k='#3d434b';
  for(const[f,h]of[[-8,5],[0,9],[8,5]]){const u=12.5-dy;if(u>=0&&u<h&&Math.abs(dx-f)<(1-u/h)*2.6+.4)k=u<h/2?'#ffd994':'#e08a3e'}}
 c.data.set([...hx(k),255],(y*N+x)*4)}
mkdirSync('guide',{recursive:true});writeFileSync('guide/medallion-guide.png',encodePNG(c));
