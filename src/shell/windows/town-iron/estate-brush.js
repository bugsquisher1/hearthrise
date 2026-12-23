// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/estate-brush.js — THE GREAT HOMES' BRUSHES: the flame mark, a grate, a round tower, a banner
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// ════════════════════════════════════════════════════════════════════════
import { rn, lit } from './brush.js';

/* the Hearthrise flame, cut in gold: c = [edge, body, heart] */
export const flameMark=(r,X,Y,c,s)=>{c=c||['#a8792c','#efc25e','#fff3c8'];s=s||1;
  [[0,1],[0,2],[-1,3],[-1,3],[-2,5],[-3,6],[-3,7],[-4,9],[-4,9],[-4,9],[-3,7],[-2,5]].forEach(([d,w],i)=>{r(X+d*s,Y-(12-i)*s,w*s,s,i%3?c[1]:c[1]);
  r(X+d*s,Y-(12-i)*s,s,s,c[0]);r(X+(d+w-1)*s,Y-(12-i)*s,s,s,c[0])});[[0,1],[-1,2],[-1,3],[-2,4],[-1,3]].forEach(([d,w],i)=>r(X+d*s,Y-(6-i)*s,w*s,s,c[2]))};
/* a fire burning in a grate */
export const grateFire=(r,x,X,Y,W,H)=>{for(let k=0;k<3;k++){const c=['#b5421c','#f08a34','#ffe09a'][k],q=1-k*.28;for(let i=0;i<W*q;
  i++){const u=i/(W*q)*2-1,h=H*q*(1-u*u)*(.72+.28*Math.abs(Math.sin(i*1.3+k)));r(X-W*q/2+i|0,Y-h|0,1,Math.max(1,h|0),c)}}r(X-W/2-1|0,Y-1,W+2,2,'#3a2416');
  lit(x,X,Y-H/2,W*3.6,.5)};
/* round tower: shaded like a drum, corbelled at the top, with a pointed roof and a flame on it */
export const drum=(r,x,X,W,Y,base,RH,o)=>{o=o||{};const A=o.c||['#a89d83','#958a71','#c4b99c'],n=rn(X*7+Y|0);r(X-1,Y,W+2,base-Y,'#17140f');r(X,Y,W,base-Y,A[0]);
  for(let y=Y,j=0;y<base;y+=7,j++){for(let q=-(j%2)*5;q<W;q+=10){const a=Math.max(0,q),b=Math.min(W,q+9);if(b<=a)continue;if(n()<.3)r(X+a,y,b-a,6,A[1]);
  r(X+a,y,b-a,1,A[2]);if(q+9<W)r(X+q+9,y,1,7,'#6a614e')}r(X,y+6,W,1,'#6a614e')}
 const s=x.createLinearGradient(X,0,X+W,0);s.addColorStop(0,'rgba(10,12,20,.34)');s.addColorStop(.32,'rgba(255,240,210,.12)');s.addColorStop(1,'rgba(8,10,18,.6)');
   x.fillStyle=s;x.fillRect(X,Y,W,base-Y);
 (o.win||[]).forEach(d=>{const c=X+(W>>1),y=Y+d;r(c-3,y-1,6,14,'#17140f');r(c-2,y-2,4,1,'#17140f');r(c-2,y,4,12,'#f0a04a');r(c-1,y+1,2,9,'#ffe2a0');r(c-4,y+13,8,2,A[2]);
   lit(x,c,y+6,17,.34)});
 r(X-4,Y-3,W+8,8,'#17140f');r(X-3,Y-2,W+6,6,A[0]);r(X-3,Y-2,W+6,1,A[2]);for(let k=0;k<W+6;k+=4)r(X-3+k,Y+4,2,3,'#17140f');
 if(RH>4){const R=o.roof||['#8c2f22','#6c2019','#b04a34'];for(let y=0;y<RH;y++){const q=(y+1)/RH*(W/2+6),c=X+W/2;r(c-q-1,Y-3-RH+y,2*q+2,1,'#17140f');
   r(c-q,Y-3-RH+y,2*q,1,y%6===5?R[1]:R[0]);r(c-q,Y-3-RH+y,q*.62,1,y%6===5?R[0]:R[2])}r(X+W/2-1|0,Y-RH-7,2,5,'#a8792c');if(o.flame)flameMark(r,X+W/2|0,Y-RH-6,null,1);
   else r(X+W/2-1|0,Y-RH-9,2,2,'#efc25e')}};
/* a long banner with the flame on it */
export const royal=(r,X,Y,W,H,c)=>{c=c||['#7a1d18','#a02c22','#c4473a'];r(X-2,Y-1,W+4,2,'#d8b46c');for(let y=0;y<H;y++){const k=Math.max(0,y-(H-6));for(let i=0;i<W;
  i++){if(k&&Math.abs(i-W/2+.5)<k*.9-.4)continue;r(X+i,Y+1+y,1,1,i===0||i===W-1?'#d8b46c':i%5===2?c[2]:i%5===4?c[0]:c[1])}}if(W>8)flameMark(r,X+(W>>1),Y+H*.62|0,
  ['#c99a45','#f0cf7e','#fff3c8'])};
