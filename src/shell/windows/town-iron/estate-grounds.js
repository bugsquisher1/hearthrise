// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/estate-grounds.js — THE GREAT HOMES' GROUNDS AND CELLARS, and every home's Garden beds
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// ════════════════════════════════════════════════════════════════════════
import { rn, lit, std } from './brush.js';
import { flameMark, grateFire, drum, royal } from './estate-brush.js';

const cypress=(r,X,Y,H)=>{for(let y=0;y<H;y++){const q=1+Math.sin(Math.min(1,y/H*1.15)*2.6)*4.2;r(X-q|0,Y-H+y,2*q|0,1,y%4===3?'#1d3323':'#27432c');
  r(X-q|0,Y-H+y,q*.7|0,1,y%3?'#3a5d3b':'#2f4d32')}r(X-1,Y-1,3,3,'#3a2517')};
const boxHedge=(r,X,Y,W,H,f)=>{const n=rn(X+Y*3+W|0);r(X,Y-H,W,H,'#223b26');r(X,Y-H,W,2,'#48693f');for(let i=0;i<W*H/9;
  i++)r(X+n()*(W-2)|0,Y-H+n()*(H-1)|0,2,1,n()<.5?'#2f4d31':'#3b5d39');if(f)for(let i=0;i<W/4;i++)r(X+n()*(W-2)|0,Y-H+n()*(H-3)|0,2,2,f[i%f.length]);
  r(X,Y-1,W,1,'#101c12')};
const parterre=(r,X,Y,W,H,f)=>{boxHedge(r,X,Y,W,H);const n=rn(W*H);r(X+3,Y-H+2,W-6,H-4,'#3a2a1c');for(let i=0;i<W*H/14;i++){const a=X+4+n()*(W-10)|0,b=Y-H+3+n()*(H-7)|0;
  r(a,b,2,2,f[i%f.length]);r(a,b+2,1,1,'#48693f')}};
