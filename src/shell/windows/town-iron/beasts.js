// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/beasts.js — THE YARD'S ANIMALS AND THE COTTAGE'S PICTURE
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// A beast is a strip of eight frames; ./strip.js plays it.
// ════════════════════════════════════════════════════════════════════════
import { el, figure, rn } from './brush.js';

const HELD = new Map();   // one strip a kind, for the page's life
/* the yard's animals, drawn small enough to stand beside a hero: [frames][x, y, w, h, colour] */
export const beast=(k)=>{if(HELD.has(k))return HELD.get(k);const F=k==='goat'?26:15,H=k==='goat'?21:13,N=8,c=el('canvas');c.width=F*N;c.height=H;
  const x=c.getContext('2d');
 for(let i=0;i<N;i++){const f=figure(F,H,r=>{if(k==='goat'){const d=i>3?1:0;r(6,7,13,7,'#b8ad98');r(6,7,13,2,'#d8cfbb');r(7,13,2,6,'#8f8573');r(11,13,2,6,'#7d7363');
   r(15,13,2,6,'#8f8573');r(17,13,2,6,'#7d7363');r(19,8,1,3,'#d8cfbb');r(2,4+d*3,5,5,'#cbc1ac');r(1,7+d*3,2,2,'#a5846c');r(4,5+d*3,1,1,'#1a1410');r(4,1+d*3,1,3,'#6b5a44');
   r(6,2+d*3,1,2,'#6b5a44');r(3,9+d*3,1,2,'#e6dfcd')}
  else{const w=k==='henw',a=w?'#cfcabd':'#8a5230',b=w?'#eeeade':'#b06f42',d=w?'#9a9488':'#5f3620',p=i>4&&i<7;r(4,5,7,4,a);r(4,5,6,1,b);r(5,8,5,1,d);r(10,3,2,4,a);
    r(11,2,1,2,b);r(5,6,3,2,d);if(p){r(2,7,3,2,b);r(1,9,2,1,'#d8a23c');r(3,6,2,1,'#b2342a')}else{r(3,2,2,4,b);r(2,3,1,1,'#d8a23c');r(3,1,2,1,'#b2342a');
    r(3,5,1,1,'#b2342a');r(3,3,1,1,'#1a1410')}r(6,9,1,2,'#d8a23c');r(8,9,1,2,'#c08c30')}});x.drawImage(f,i*F,0)}HELD.set(k,c);return c};
/* the Cottage's picture: the shipped strip shows a tent for this property, so the thatched house is drawn here to match its name */
export const cottagePic=()=>figure(64,64,(r)=>{const n=rn(5);r(6,52,52,8,'#5f7f3a');r(8,50,48,3,'#6f9145');for(let i=0;i<30;i++)r(6+n()*50|0,51+n()*8|0,2,1,'#48662c');
  r(14,32,36,20,'#b5a888');r(14,32,36,2,'#8a7e63');for(let i=0;i<20;i++)r(15+n()*33|0,34+n()*16|0,2,1,'#9a8e70');for(const X of [14,30,47])r(X,32,3,20,'#54341d');
  r(14,49,36,3,'#5c574d');r(20,38,8,14,'#3a2416');r(21,39,6,13,'#74502f');r(25,45,1,2,'#d8b46c');r(36,38,8,8,'#3a2416');r(37,39,6,6,'#e8a04c');r(39,39,1,6,'#3a2416');
  r(37,41,6,1,'#3a2416');for(let y=0;y<20;y++){const q=5+y*1.25;r(32-q,14+y,2*q,1,y%5===4?'#7d612c':'#a5823f');for(let i=0;i<4;
  i++)r(32-q+n()*2*q|0,14+y,2,1,'#c9a65c')}r(7,33,50,2,'#7d612c');r(26,12,12,3,'#c9a65c');r(42,8,6,12,'#6b655a');r(42,8,6,2,'#8d877b');r(10,46,6,6,'#74502f');
  r(10,44,6,3,'#5f7f3a');r(11,43,1,1,'#d8c36a');r(14,43,1,1,'#b86a5a')});
