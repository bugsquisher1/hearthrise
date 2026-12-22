// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/home-house.js — THE THREE SMALLER HOMES, CUT OPEN
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// The Cottage, the House and the Farmstead; the great homes are ./estate.js, given this file's brushes.
// ════════════════════════════════════════════════════════════════════════
import { rn, lit, std } from './brush.js';
import { HPAL } from './home-land.js';
import { chestFront } from './chest-front.js';
import { estate } from './estate.js';
import { farmBed } from './estate-grounds.js';

export function homeHouse(r,x,g,o){const n=rn(97),{t,HX,HW,split,GY,gt,ut,top,two}=g,P=HPAL[t],B=P.beam,R=HX+HW,f=GY-4,uf=gt-4,stone=t>=4;
 const beam=(X,Y,W,H,c)=>{c=c||B;r(X,Y,W,H,c[2]);r(X+1,Y+1,W-2,H-2,c[0]);if(W>H)r(X+1,Y+1,W-2,1,c[1]);else r(X+1,Y+1,1,H-2,c[1]);if(!stone&&W>H)for(let k=X+9;k<X+W-4;
   k+=19)r(k,Y+H-3,4,1,c[2])};
 const strut=(X,Y,L,d)=>{for(let k=0;k<L;k++){r(X+d*k,Y+k,4,1,B[0]);r(X+d*k+(d>0?0:3),Y+k,1,1,B[1]);r(X+d*k+(d>0?4:-1),Y+k,1,1,B[2])}};
 const planks=(X,Y,W,H,a,b,c)=>{for(let xx=0;xx<W;xx+=8){r(X+xx,Y,Math.min(8,W-xx),H,n()<.4?b:a);r(X+xx,Y,1,H,c);if(H>16)r(X+xx+3,Y+6+(n()*(H-12)|0),1,3,c)}};
 const ashlar=(X,Y,W,H,a,b,c,s)=>{s=s||9;r(X,Y,W,H,a);for(let yy=0;yy<H;yy+=s){for(let xx=-((yy/s|0)%2)*9;xx<W;
   xx+=18){const X0=Math.max(X,X+xx),W0=Math.min(17,X+W-X0,xx+17);if(W0<=0)continue;if(n()<.35)r(X0,Y+yy,W0,Math.min(s-1,H-yy),b);r(X0,Y+yy,W0,1,c);
   r(Math.min(X+W-1,X+Math.max(0,xx+17)),Y+yy,1,Math.min(s,H-yy),'#26282b')}r(X,Y+yy+s-1,W,1,'#2b2d30')}};
 /* a window on the back wall: night behind it, moonlight on the sill */
 const win=(X,Y,W,H,k)=>{r(X-2,Y-2,W+4,H+4,B[2]);r(X-1,Y-1,W+2,H+2,stone?'#7d8289':'#7a5633');r(X,Y,W,H,'#1a2735');for(let i=0;i<W;
   i++)r(X+i,Y+H-3-(i%3),1,3+(i%3),'#141d1b');r(X+2,Y+2,1,1,'#b9c6d0');r(X+W-4,Y+4,1,1,'#8b98a4');
  if(k==='arch'){r(X-2,Y-2,3,3,P.wall);r(X+W-1,Y-2,3,3,P.wall);r(X,Y-1,2,2,'#7d8289');r(X+W-2,Y-1,2,2,'#7d8289')}
  if(k==='glass'){const C=['#7d2f2a','#b58a3c','#2f5a6e','#4d6b45'];for(let yy=0;yy<H;yy+=3)for(let xx=0;xx<W;
    xx+=3){r(X+xx,Y+yy,2,2,C[(xx/3+yy/3*3|0)%4])}lit(x,X+W/2,Y+H/2,16,.2,'220,190,140')}
  else{r(X+(W>>1),Y,1,H,B[0]);r(X,Y+(H>>1),W,1,B[0])}
  r(X-3,Y+H+1,W+6,2,stone?'#7d8289':'#8a6039');if(k==='curt'){for(const [a,d] of [[X-5,1],[X+W,0]]){r(a,Y-4,5,H+8,'#5d1c18');
    r(a+d,Y-4,2,H+8,'#7f2a22')}r(X-6,Y-5,W+12,2,'#b59658')}lit(x,X+W/2,Y+H/2,H,.1,'150,180,210')};
 const shelf=(X,Y,W,fn)=>{r(X,Y,W,3,'#120c07');r(X,Y,W,2,'#6b4a2e');r(X,Y,W,1,'#95693f');r(X+2,Y+3,2,3,'#2a1b11');r(X+W-4,Y+3,2,3,'#2a1b11');if(fn)fn()};
 const jar=(X,Y,c,l)=>{r(X,Y-7,6,7,'#0c0806');r(X+1,Y-6,4,5,c);r(X+1,Y-6,1,5,l);r(X+1,Y-8,4,2,'#a8784a')};
 const plate=(X,Y,W)=>{for(let k=0;k<W;k+=7){r(X+k,Y-6,6,6,'#0c0806');r(X+k+1,Y-5,4,4,'#9aa1a5');r(X+k+2,Y-4,2,2,'#c9cfd0')}};
 const rug=(X,Y,W,a,b,c)=>{r(X,Y,W,3,a);r(X,Y,W,1,b);for(let k=2;k<W-2;k+=5)r(X+k,Y+1,2,1,c);for(let k=0;k<3;k++){r(X-1,Y+k,1,1,c);r(X+W,Y+k,1,1,c)}};
 const lamp=(X,Y)=>{r(X-1,Y,5,2,'#33363c');r(X,Y+2,3,5,'#f0b45a');r(X+1,Y+3,1,3,'#ffe6a6');r(X-1,Y+7,5,1,'#33363c');lit(x,X+1,Y+4,22,.32)};
 /* a stair seen from the side, rising to the left, with its rail */
 const stairs=(X,Y,W,H,k)=>{const N=11;for(let i=0;i<N;i++){const sx=X+W-((i+1)*W/N),sy=Y-((i+1)*H/N);const ww=Math.ceil(W/N)+3;r(sx,sy,ww,3,'#120c07');
   r(sx,sy,ww,2,k==='stone'?'#7d8289':k==='red'?'#8a2a1e':'#8f683e');r(sx,sy,ww,1,k==='stone'?'#a3a8ae':k==='red'?'#b2442e':'#b98a57');
   if(k==='stone')r(sx,sy+3,ww,Math.max(0,Math.min(7,Y-sy-3)),'#44474d');else{r(sx+1,sy+3,1,2,'#33210f')}
   if(k!=='ladder'&&i%2===0&&i<N-1){r(sx+2,sy-11,1,11,k==='stone'||k==='red'?'#8f7445':'#5a3f26')}}
  if(k!=='ladder')for(let i=0;i<W;i++){const yy=Y-H/N-11-(i*H/W);if(yy>Y-H-9)r(X+W-i,yy|0,1,2,k==='stone'||k==='red'?'#c9a65c':'#8a6039')}
  /* the string that carries the steps */
  if(k!=='stone')for(let i=0;i<W;i++)r(X+W-i,Y-(i*H/W)-1|0,1,3,'#3a2517')};
 const ladder=(X,Y,H)=>{r(X,Y-H,2,H,'#120c07');r(X+9,Y-H,2,H,'#120c07');r(X,Y-H,1,H,'#8a6039');r(X+9,Y-H,1,H,'#8a6039');for(let y=Y-H+4;y<Y-1;y+=6){r(X+1,y,9,2,'#120c07');
   r(X+1,y,9,1,'#a8784a')}};
 /* a room: its own wall, a darker top, and a floor */
 const room=(X,Y,W,H,style)=>{if(style==='plaster'){r(X,Y,W,H,P.wall);for(let i=0;i<W*H/42;i++)r(X+(n()*(W-3)|0),Y+(n()*H|0),2,1,n()<.5?P.lo:P.hi);if(n()<2)for(let i=0;
   i<3;i++){const a=X+8+(n()*(W-20)|0),b=Y+10+(n()*(H-24)|0);r(a,b,7,4,'#7c5a45');r(a,b+1,7,1,'#5a3f30')}}
  else if(style==='wood')planks(X,Y,W,H,P.wall,P.lo,'#33241a');else if(style==='panel'){r(X,Y,W,H,'#6b3a2c');for(let xx=0;xx<W;xx+=10){r(X+xx,Y,1,H,'#5a2f24');
    r(X+xx+5,Y+8,1,1,'#8f6a42');r(X+xx+4,Y+17,3,1,'#7d4a36')}const dy=Y+H-26;r(X,dy,W,22,P.wall);r(X,dy,W,2,'#87694a');for(let xx=2;xx<W-6;xx+=13){r(X+xx,dy+4,10,14,P.lo);
    r(X+xx,dy+4,10,1,'#2c1f16');r(X+xx+1,dy+17,9,1,P.hi)}}
  else ashlar(X,Y,W,H,P.wall,P.lo,P.hi);
  const s=x.createLinearGradient(0,Y,0,Y+H);s.addColorStop(0,'rgba(8,6,4,.5)');s.addColorStop(.45,'rgba(8,6,4,.18)');s.addColorStop(1,'rgba(8,6,4,.3)');x.fillStyle=s;
    x.fillRect(X,Y,W,H);
  r(X,Y+H-4,W,4,P.floor[0]);r(X,Y+H-4,W,1,P.floor[1]);for(let xx=7;xx<W;xx+=stone?18:15)r(X+xx,Y+H-3,1,3,P.floor[2])};
 /* ── roofs. Each is cut open like the rooms, so the space under it belongs to the house too ── */
 const cap=(X,Y,H,s)=>{for(let y=Y;y<Y+H;y+=5){r(X,y,15,5,s?'#565a60':'#6b4438');r(X,y+4,15,1,s?'#2b2d30':'#2e1c17');
   r(X+((y%2)*6)+3,y,1,4,s?'#2b2d30':'#2e1c17')}r(X,Y,2,H,s?'#6e737a':'#855648');r(X-2,Y-2,19,3,s?'#6e737a':'#855648');r(X-2,Y+1,19,1,'#17110e');g.chim=g.chim||[X+7,Y-2]};
 const gable=(bot,H,ov,C,kind,inside)=>{const W=HW+2*ov,cx=HX+HW/2,TH=kind==='thatch'?9:7;
  /* the space under the rafters */
  for(let y=0;y<H;y++){const k=(y+1)/H,hw=k*W/2;r(cx-hw,bot-H+y,2*hw,1,'#2c1e14')}x.save();x.beginPath();x.moveTo(cx,bot-H);x.lineTo(cx-W/2,bot);x.lineTo(cx+W/2,bot);
    x.closePath();x.clip();planks(HX-ov,bot-H,W,H,'#4a3424','#403022','#251810');const s=x.createLinearGradient(0,bot-H,0,bot);s.addColorStop(0,'rgba(8,6,4,.72)');
    s.addColorStop(1,'rgba(8,6,4,.25)');x.fillStyle=s;x.fillRect(HX-ov,bot-H,W,H);beam(cx-W/2,bot-H*.56|0,W,4);beam(cx-2,bot-H,5,H);if(inside)inside(cx);x.restore();
  for(let y=-TH;y<H+2;y++){const k=y/H,o1=k*W/2;for(const d of [-1,1]){const X0=d<0?cx-o1-TH*.9:cx+o1-1,ww=y<0?Math.max(0,TH+y):TH+2;if(ww<=0)continue;
    const c=y%5===4?C[1]:(y+(d>0?2:0))%5===0?C[2]:C[0];r(X0,bot-H+y,ww,1,d>0&&y%5!==0?C[3]:c);r(d<0?X0-1:X0+ww,bot-H+y,1,1,'#120c07');
    if(kind==='thatch'&&n()<.5)r(d<0?X0-2:X0+ww,bot-H+y,2,1,C[2])}}
  if(kind==='thatch'){r(cx-10,bot-H-TH,20,5,C[1]);r(cx-9,bot-H-TH,18,2,C[2]);for(let k=-8;k<9;k+=4)r(cx+k,bot-H-TH+2,1,4,'#6b4a2e')}else r(cx-6,bot-H-TH,12,3,C[2])};
 const crenel=(X,Y,W,c)=>{for(let k=0;k<W;k+=11){const ww=Math.min(7,W-k);r(X+k-1,Y-8,ww+2,9,'#0c0d0f');r(X+k,Y-7,ww,8,c[0]);r(X+k,Y-7,ww,1,c[1])}r(X-1,Y,W+2,8,'#0c0d0f');
   r(X,Y,W,7,c[0]);r(X,Y,W,1,c[1]);for(let k=5;k<W;k+=16)r(X+k,Y+1,1,6,'#26282b')};
 if(t>=3)return estate(r,x,g,o,{beam,planks,ashlar,win,cap,crenel,room,stairs,ladder});
 /* ── what stands above the rooms ── */
 if(t===0){gable(top,g.gt>90?58:50,10,['#a5823f','#7d612c','#c9a65c','#8d6c34'],'thatch',cx=>{const y=top-1;
   /* a straw loft: a pallet, hung herbs, a small round light */r(cx-2,top-34,5,1,'#1a2735');std(x,'hay',cx-36,y);r(cx-34,y-8,40,8,'#0c0806');r(cx-33,y-7,38,7,'#b0935a');
   r(cx-33,y-7,38,1,'#d6bb7c');r(cx-32,y-10,11,5,'#cbbf9d');r(cx-20,y-8,24,4,'#6b2a22');std(x,'herbs',cx+22,top-6);std(x,'basket',cx+34,y);lit(x,cx+14,y-14,26,.24);
   r(cx+13,y-7,4,7,'#e8dfc6');r(cx+14,y-10,2,3,'#ffd27a')})}
 else if(t===1){gable(top,g.ut>70?48:40,10,['#74502f','#513520','#9a6c43','#61422a'],'shingle',cx=>{const y=top-1;std(x,'chest',cx-48,y);std(x,'sackpile',cx+20,y);
   std(x,'herbs',cx+4,top-12);std(x,'herbs',cx-14,top-12);r(cx-26,y-8,12,8,'#0c0806');r(cx-25,y-7,10,6,'#74502f');r(cx-25,y-7,10,1,'#a8784a')});cap(HX+26,top-52,30,0)}
 else if(t===2){const C=['#8a4a32','#62301f','#a96246','#733a28'],H=g.ut>70?52:44,cx=HX+HW/2;/* a gambrel roof over a hay loft */const pts=[];for(let y=0;y<H;
   y++){const k=y/H;pts.push(k<.42?20+k/.42*46:66+(k-.42)/.58*(HW/2+9-66))}
   pts.forEach((q,y)=>{r(cx-q,top-H+y,2*q,1,'#2c1e14')});x.save();x.beginPath();x.moveTo(cx-20,top-H);pts.forEach((q,y)=>x.lineTo(cx-q,top-H+y));for(let y=H-1;y>=0;
     y--)x.lineTo(cx+pts[y],top-H+y);x.closePath();x.clip();planks(HX-10,top-H,HW+20,H,'#5a3a28','#4d3122','#2a1910');x.fillStyle='rgba(8,6,4,.34)';
     x.fillRect(HX-10,top-H,HW+20,H);beam(HX-10,top-H*.58|0,HW+20,4);for(const d of [-46,42])beam(cx+d,top-H,5,H);
   for(const [a,b] of [[-84,0],[-62,0],[-73,16],[46,0],[66,0]])std(x,'hay',cx+a,top-1-b);for(let i=0;i<60;
     i++)r(cx-80+n()*160|0,top-2-(n()*3|0),4,1,n()<.5?'#c9a65c':'#8f7435');std(x,'rake',cx-24,top-1);lamp(cx+8,top-H*.58+4|0);r(cx-1,top-H,1,12,'#8d7a58');
     r(cx-4,top-H+12,7,5,'#6a7380');x.restore();
   pts.forEach((q,y)=>{const TH=6;for(const d of [-1,1]){const X0=d<0?cx-q-TH:cx+q;r(X0,top-H+y,TH,1,y%5===4?C[1]:d>0?C[3]:C[0]);if(y%5===0)r(X0,top-H+y,TH,1,C[2]);
     r(d<0?X0-1:X0+TH,top-H+y,1,1,'#120c07')}});r(cx-27,top-H-5,54,6,'#120c07');r(cx-26,top-H-4,52,4,C[0]);r(cx-26,top-H-4,52,1,C[2]);cap(HX+16,top-H-6,30,1);
   /* weathervane */r(cx,top-H-18,1,14,'#6a6e75');r(cx-6,top-H-14,13,1,'#8f98a4');r(cx-7,top-H-16,4,3,'#8f98a4');r(cx+4,top-H-15,3,1,'#c9a65c')}
 /* ── the rooms ── */
 if(two)room(HX,ut,HW,g.U,t===2?'wood':'plaster');room(HX,gt,HW,g.G,'plaster');
 if(t===2){/* fieldstone below, boards above */x.globalAlpha=1;ashlar(HX,gt,HW,g.G-4,'#7b7362','#6a6354','#978d78',8);const s=x.createLinearGradient(0,gt,0,GY);
   s.addColorStop(0,'rgba(8,6,4,.5)');s.addColorStop(1,'rgba(8,6,4,.2)');x.fillStyle=s;x.fillRect(HX,gt,HW,g.G-4)}
 const hx=HX+7;
 /* hall */
 if(t===1){strut(HX+44,gt+5,14,1);strut(split-6,gt+5,14,-1)}
 win(HX+(t?54:50),gt+13,12,13,'');
 std(x,'hearth',hx,f);lit(x,hx+18,f-14,54,.46);
 if(t===0){shelf(HX+46,gt+34,22,()=>{jar(HX+48,gt+34,'#7f3a26','#b8603c');jar(HX+55,gt+34,'#6d7a3f','#93a35a');});rug(HX+44,f+1,26,'#5e4a34','#7a6146','#8f7a5a');
   std(x,'table',HX+48,f);std(x,'bread',HX+48,f-12);ladder(HX+68,f,g.G-4);r(HX+66,gt-1,15,6,'#120c07');std(x,'broom',hx+34,f-1)}
 if(t===1){shelf(HX+68,gt+26,28,()=>{plate(HX+69,gt+26,14);jar(HX+85,gt+26,'#b08b3e','#dcb865')});rug(HX+40,f+1,42,'#74211a','#9c3a2a','#c9a65c');std(x,'desk',HX+44,f);}
 if(t===2){shelf(HX+70,gt+24,26,()=>{jar(HX+72,gt+24,'#7f3a26','#b8603c');jar(HX+79,gt+24,'#b08b3e','#dcb865');jar(HX+86,gt+24,'#6d7a3f','#93a35a')});
   std(x,'counterK',HX+44,f);std(x,'herbs',HX+45,gt+22);}
 /* stairs, standing against the store-room wall */
 if(two)stairs(split-24,f,24,g.G,'wood');
 /* the store room */
 const sw=R-split;win(split+(sw>>1)-3,gt+11,10,9);
 const spots=[[1,0],[32,0],[1,25],[32,25]];const cn=o.chests;const shelfY=f-24;
 if(cn>2){beam(split+7,shelfY,Math.min(62,sw-9),3,['#5a3f26','#8a6039','#120c07'])}
 if(cn<2){std(x,'sacktall',split+(cn?40:10),f);if(!cn)std(x,'basket',split+31,f-1);}
 for(let i=0;i<cn;i++){const s=spots[i];const im=chestFront(i+1);x.drawImage(im,split+7+s[0]|0,f-s[1]-im.height|0)}
 beam(split,gt+4,5,g.G-4);
 /* upstairs: the training floor, then the bedroom */
 if(two){const well=split-24;/* the stairwell and its rail */r(well,uf,24,4,'#0c0806');for(let k=0;k<24;k+=5)r(well+k,uf-10,1,10,'#5a3f26');r(well-1,uf-11,25,2,'#8a6039');
  if(t===1){strut(HX+4,ut+5,12,1);strut(split-6,ut+5,12,-1)}
  win(HX+(t===1?56:62),ut+13,12,13,'');
  std(x,'dummy',HX+16,uf);
  std(x,'rack',HX+46,uf);
  lamp(HX+44,ut+8);
  const bx=split+8;if(t===2)farmBed(r,bx,uf);else std(x,'bed',bx,uf);
  if(t===2){std(x,'kitc',R-27,uf);std(x,'candle',R-24,uf-30)}else std(x,'wardrobe',R-31,uf);
  beam(split,ut+4,5,g.U-4)}
 /* ── posts, floors, footings ── */
 const T0=two?ut:gt;for(const X of [HX-5,R-1])beam(X,T0,6,GY-T0);beam(HX-5,T0-2,HW+10,5);
 if(two){beam(HX-5,gt-2,HW+10,5);r(split-24,gt-2,23,5,'#0c0806')}else{r(HX+67,gt-2,13,5,'#0c0806');ladder(HX+68,gt+8,14)}
 const X0=HX-6,W0=HW+12;r(X0,GY,W0,5,'#120c07');r(X0+1,GY+1,W0-2,3,t===0?'#5b564b':'#5c6066');r(X0+1,GY+1,W0-2,1,t===0?'#7b7566':'#7d8289');for(let X=X0+7;X<X0+W0-4;
   X+=13)r(X,GY+1,1,3,'#26231e')
 /* outside, against the wall */
 if(t===0){for(let k=0;k<3;k++)r(HX-3,GY-20+k*5,2,3,'#4b6a33');std(x,'planter',HX-14>0?HX-14:0,GY+2)}
 if(t===1)std(x,'flowerb',0,GY+1,{});
}