/* ── the grounds: what stands behind the yard ── */
export function estateGrounds(r,x,g){const {t,w,GY,h}=g,back=GY-36,n=rn(611),X0=g.HX+g.HW+(t===3?8:18),tall=h>310;
 const veil=(y,a)=>{const v=x.createLinearGradient(0,y,0,back+6);v.addColorStop(0,`rgba(12,18,30,${a})`);v.addColorStop(1,'rgba(12,18,30,.08)');x.fillStyle=v;
   x.fillRect(X0,y,w-X0,back+6-y)};
 if(t===3){/* a terraced garden rises behind the balustrade: clipped alleys, a pavilion, a fountain */
  const y=back-20;r(X0,y-34,w,54,'#26382a');for(let i=0;i<120;i++)r(X0+n()*(w-X0)|0,y-34+n()*40|0,3,1,n()<.5?'#2f4631':'#1f2f24');for(let X=X0-4;X<w+8;
    X+=15)cypress(r,X,y-30,24+(X*7%9));boxHedge(r,X0,y-22,w-X0,9);const P=X0+(w-X0)*.62|0;
  r(P-3,y-24,6,44,'#8d8573');for(let k=0;k<44;k+=4)r(P-3-(k>>3),y-24+k,6+(k>>2),3,k%8?'#a39a84':'#8d8573');
  /* pavilion */const py=y-20;for(let k=0;k<15;k++){const q=4+k*1.25;r(P-q-1,py-46+k,2*q+2,1,'#0c0d0f');r(P-q,py-46+k,2*q,1,k%5===4?'#303d4d':'#4d6075');
    r(P-q,py-46+k,q*.7,1,'#6d8397')}r(P-1,py-52,2,6,'#d8b46c');r(P-23,py-31,46,5,'#17140f');r(P-22,py-30,44,3,'#ddd2b4');r(P-19,py-26,38,26,'rgba(255,190,100,.16)');
    for(const X of [P-20,P-8,P+5,P+17]){r(X-1,py-26,5,26,'#17140f');r(X,py-26,3,26,'#cfc4a6');r(X,py-26,1,26,'#f4ecd4')}lit(x,P,py-14,30,.4);r(P-24,py,48,3,'#17140f');
    r(P-23,py,46,2,'#cfc4a6');
  parterre(r,X0+3,y-2,P-X0-14,13,['#c96a7a','#e6c176','#d9d4c2']);parterre(r,P+9,y-2,w-P-12,13,['#8f86c0','#d9d4c2','#c96a7a']);veil(y-60,.34);std(x,'fountain',X0+8,y+2);
  /* the balustrade */r(X0-4,back-14,w,3,'#17140f');r(X0-4,back-13,w,2,'#ddd2b4');for(let X=X0-2;X<w;X+=6){r(X,back-11,3,10,'#b8ad90');r(X,back-11,1,10,'#ddd2b4');
    r(X-1,back-8,5,3,'#b8ad90')}r(X0-4,back-1,w,4,'#17140f');r(X0-4,back-1,w,3,'#a2977b');r(X0-4,back-1,w,1,'#ddd2b4');
    for(const X of [X0+2,P-14,P+8,w-14]){r(X-1,back-18,10,21,'#17140f');r(X,back-17,8,19,'#c4b99c');r(X,back-17,8,2,'#ece2c6');r(X+1,back-23,6,6,'#3b5d39');
    r(X+2,back-24,3,2,'#c96a7a')}}
 if(t===4){/* the outer ward: a watchtower with a beacon, palisade behind, the gatehouse in front */
  const y=back-30,S=['#565b63','#474c53','#737a83'];const wall=(X,Y,W,H)=>{for(let b=0;b<H;b+=8)for(let a=-((b/8)%2)*8;a<W;a+=16){const p=Math.max(0,a);
    r(X+p,Y+b,Math.min(15,W-p,a+15-p),7,(a*3+b)%5<2?S[1]:S[0]);r(X+p,Y+b,Math.min(15,W-p,a+15-p),1,S[2])}};
  const wx=w-30,wy=y-(tall?44:34);r(wx-1,wy,22,back-wy,'#17191c');r(wx,wy,20,back-wy,'#26292e');wall(wx,wy,20,back-wy);r(wx-5,wy-4,30,6,'#17191c');
    r(wx-4,wy-3,28,4,'#6a4a2c');r(wx-4,wy-3,28,1,'#a8784a');for(const X of [wx-3,wx+20]){r(X,wy-20,3,17,'#17120c');r(X,wy-20,2,17,'#6a4a2c')}for(let k=0;k<10;
    k++){r(wx+10-k*1.8-2,wy-30+k,k*3.6+4,1,'#17191c');r(wx+10-k*1.8-1,wy-30+k,k*3.6+2,1,k%4===3?'#2a2f35':'#454d56')}grateFire(r,x,wx+10,wy-5,12,10);
    r(wx+8,wy+16,4,13,'#0c0d0f');
  for(let X=X0;X<w;X+=7){const q=(X*13)%5;r(X,y-19-q,6,24+q,'#17120c');r(X+1,y-18-q,4,23+q,'#5f4229');r(X+1,y-18-q,1,23+q,'#8a6039');r(X+2,y-21-q,2,3,'#5f4229')}
  r(X0-4,y-1,w,back-y+5,'#17191c');wall(X0-4,y,w-X0+4,back-y+4);for(let X=X0-4;X<w;X+=13){r(X,y-8,9,9,'#17191c');r(X+1,y-7,7,8,S[0]);r(X+1,y-7,7,1,S[2])}veil(y-60,.34);
  /* the gate: two square towers, a studded door behind the portcullis */
  const gx=X0+(w-X0)*.44|0,ty=back-(tall?74:62);for(const X of [gx-34,gx+14]){r(X-1,ty,22,back-ty+5,'#17191c');wall(X,ty,20,back-ty+4);
    const s=x.createLinearGradient(X,0,X+20,0);s.addColorStop(0,'rgba(210,225,245,.08)');s.addColorStop(1,'rgba(6,8,12,.45)');x.fillStyle=s;x.fillRect(X,ty,20,back-ty+4);
    for(let k=0;k<24;k+=9){r(X-3+k,ty-9,8,10,'#17191c');r(X-2+k,ty-8,6,9,S[0]);r(X-2+k,ty-8,6,1,S[2])}r(X-3,ty,26,4,'#17191c');r(X-2,ty,24,3,S[2]);
    r(X+8,ty+14,4,14,'#0c0d0f');r(X+6,ty+19,8,3,'#0c0d0f');royal(r,X+4,ty+31,11,22,['#5a1814','#7f2319','#99362a'])}
  r(gx-14,ty+18,28,back-ty-13,'#17191c');wall(gx-14,ty+19,28,12);for(let k=0;k<28;k+=8)r(gx-14+k,ty+12,5,7,S[0]);const dy=ty+31;r(gx-12,dy,24,back-dy+4,'#0d0a08');
    for(let X=gx-12;X<gx+12;X+=6){r(X,dy+8,5,back-dy-4,'#4f3520');r(X,dy+8,1,back-dy-4,'#7a5433')}for(let Y=dy+12;Y<back+2;Y+=8){r(gx-12,Y,24,2,'#2a2f35');for(let X=gx-10;
    X<gx+12;X+=5)r(X,Y,1,1,'#9aa3ab')}for(let X=gx-11;X<gx+12;X+=5){r(X,dy,2,17,'#8b949c');r(X,dy+16,2,3,'#c3cbd2')}r(gx-12,dy+5,24,1,'#8b949c');
    r(gx-12,dy+11,24,1,'#8b949c');for(const X of [gx-15,gx+13]){lit(x,X+1,dy+10,26,.4);r(X,dy+9,3,8,'#17191c');r(X,dy+5,3,4,'#f08a34');r(X+1,dy+3,1,3,'#ffe09a')}}
 if(t===5){/* the inner ward: tower over tower, a chapel-long hall, and a gate with its doors standing open */
  const y=back-(tall?44:36),S={c:['#978c74','#857a63','#b8ad90']},blue=['#37506b','#283b52','#54718c'];
  drum(r,x,X0+4,17,y-(tall?26:16),back,tall?30:22,Object.assign({win:[10],roof:blue},S));const kx=X0+(w-X0)*.40|0;r(kx-1,y-(tall?40:28),36,back-y+(tall?40:28),'#17140f');
    for(let b=0,j=0;b<back-y+(tall?36:24);b+=8,j++)for(let a=-(j%2)*7;a<34;a+=14){const p=Math.max(0,a),q=Math.min(13,34-p,a+13-p);
    if(q>0){r(kx+p,y-(tall?40:28)+b,q,7,'#8a7f67');r(kx+p,y-(tall?40:28)+b,q,1,'#ab9f82')}}const ky=y-(tall?40:28);for(let k=0;k<38;k+=9){r(kx-2+k,ky-8,7,10,'#17140f');
    r(kx-1+k,ky-7,5,9,'#978c74');r(kx-1+k,ky-7,5,1,'#c4b99c')}for(let k=0;k<(tall?20:14);k++){const q=k*.9+1;r(kx+17-q-1,ky-6-(tall?20:14)+k,2*q+2,1,'#17140f');
    r(kx+17-q,ky-6-(tall?20:14)+k,2*q,1,k%5===4?blue[1]:blue[0]);r(kx+17-q,ky-6-(tall?20:14)+k,q*.7,1,blue[2])}flameMark(r,kx+17,ky-5-(tall?20:14));
    for(const a of [7,22]){r(kx+a,ky+9,6,13,'#17140f');r(kx+a+1,ky+10,4,11,'#f0a04a');r(kx+a+2,ky+11,2,8,'#ffe2a0');lit(x,kx+a+3,ky+15,14,.3)}
  drum(r,x,w-27,19,y-(tall?16:8),back,tall?28:20,Object.assign({win:[12]},S));veil(y-90,.4);
  r(X0-4,y-1,w,back-y+5,'#17140f');for(let b=0,j=0;b<back-y+4;b+=8,j++)for(let a=-(j%2)*8;a<w-X0+4;a+=16){r(X0-4+a,y+b,15,7,(a*3+b)%5<2?'#958a71':'#a89d83');
    r(X0-4+a,y+b,15,1,'#cbbf9f')}for(let X=X0-4;X<w;X+=13){r(X,y-8,9,9,'#17140f');r(X+1,y-7,7,8,'#a89d83');r(X+1,y-7,7,1,'#ddd2b4')}r(X0-4,y+2,w,1,'#a8792c');
  const gx=X0+(w-X0)*.56|0,hw=16;drum(r,x,gx-hw-15,15,y-10,back+4,tall?22:16,{win:[tall?18:14],flame:1});
    drum(r,x,gx+hw,15,y-10,back+4,tall?22:16,{win:[tall?18:14],flame:1});r(gx-hw,y-12,2*hw,back-y+16,'#17140f');r(gx-hw,y-10,2*hw,back-y+14,'#a89d83');for(let k=0;k<2*hw;
    k+=8){r(gx-hw+k,y-17,6,7,'#17140f');r(gx-hw+k+1,y-16,4,6,'#c4b99c')}r(gx-hw,y-10,2*hw,2,'#e6c176');flameMark(r,gx,y+4);const ay=y+7;for(let k=0;k<back+4-ay;
    k++){const q=k<11?Math.sqrt(1-Math.pow(1-k/11,2))*12:12;r(gx-q-2,ay+k,2*q+4,1,'#e6dcbf');r(gx-q,ay+k,2*q,1,'#2a1c12')}lit(x,gx,back-8,22,.75,'255,200,120');
    for(const X of [gx-12,gx+7]){r(X,ay+10,5,back-ay-6,'#5a3420');r(X,ay+10,1,back-ay-6,'#a86f42');r(X+1,ay+16,4,1,'#d8b46c');r(X+1,ay+26,4,1,'#d8b46c')}
  for(const X of [X0+18,gx-hw-24,gx+hw+22,w-6])if(X>X0&&X<w)cypress(r,X,back+8,30);boxHedge(r,X0-2,back+8,gx-hw-14-X0,9,['#c4473a','#e6c176','#f4ecd8']);
    boxHedge(r,gx+hw+12,back+8,w-gx-hw,9,['#c4473a','#e6c176','#f4ecd8'])}}
