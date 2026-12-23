// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/chest-front.js — THE FIVE STORAGE CHESTS, CLOSED
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// ════════════════════════════════════════════════════════════════════════
import { pxCanvas, rn } from './brush.js';

const CK='#050607';
const CW=[
 {hi:'#c79a63',mid:'#8f6339',lo:'#6d4828',dk:'#432b18',g1:'#7b5230',g2:'#a5774a',w:28,h:19,well:'#120c08'},
 {hi:'#b67f49',mid:'#74492a',lo:'#56341d',dk:'#331e11',g1:'#5f3a20',g2:'#8b5a34',w:31,h:22,well:'#0f0a08'},
 {hi:'#6d5a45',mid:'#382a22',lo:'#281d18',dk:'#17100d',g1:'#2b201a',g2:'#4a392d',w:33,h:24,well:'#0c0908'},
 {hi:'#7d8691',mid:'#3f464f',lo:'#2d333a',dk:'#191d21',g1:'#363c44',g2:'#4b535d',w:35,h:26,well:'#090b0d'},
 {hi:'#dbe3ea',mid:'#76828e',lo:'#54606c',dk:'#2b333c',g1:'#687480',g2:'#8c99a5',w:36,h:28,well:'#1c090d'}];
const GOLD={hi:'#ffe9a8',mid:'#d9a441',lo:'#8a5c20',dk:'#4a2f10'},BRZ={hi:'#d8b46c',mid:'#8f7445',lo:'#5e4a2c',dk:'#33281a'},IRN={hi:'#8b949e',mid:'#434a53',lo:'#2a2f36',
  dk:'#16191d'};
/* a metal piece with a lit top and left edge */
const cPlate=(r,X,Y,W,H,m)=>{r(X,Y,W,H,CK);if(W<3||H<3)return;r(X+1,Y+1,W-2,H-2,m.mid);r(X+1,Y+1,W-2,1,m.hi);r(X+1,Y+2,1,H-3,m.hi);r(X+1,Y+H-2,W-2,1,m.lo);
  r(X+W-2,Y+2,1,H-3,m.lo)};
const cStud=(r,X,Y,m)=>{r(X,Y,2,2,m.dk);r(X,Y,1,1,m.hi)};
/* the engraved vine: a running stem with a leaf above and a leaf below, 12 px a repeat */
const cVine=(r,X,Y,W,m)=>{for(let i=0;i<W;i++){const p=i%12,y=[2,2,1,1,1,2,2,3,3,3,2,2][p];r(X+i,Y+y,1,1,m.mid);r(X+i,Y+y+1,1,1,'#120c09')}for(let i=2;i+4<W;
  i+=12){r(X+i,Y,3,1,m.hi);r(X+i+1,Y-1,2,1,m.mid);if(i+9<W){r(X+i+6,Y+5,3,1,m.hi);r(X+i+7,Y+6,2,1,m.mid)}}};
const cCross=(r,cx,cy,k)=>{r(cx-1-k,cy-3-k,2+2*k,8+2*k,CK);r(cx-3-k,cy-1-k,6+2*k,3+2*k,CK);r(cx-1,cy-3,2,8,GOLD.mid);r(cx-3,cy-1,6,2,GOLD.mid);r(cx-1,cy-3,1,8,GOLD.hi);
  r(cx-3,cy-1,6,1,GOLD.hi)};
