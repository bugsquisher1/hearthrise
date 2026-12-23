// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/home-cellar.js — THE CELLAR, RICHER WITH EVERY UPGRADE
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// ════════════════════════════════════════════════════════════════════════
import { rn, lit, std } from './brush.js';
import { estateCellar } from './estate-grounds.js';

/* the Cellar, richer with every upgrade. lv 0 is the bare dug room that comes with the Farmstead */
export function homeCellar(r,x,g,lv){if(g.t>=3)return estateCellar(r,x,g,lv);const n=rn(311),{HX,HW,CY,CH,split}=g,R=HX+HW,b=CY+CH-4,st=lv>=2,mid=CY+Math.round(CH*.46);
 r(HX,CY,HW,CH,st?'#4b4640':'#3f3024');if(st)for(let yy=0;yy<CH;yy+=8){for(let xx=-((yy/8)%2)*7;xx<HW;xx+=14){if(xx>=0)r(HX+xx,CY+yy,1,Math.min(8,CH-yy),'#34302b');
   if(n()<.4&&xx>=0&&xx<HW-9)r(HX+xx+2,CY+yy+1,6,1,'#5d574f')}r(HX,CY+yy,HW,1,'#34302b')}
 else{for(let i=0;i<HW*CH/26;i++)r(HX+(n()*(HW-3)|0),CY+(n()*CH|0),3,1,n()<.5?'#4d3b2c':'#33261b');for(let i=0;i<12;i++){const X=HX+4+n()*(HW-14)|0,Y=CY+8+n()*(CH-20)|0;
   r(X,Y,7,4,'#57504a');r(X,Y,7,1,'#6e665c')}}
 const s=x.createLinearGradient(0,CY,0,CY+CH);s.addColorStop(0,'rgba(8,6,4,.6)');s.addColorStop(.5,'rgba(8,6,4,.26)');s.addColorStop(1,'rgba(8,6,4,.4)');x.fillStyle=s;
   x.fillRect(HX,CY,HW,CH);
 r(HX,b,HW,4,st?'#3b3833':'#33261b');r(HX,b,HW,1,st?'#6b665c':'#5a4632');for(let xx=8;xx<HW;xx+=17)r(HX+xx,b+1,1,3,'#17110c');
 r(HX,CY,HW,5,'#2a1b11');r(HX,CY+4,HW,1,'#120c07');for(let X=HX+6;X<R-4;X+=22){r(X,CY,6,5,'#5a3f26');r(X,CY,6,1,'#8a6039')}
 const post=X=>{r(X,CY+5,6,CH-9,'#120c07');r(X+1,CY+5,4,CH-9,lv>=3?'#6b665c':'#5a3f26');r(X+1,CY+5,1,CH-9,lv>=3?'#8d877b':'#8a6039');for(let k=0;k<9;
   k++){r(X-1-k,CY+5+(8-k),2,1,'#5a3f26');r(X+5+k,CY+5+(8-k),2,1,'#5a3f26')}};
 /* steps down from the hall */
 const sx=split-26,H=b-CY;r(sx+6,CY,13,5,'#0c0806');for(const X of [sx+7,sx+16]){r(X,CY,3,H,'#120c07');r(X,CY,2,H,st?'#74502f':'#5a3f26');
   r(X,CY,1,H,'#a8784a')}for(let y=CY+7;y<b-2;y+=7){r(sx+9,y,7,2,'#120c07');r(sx+9,y,7,1,'#a8784a')}
 const jar=(X,Y,c,l)=>{r(X,Y-8,6,8,'#0c0806');r(X+1,Y-7,4,6,c);r(X+1,Y-7,1,6,l);r(X+1,Y-9,4,2,'#c9b98e')};
   const J=[['#7f3a26','#b8603c'],['#6d7a3f','#93a35a'],['#b08b3e','#dcb865'],['#8a5a78','#b17f9d'],['#4d6a78','#7c9aa8']];
 const shelf=(X,Y,W,k)=>{r(X,Y,W,4,'#0c0806');r(X,Y,W,3,'#5a3f26');r(X,Y,W,1,'#8a6039');r(X+2,Y+3,2,5,'#33241a');r(X+W-4,Y+3,2,5,'#33241a');for(let i=0;i<k&&i*7+8<W;
   i++)jar(X+3+i*7,Y,...J[(i*3+Y)%5])};
 const ham=(X)=>{r(X+2,CY+5,1,7,'#8d7a58');r(X,CY+12,6,8,'#0c0806');r(X+1,CY+12,4,7,'#8a4632');r(X+1,CY+13,1,4,'#b8694a');
   r(X+2,CY+19,2,3,'#d8c9a0')},onion=X=>{r(X+1,CY+5,1,5,'#8d7a58');for(let i=0;i<4;i++){r(X+(i%2)*2-1,CY+9+i*3,4,3,'#0c0806');r(X+(i%2)*2,CY+9+i*3,2,2,'#c98a4a')}};
 const lx=HX+4,rx=split+4,A0=sx-lx-4,B0=R-rx-4;
 if(!lv){std(x,'sacktall',lx+4,b);std(x,'barrel',lx+30,b);std(x,'ladder',rx+30,b);lit(x,lx+20,b-16,34,.16)}
 else{shelf(lx,mid,A0,lv>1?20:5);std(x,'turnips',lx+2,b);std(x,'barrel',lx+22,b);std(x,'sacktall',lx+48,b);onion(lx+8);onion(lx+20);if(lv>=2){ham(lx+34);ham(lx+44);
   std(x,'apples',lx+66>sx-20?sx-22:lx+66,b);shelf(rx,mid,B0,12)}else{std(x,'sackpile',rx+4,b)}
  if(lv===2){std(x,'cask',rx,b);std(x,'sackpile',rx+36,b)}if(lv>=3){std(x,'wine',rx,b);std(x,lv>=4?'cask':'sackpile',rx+(B0>58?30:28),b);
    std(x,'pots',lx+66>sx-20?sx-26:lx+68,b)}if(lv>=5){std(x,'bottles',rx+2,mid);std(x,'cask',lx+18,b)}
  post(split-1);if(lv>=3)post(HX+(sx-HX)/2|0)}
 /* a lantern on the beam */
 for(const X of lv>=2?[lx+56,rx+32]:[sx-14]){r(X,CY+5,1,6,'#5a616b');r(X-3,CY+11,7,8,'#0c0806');r(X-2,CY+12,5,6,'#f0b45a');r(X-1,CY+13,3,3,'#ffe6a6');
   lit(x,X,CY+15,46,.42)}
 r(HX-1,CY-1,HW+2,1,'#120c07');r(HX-1,CY,1,CH,'#120c07');r(R,CY,1,CH,'#120c07');r(HX-1,CY+CH,HW+2,1,'#120c07')}