/* the yard's own floor in the three great properties, laid over the common ground */
export function estateLand(r,x,g){const {t,w,GY}=g,n=rn(733),X0=g.HX+g.HW,y0=GY-32,y1=GY+45;
 if(t===3){/* raked gravel between lawns */for(let y=GY-30;y<GY+46;y++)for(let X=X0;X<w;X+=1)if((X+y)%2===0&&n()<.10)r(X,y,2,1,n()<.5?'#a59b85':'#7f7663');for(let y=GY-4;
   y<GY+8;y++)r(X0,y,w-X0,1,y===GY-4||y===GY+7?'#5a5446':y%4?'#9b917b':'#8a806b');for(let i=0;i<150;i++)r(X0+n()*(w-X0)|0,GY-3+n()*10|0,2,1,n()<.5?'#b8ae97':'#756c59')}
 if(t===4){for(let Y=y0,j=0;Y<y1;Y+=9,j++)for(let X=X0-((j%2)*8);X<w;X+=16){const c=n();r(X,Y,15,8,c<.3?'#4a4e54':c<.6?'#555a61':'#50555b');r(X,Y,15,1,'#6c737b');
   r(X+15,Y,1,9,'#24272b');r(X,Y+8,16,1,'#24272b');if(c>.92){r(X+4,Y+3,4,2,'#3f5a37')}}}
 if(t===5){const gx=X0+18+(w-X0-18)*.56|0;for(let Y=y0,j=0;Y<y1;Y+=9,j++)for(let X=X0,i=0;X<w;X+=13,i++){const d=(i+j)%2;r(X,Y,13,9,d?'#8f846b':'#a99e83');
   r(X,Y,13,1,d?'#a99e83':'#cbbf9f');r(X+12,Y,1,9,'#5f5743');r(X,Y+8,13,1,'#5f5743')}x.fillStyle='rgba(14,18,30,.3)';x.fillRect(X0,y0,w-X0,y1-y0);for(let Y=y0;Y<y1;
   Y++){r(gx-9,Y,18,1,'#8f261d');r(gx-9,Y,1,1,'#e6c176');r(gx+8,Y,1,1,'#e6c176')}for(let Y=y0;Y<y1;Y+=9)r(gx-8,Y,16,1,'#b8402c')}}