const HELD=new Map();
/** Chest i (1 the first bought) closed, seen from the front. */
export function chestFront(i){if(!HELD.has(i)){const S=CW[i];HELD.set(i,pxCanvas(S.w,S.h,(r)=>drawFront(r,i)))}return HELD.get(i)}
function drawFront(r,i){const S=CW[i],w=S.w,h=S.h,n=rn(31+i),lid=[6,8,10,10,11][i],feet=i===4?2:0,bh=h-feet;
 const arc=y=>i===0?0:[[],[2,1,0],[5,3,2,1,0],[2,1,0],[4,2,2,0]][i][y]||0;
 // lid and body
 for(let y=0;y<lid;y++){const a=arc(y);r(a,y,w-2*a,1,CK);if(y)r(a+1,y,w-2*a-2,1,y===1?S.hi:y<lid*.45?S.g2:y<lid-2?S.mid:S.lo)}
 r(0,lid,w,bh-lid,CK);r(1,lid+1,w-2,bh-lid-2,S.mid);r(1,lid+1,w-2,1,S.dk);r(1,bh-2,w-2,1,S.lo);
 const grain=(k,y0,H)=>{for(let j=0;j<k;j++){const X=2+(n()*(w-9)|0);r(X,y0+(n()*H|0),3+(n()*4|0),1,n()<.5?S.g1:S.g2)}};
 if(i<3){grain(6,2,lid-3);grain(12,lid+2,bh-lid-4);const pl=lid+Math.round((bh-lid)/2);r(1,pl,w-2,1,S.dk)}
 const c=w>>1;
 if(i===0){for(const X of [4,w-6]){r(X,1,2,h-2,S.lo);r(X,1,1,h-2,S.g2);r(X,3,1,1,'#2a1a0e');r(X,h-4,1,1,'#2a1a0e')}r(c-2,lid-2,4,5,CK);r(c-1,lid-1,2,3,S.hi);
   r(c,lid-1,1,3,S.g1);r(0,lid+4,2,4,'#c9b78c');r(w-2,lid+4,2,4,'#a08d62')}
 if(i===1){for(const X of [5,w-9]){cPlate(r,X,0,4,bh,IRN);cStud(r,X+1,3,IRN);cStud(r,X+1,lid+4,IRN)}for(const X of [0,w-4]){cPlate(r,X,bh-5,4,5,IRN);
   cPlate(r,X,lid,4,4,IRN)}cPlate(r,c-3,lid-2,6,7,IRN);r(c-1,lid+1,2,2,CK)}
 if(i===2){cVine(r,3,3,w-6,BRZ);r(1,lid-1,w-2,1,BRZ.mid);cVine(r,3,lid+6,w-6,BRZ);r(1,lid+2,w-2,1,BRZ.lo);r(1,bh-3,w-2,1,BRZ.mid);
  r(c-4,lid-2,8,8,CK);r(c-3,lid-1,6,6,BRZ.mid);r(c-3,lid-1,6,1,BRZ.hi);r(c-2,lid+5,4,1,CK);r(c-1,lid+1,2,3,CK);for(const X of [0,w-3]){r(X,lid,3,bh-lid,CK);
    r(X+(X?0:1),lid+1,2,bh-lid-2,BRZ.lo);r(X+(X?0:1),lid+1,1,bh-lid-2,BRZ.mid)}}
 if(i===3){r(9,3,w-18,lid-5,'#43291a');r(9,4,w-18,1,'#5e3c24');r(9,lid+3,w-18,bh-lid-6,'#43291a');r(9,lid+6,w-18,1,'#2a190f');r(9,lid+10,w-18,1,'#5e3c24');
  for(const X of [0,w-9])cPlate(r,X,1,9,bh-1,IRN);cPlate(r,0,lid-2,w,5,IRN);cPlate(r,0,bh-5,w,5,IRN);
    for(const X of [2,6,w-8,w-4])for(const Y of [3,lid+5,bh-9])cStud(r,X,Y,IRN);for(let X=12;X<w-12;X+=5){cStud(r,X,lid-1,IRN);cStud(r,X,bh-3,IRN)}
  r(c-5,lid-1,10,12,CK);r(c-3,lid,6,3,IRN.hi);r(c-2,lid+1,4,2,CK);r(c-4,lid+3,8,7,'#6a737d');r(c-4,lid+3,8,1,'#aeb7c0');r(c-4,lid+9,8,1,IRN.lo);r(c-1,lid+5,2,3,CK)}
 if(i===4){r(2,lid-3,w-4,1,S.lo);for(const X of [0,w-6]){cPlate(r,X,lid,6,bh-lid,GOLD);r(X+2,lid+3,2,bh-lid-6,GOLD.lo)}for(const X of [6,w-10])cPlate(r,X,0,4,lid,GOLD);
   cPlate(r,0,lid-2,w,4,GOLD);cPlate(r,0,bh-4,w,4,GOLD);
  for(let X=8;X<w-8;X+=4)r(X,lid-1,2,1,'#fff6d2');for(const X of [1,w-6]){r(X,h-3,5,3,CK);r(X+1,h-3,3,2,GOLD.mid)}
  r(c-6,lid-3,12,13,CK);r(c-5,lid-2,10,11,'#39434e');r(c-5,lid-2,10,1,GOLD.hi);r(c-5,lid+8,10,1,GOLD.lo);r(c-5,lid-2,1,11,GOLD.mid);r(c+4,lid-2,1,11,GOLD.lo);
    cCross(r,c,lid+3,0);r(c-1,3,2,2,'#e2433a');r(c-1,3,1,1,'#ffb09a')}
}