/* ── the cellars of the three great properties. What is stored follows the Cellar's own upgrades; the vault it stands in follows the house ── */
export function estateCellar(r,x,g,lv){const n=rn(877),{t,HX,HW,CY,CH,split}=g,R=HX+HW,b=CY+CH-4,P={3:{a:'#6e4537',b:'#5a372c',c:'#8a5a48',j:'#3a221b',rib:['#8a5a48',
  '#b07a62'],fl:'#5c4a3a',lip:'#8a745c'},4:{a:'#474c53',b:'#3b4046',c:'#5f666f',j:'#23262a',rib:['#565c64','#808892'],fl:'#33373c',lip:'#5f666f'},5:{a:'#80765f',
  b:'#6d6450',c:'#a1967a',j:'#4b4434',rib:['#b0a588','#e2d7ba'],fl:'#6b5f4a',lip:'#c4b99c'}}[t],ch=t===3?5:8,cw=t===3?10:16;
 for(let y=0,k=0;y<CH;y+=ch,k++)for(let a=-(k%2)*(cw>>1);a<HW;a+=cw){const p=Math.max(0,a),w=Math.min(HW-p,a+cw-1-p);if(w<=0)continue;const q=n();r(HX+p,CY+y,w+1,ch,P.j);
   r(HX+p,CY+y,w,Math.min(ch-1,CH-y),q<.3?P.b:q>.88?P.c:P.a);if(t>3)r(HX+p,CY+y,w,1,P.c)}
 const sh=x.createLinearGradient(0,CY,0,CY+CH);sh.addColorStop(0,'rgba(6,5,8,.72)');sh.addColorStop(.5,'rgba(6,5,8,.26)');sh.addColorStop(1,'rgba(6,5,8,.42)');
   x.fillStyle=sh;x.fillRect(HX,CY,HW,CH);
 /* vaults: brick barrels, heavy round arches, or ribs springing from columns */
 const cx=split-13,bays=t===5?[[HX,(cx-14-HX)/2],[HX+(cx-14-HX)/2,(cx-14-HX)/2],[cx+15,(R-cx-15)]]:[[HX,cx-14-HX],[cx+15,R-cx-15]];
 for(const [X,W] of bays){const H=t===4?15:20;for(let i=0;i<W;i++){const u=i/W*2-1,d=H*(1-Math.sqrt(Math.max(0,1-u*u)));r(X+i|0,CY,1,d+3|0,P.rib[0]);
   r(X+i|0,CY+d+2|0,1,1,P.rib[1]);r(X+i|0,CY+d+3|0,1,1,'#120c09');if(t===3&&i%5===0)r(X+i|0,CY,1,d+2|0,P.j)}if(t===5){r(X+W/2-3|0,CY,6,7,P.rib[1]);
   flameMark(r,X+W/2|0,CY+13,['#a8792c','#e6c176','#fff0c0'])}
  const pr=X=>{r(X-1,CY+H-2,9,CH-H,'#120c09');r(X,CY+H-2,7,CH-H,P.rib[0]);r(X,CY+H-2,2,CH-H,P.rib[1]);r(X-2,CY+H-3,11,4,'#120c09');r(X-1,CY+H-2,9,2,P.rib[1]);
    r(X-2,b-4,11,4,P.rib[0]);r(X-2,b-4,11,1,P.rib[1])};if(X>HX&&X<cx-20)pr(X-3|0);if(X>cx)pr(X-1|0)}
 r(HX,b,HW,4,P.fl);r(HX,b,HW,1,P.lip);for(let a=9;a<HW;a+=t===3?11:17)r(HX+a,b+1,1,3,'#120c09');
 /* a stair winding down round its own post */
 const St=t===3?['#6e4629','#b07d4c','#3a2416']:t===4?['#565c64','#8b949d','#2a2e33']:['#a89d83','#efe6cc','#6f6651'];r(cx-13,CY,27,b-CY,'rgba(6,5,8,.5)');
   r(cx-13,CY-1,27,4,'#0c0806');for(let y=b-3,i=0;y>CY+1;y-=4,i++){const a=i*.62,c=Math.cos(a)*12,bk=Math.sin(a)<0;const X=c<0?cx+c:cx,W=Math.max(3,Math.abs(c));
   r(X,y,W+1,4,'#120c09');r(X,y,W+1,bk?1:2,bk?St[0]:St[1]);if(!bk)r(X,y+2,W+1,1,St[0])}r(cx-2,CY,5,b-CY,'#120c09');r(cx-1,CY,3,b-CY,St[0]);r(cx-1,CY,1,b-CY,St[1]);
 const jar=(X,Y,k)=>{const c=[['#7f3a26','#b8603c'],['#6d7a3f','#93a35a'],['#b08b3e','#dcb865'],['#8a5a78','#b17f9d'],['#4d6a78','#7c9aa8']][k%5];r(X,Y-9,7,9,'#0c0806');
   r(X+1,Y-8,5,7,c[0]);r(X+1,Y-8,1,7,c[1]);r(X+1,Y-10,5,2,t===5?'#e6c176':'#c9b98e')};
 const shelf=(X,Y,W,N)=>{const c=t===4?['#2a2e33','#6a727c']:t===5?['#8a5a30','#e6c176']:['#5a3420','#a86f42'];r(X,Y,W,4,'#0c0806');r(X,Y,W,3,c[0]);r(X,Y,W,1,c[1]);
   for(let i=0;i<N&&i*8+9<W;i++)jar(X+3+i*8,Y,i*3+(Y&3))};
 const L=HX+6,LW=cx-20-L,Q=cx+24,QW=R-Q-4,mid=CY+Math.round(CH*.5);
 const crate=(X,Y)=>{r(X,Y-13,18,13,'#0c0806');r(X+1,Y-12,16,11,'#6a4a2c');r(X+1,Y-12,16,1,'#a8784a');r(X+1,Y-7,16,1,'#33210f');r(X+3,Y-12,1,11,'#33210f');
   r(X+14,Y-12,1,11,'#33210f')};
 const honey=(X,Y,W,H)=>{/* bottles laid in a diamond rack */r(X-1,Y-H-1,W+2,H+2,'#0c0806');r(X,Y-H,W,H,t===5?'#8a5a30':'#5a3420');for(let y=0;y<H-5;y+=7)for(let a=0;
   a<W-5;a+=7){r(X+a+1,Y-H+y+1,6,6,'#140d08');if(n()<.85){r(X+a+2,Y-H+y+2,4,4,['#2f4a35','#5a1f26','#3d3a22'][n()*3|0]);
   r(X+a+3,Y-H+y+3,1,1,'#9fb8a0')}}r(X-1,Y-H-2,W+2,2,t===5?'#e6c176':'#a86f42')};
 const cell=(X,W)=>{r(X,b-46,W,46,'#0a0b0d');for(let a=2;a<W;a+=6){r(X+a,b-46,2,46,'#5f666f');
   r(X+a,b-46,1,46,'#8b949d')}for(const y of [b-46,b-26,b-3]){r(X-1,y,W+2,3,'#17191c');r(X-1,y,W+2,1,'#8b949d')}r(X+W-12,b-28,8,9,'#17191c');r(X+W-11,b-27,6,7,'#b59658')};
 const lamp=X=>{const y=CY+(t===4?20:25);r(X,CY+4,1,y-CY-4,'#6a5a38');r(X-4,y,9,10,'#0c0806');r(X-3,y+1,7,8,t===5?'#e6c176':'#8a6039');r(X-2,y+2,5,6,'#f0b45a');
   r(X-1,y+3,3,3,'#fff0c0');lit(x,X,y+5,50,.46)};
 if(!lv){crate(L+4,b);crate(L+24,b)}
 else if(t===3){shelf(L,mid,LW,lv>1?20:5);std(x,'turnips',L+2,b);std(x,'barrel',L+22,b);std(x,'churns',L+48,b);if(lv>1){std(x,'hops',L+72>cx-34?L+60:L+74,b);
   honey(Q,b,Math.min(29,QW),35);std(x,'jug',Q+34,b)}if(lv>2)std(x,'cask',R-40,b);if(lv>3)std(x,'bottles',Q,b-37)}
 else if(t===4){std(x,'arrows',L,b);crate(L+40,b);crate(L+44,b-13);std(x,'shields',L+60>cx-60?cx-62:L+62,b);if(lv>1)shelf(L,mid-4,LW,20);if(lv>1){cell(Q,QW);
   std(x,'kegs',Q+3,b)}else std(x,'kegs',Q,b);if(lv>2)std(x,'bottles',L+42,b-26)}
 else{shelf(L,mid-4,LW/2-10,20);shelf(L+LW/2+5,mid-4,LW/2-6,20);std(x,'cask',L+2,b);std(x,'apples',L+42,b);if(LW>100)std(x,'pots',L+LW/2+30,b);std(x,'urn',L+LW/2+4,b);
   if(lv>1){honey(Q,b,Math.min(43,QW-4),42);for(const X of [Q+8,Q+30])std(x,'cands',X-8,b-43)}if(lv>3)std(x,'cask',L+LW/2-6,b)}
 for(const X of t===5?[L+LW/4|0,L+LW*.78|0,Q+QW/2|0]:[L+LW/2|0,Q+QW/2|0])lamp(X);
 r(HX-1,CY-1,HW+2,1,'#120c07');r(HX-1,CY,1,CH,'#120c07');r(R,CY,1,CH,'#120c07');r(HX-1,CY+CH,HW+2,1,'#120c07')}
/* the front edge of the yard, and the frame round each Garden bed */
export function estateFront(r,x,g){const {t,w,h,YX}=g;if(t===3){boxHedge(r,YX,h-1,w-YX,10,['#d98a9a','#ece2c6']);const m=YX+(w-YX)*.62|0;std(x,'topiary',m-24,h-1);
  std(x,'topiary',m+8,h-1)}
 if(t===4){r(YX,h-13,w-YX,13,'#0c0d0f');for(let X=YX;X<w;X+=16){r(X,h-12,15,12,'#565b63');r(X,h-12,15,1,'#808892')}for(let X=YX+3;X<w;X+=9){for(let k=0;k<9;
   k++)r(X+k*.4|0,h-13-k,2,1,k>6?'#a8784a':'#5f4229')}}
 if(t===5){boxHedge(r,YX,h-10,w-YX,7,['#c4473a','#f4ecd8']);r(YX,h-10,w-YX,10,'#17140f');for(let X=YX+1;X<w;X+=6){r(X,h-8,3,6,'#c4b99c');
   r(X,h-8,1,6,'#efe6cc')}r(YX,h-10,w-YX,2,'#efe6cc');r(YX,h-3,w-YX,3,'#a89d83')}}
export const BEDS=[['#5a3f26','#8a6039'],['#5a3f26','#8a6039'],['#4a3220','#84572f'],['#8d8369','#cfc4a6'],['#4b5057','#7d848d'],['#a89d83','#efe6cc']];
/* the bed and the chest corner of the three smaller homes, so no two are furnished alike */
export function farmBed(r,X,Y){r(X-1,Y-26,3,26,'#120c07');r(X,Y-25,2,25,'#84572f');r(X+36,Y-17,3,17,'#120c07');r(X+36,Y-16,2,16,'#84572f');r(X+1,Y-13,36,9,'#120c07');
  r(X+2,Y-12,34,3,'#efe6d2');const C=['#a8452e','#d8b46c','#4f6b7a','#7d8a4a'];for(let a=0;a<24;a+=4)for(let b=0;b<8;b+=4)r(X+12+a,Y-12+b,4,4,C[(a/4+b/4*2)%4|0]);
  r(X+3,Y-16,9,5,'#fff9ea');r(X+3,Y-16,9,1,'#fff');r(X+1,Y-4,36,2,'#6e4629')}
