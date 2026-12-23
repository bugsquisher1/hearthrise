// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/estate.js — THE MANOR, THE KEEP AND THE CASTLE, CUT OPEN
//
// Pixel drawing only, at one art pixel to two screen pixels: rectangles, light and the world's own props (./brush.js). Ported from the owner-approved
// prototype (2026-12-22, art/ui-concepts/2026-12-22/town). Nothing here is a rule: what is drawn is what the caller read from the server.
// K holds ./home-house.js's brushes (beam, planks, stairs).
// ════════════════════════════════════════════════════════════════════════
import { rn, lit, std } from './brush.js';
import { chestFront } from './chest-front.js';
import { flameMark, grateFire, drum, royal } from './estate-brush.js';

/* ── the rooms ── */
export function estate(r,x,g,o,K){const n=rn(197),{t,HX,HW,split,GY,gt,ut,top,h}=g,R=HX+HW,f=GY-4,uf=gt-4,tall=h>310,sw=g.sw,W=split-HX,V=R-split;
 const col=(X,Y,H,c)=>{c=c||['#a89d83','#ddd2b4','#6f6651'];r(X-1,Y,8,H,'#17140f');r(X,Y,6,H,c[0]);r(X,Y,2,H,c[1]);r(X+5,Y,1,H,c[2]);r(X-2,Y,10,4,'#17140f');
   r(X-1,Y+1,8,2,c[1]);r(X-2,Y+H-5,10,5,'#17140f');r(X-1,Y+H-4,8,3,c[1])};
 const carpet=(X,Y,W,c)=>{r(X,Y,W,4,c[0]);r(X,Y,W,1,c[1]);for(let k=3;k<W-3;k+=6){r(X+k,Y+1,3,1,c[2]);r(X+k+1,Y+2,1,1,c[2])}for(let k=0;k<4;k+=2){r(X-2,Y+k,2,1,c[2]);
   r(X+W,Y+k,2,1,c[2])}};
 const face=(X,Y,W,H,k)=>{/* a framed portrait: a different sitter for every k */r(X,Y,W,H,'#120c07');r(X+1,Y+1,W-2,H-2,'#a8792c');r(X+1,Y+1,W-2,1,'#f0cf7e');
   r(X+2,Y+2,W-4,H-4,'#120c07');r(X+3,Y+3,W-6,H-6,['#2c3a34','#3a2a24','#29313f'][k%3]);
   const c=X+(W>>1),b=['#8a2a1e','#3d5a7a','#4d6b45'][k%3],q=['#3a2416','#8f8573','#a8672c'][k%3];r(c-3,Y+H-10,6,7,b);r(c-4,Y+H-8,8,5,b);r(c-2,Y+H-15,4,5,'#d0a07a');
   r(c-2,Y+H-16,4,2,q);r(c-3,Y+H-15,1,3,q);if(k%3===1){r(c-1,Y+H-11,3,2,q)}r(c,Y+H-7,1,1,'#f0cf7e')};
 const shelfBooks=(X,Y,W,H)=>{r(X-2,Y-H-3,W+4,4,'#120c07');r(X-1,Y-H-2,W+2,2,'#8a5a36');r(X-1,Y-H,W+2,H,'#120c07');r(X,Y-H,W,H,'#4a2f1c');for(let y=Y-H+1;y<Y-6;
   y+=9){r(X+1,y,W-2,8,'#1c110a');let k=1;while(k<W-3){if(n()<.1){r(X+k,y+4,4,4,'#c9a65c');k+=5;continue}const q=5+(n()*3|0),v=n()<.3?1:2;
   r(X+k,y+8-q,v,q,['#7f2a22','#3f5a4a','#a8792c','#3b4f66','#6d4a72','#8f8573'][n()*6|0]);k+=v+(n()<.12?1:0)}r(X,y+8,W,1,'#8a5a36')}r(X,Y-5,W,5,'#5c3a22');
   r(X,Y-5,W,1,'#8a5a36');r(X+(W>>1),Y-4,1,4,'#2a1a10')};
 const chandelier=(X,Y,W,L,gem)=>{r(X,Y,1,L,'#6a5a38');const y=Y+L;r(X-1,y-3,3,8,'#c9a65c');r(X-W/2|0,y+3,W,2,'#17120c');r(X-W/2|0,y+3,W,1,'#f0cf7e');for(let i=0;i<W;
   i++){const u=i/(W-1)*2-1;r(X-W/2+i|0,y+3+(1-u*u)*4|0,1,1,'#c9a65c')}const N=W>30?7:5;for(let k=0;k<N;k++){const a=(X-W/2+1+k*(W-3)/(N-1))|0;r(a,y-1,2,4,'#efe6cf');
   r(a,y-3,2,2,'#ffd27a');if(gem)r(a,y+6+(k%2),1,2,'#cfe2ea')}lit(x,X,y,W*1.5,.36,'255,206,130')};
 const drape=(X,Y,W,H,c)=>{for(let i=0;i<W;i++)r(X+i,Y,1,H,i%4===0?c[0]:i%4===2?c[2]:c[1])};
 const niche=(X,Y,W,H,c)=>{for(const p of [1,0])for(let y=p?0:1;y<H;y++){const q=y<W*.5?Math.sqrt(1-Math.pow(1-y/(W*.5),2))*W/2:W/2,e=p?1:0;
   r(X+W/2-q-e,Y+y,2*q+2*e,1,c[p])}};
 /* a stair of solid stone, with a carpet and a rail when the house can afford them */
 const grand=(X,Y,W,H,c)=>{const N=12;for(let i=0;i<N;i++){const X0=X+W-(i+1)*W/N|0,y=Y-(i+1)*H/N|0,ww=Math.ceil(W/N)+1;r(X0,y,ww,Y-y,c.body);r(X0,y,ww,1,c.lip);
   r(X0,y+1,ww,2,c.edge);if(c.rug){r(X0,y,ww,2,c.rug[0]);r(X0,y,ww,1,c.rug[1])}}
  for(let y=Y-3;y>Y-H;y-=8){const a=X+W-((Y-y)/H)*W+5;if(a<X+W)r(a,y,X+W-a,1,c.edge)}
  for(let a=X+W-22;a>X+4;a-=9){const q=(X+W-a)/W*H-14;if(q>8){r(a,Y-q,6,q-4,c.edge);r(a,Y-q,6,1,c.body);r(a+5,Y-q,1,q-4,c.lip)}}
  if(c.arch){niche(X+W-15,Y-22,12,22,['#120d09',c.lip]);if(c.arch>1){r(X+W-11,Y-9,4,9,'#c9a65c')}}
  for(let i=0;i<N-1;i++){const a=X+W-(i+1)*W/N+1|0,y=Y-(i+1)*H/N|0;r(a,y-10,1,10,c.rail[0]);r(a+1,y-7,1,3,c.rail[1])}for(let i=0;i<W-3;
    i++)r(X+W-i-1,Y-H/N-12-(i*H/W)|0,1,2,i%7?c.rail[0]:c.rail[1]);r(X+W-3,Y-19,4,19,'#17120c');r(X+W-2,Y-18,2,18,c.rail[0]);r(X+W-3,Y-22,4,4,c.rail[1])};
 const chests=(P,back)=>{if(back)back();for(let i=0;i<Math.min(o.chests,4);i++){const im=chestFront(i+1),[a,b]=P[i];x.drawImage(im,a|0,b-im.height|0)}};
 const well=()=>{r(split-sw,uf,sw,6,'#0c0806')};
 const railUp=c=>{for(let k=0;k<sw;k+=5)r(split-sw+k,uf-10,1,10,c[0]);r(split-sw-1,uf-11,sw+1,2,c[1])};
 if(t===3){/* ═══ MANOR ═══ */
  const H=top-(tall?24:12),C=['#46566a','#303d4d','#64788c'],trimC=['#cfc4a6','#ece2c6','#8d8369'];
  for(const X of [HX+16,HX+HW/2-7,R-31]){K.cap(X,top-H-9+(X===HX+HW/2-7?0:6),26,1)}
  for(let y=0;y<H;y++){const q=y/H,i0=Math.round((1-Math.pow(q,.6))*34),X=HX-9+i0,ww=HW+18-2*i0;r(X-1,top-H+y,ww+2,1,'#0c0d0f');r(X,top-H+y,ww,1,y%6===5?C[1]:C[0]);
    if(y%6===0)for(let i=(y/6%2)*5;i<ww;i+=10)r(X+i,top-H+y,7,1,C[2]);else if(y%6<5)for(let i=(y/6|0)%2*5;i<ww;i+=10)r(X+i,top-H+y,1,1,C[1])}
  r(HX+27,top-H-3,HW-54,4,'#0c0d0f');r(HX+28,top-H-2,HW-56,2,trimC[0]);for(let X=HX+30;X<R-30;X+=6)r(X,top-H-6,2,4,trimC[0]);r(HX+28,top-H-7,HW-56,1,trimC[1]);
  /* end gables in dressed stone, a tall lit window in each */
  for(const c of [HX+26,R-26]){const gh=Math.min(H-3,46);for(let y=0;y<gh;y++){const q=Math.min(22,3+y*.74);r(c-q-2,top-gh+y,2*q+4,1,'#0c0d0f');
    r(c-q-1,top-gh+y,2*q+2,1,trimC[1]);r(c-q+1,top-gh+y,2*q-2,1,y%6===5?'#a2977b':'#bdb294')}
   r(c-6,top-24,12,22,'#17120c');r(c-5,top-23,10,20,'#e8963f');r(c-4,top-22,8,17,'#ffd78c');r(c,top-23,1,20,'#5a3f26');r(c-5,top-14,10,1,'#5a3f26');
     r(c-7,top-3,14,2,trimC[1]);lit(x,c,top-13,22,.3);r(c-1,top-gh-5,2,5,'#d8b46c');r(c-3,top-gh+10,6,6,trimC[2]);r(c-2,top-gh+11,4,4,trimC[1])}
  for(const c of [HX+HW/2-22,HX+HW/2+22]){const y=top-(tall?31:24);for(let k=0;k<9;k++){r(c-k-3,y+k,2*k+6,1,'#0c0d0f');
    r(c-k-2,y+k,2*k+4,1,trimC[k>6?1:0])}r(c-9,y+9,18,18,'#0c0d0f');r(c-8,y+9,16,17,trimC[0]);r(c-5,y+11,10,13,'#17120c');r(c-4,y+12,8,11,'#ffcf7e');
    r(c,y+12,1,11,'#5a3f26');r(c-4,y+17,8,1,'#5a3f26');lit(x,c,y+17,16,.3)}
  r(HX-12,top-2,HW+24,6,'#0c0d0f');r(HX-11,top-1,HW+22,3,trimC[0]);r(HX-11,top-1,HW+22,1,trimC[1]);for(let X=HX-10;X<R+10;X+=5)r(X,top+2,3,1,trimC[2]);
  /* walls: green damask upstairs, red below, oak to the waist */
  const paper=(X,Y,W,H,c)=>{r(X,Y,W,H,c[0]);for(let b=0;b<H;b+=9)for(let a=(b/9%2)*6;a<W-3;a+=12){r(X+a+1,Y+b+1,1,5,c[1]);r(X+a,Y+b+2,3,2,c[1]);
    r(X+a+1,Y+b+3,1,1,c[2])}const y=Y+H-24;r(X,y,W,20,'#5a3b26');r(X,y,W,2,'#9c7048');r(X,y+2,W,1,'#2a1a10');for(let a=2;a<W-5;a+=14){r(X+a,y+5,11,12,'#472d1c');
    r(X+a,y+5,11,1,'#2a1a10');r(X+a+1,y+16,10,1,'#7a5436')}r(X,Y,W,4,'#cfc4a6');r(X,Y+3,W,1,'#8d8369');const s=x.createLinearGradient(0,Y,0,Y+H);
    s.addColorStop(0,'rgba(8,6,4,.42)');s.addColorStop(.5,'rgba(8,6,4,.08)');s.addColorStop(1,'rgba(8,6,4,.26)');x.fillStyle=s;x.fillRect(X,Y,W,H);
    r(X,Y+H-4,W,4,'#6a3f24');r(X,Y+H-4,W,1,'#a86f42');for(let a=5;a<W;a+=9)r(X+a,Y+H-3,1,3,'#3a2012')};
  paper(HX,ut,W,g.U,['#33493d','#40594a','#6c8465']);paper(split,ut,V,g.U,['#38405a','#475170','#7c86a4']);paper(HX,gt,W,g.G,['#6a2a26','#7c3631','#a3604c']);
    paper(split,gt,V,g.G,['#4f4433','#5e523e','#8a7a5a']);
  /* drawing room: carved stone fireplace with a portrait over it, a wall of books, a wing chair, a crystal chandelier */
  const fx=HX+5;r(fx-1,f-37,42,37,'#17140f');r(fx,f-36,40,36,'#c4b99c');for(let y=f-34;y<f;y+=8)r(fx,y,40,1,'#9a8f74');r(fx-3,f-40,46,6,'#17140f');
    r(fx-2,f-39,44,4,'#ece2c6');r(fx-2,f-36,44,1,'#9a8f74');for(const X of [fx+1,fx+33]){r(X,f-34,6,34,'#ddd2b4');r(X,f-34,1,34,'#f4ecd4');r(X+5,f-34,1,34,'#8d8369');
    r(X-1,f-4,8,4,'#ece2c6')}r(fx+14,f-33,12,5,'#ddd2b4');flameMark(r,fx+20,f-27,['#8d8369','#d8b46c','#f4ecd4']);niche(fx+9,f-24,22,24,['#120b07','#8d8369']);
    grateFire(r,x,fx+20,f-1,16,14);face(fx+10,gt+5,20,f-40-gt-6,1);for(const X of [fx+3,fx+34]){r(X,f-46,2,6,'#efe6cf');r(X,f-48,2,2,'#ffd27a')}
  carpet(HX+45,f+0,W-sw-48,['#6a1a18','#a02c22','#e6c986']);
  shelfBooks(HX+50,f,tall?24:22,46);const cx=HX+(tall?79:77);r(cx,f-24,13,22,'#120c07');r(cx+1,f-23,11,14,'#35563f');r(cx+1,f-23,3,14,'#4c7355');
    r(cx-1,f-13,15,9,'#120c07');r(cx,f-12,13,7,'#446a4c');r(cx,f-12,13,2,'#6a946b');r(cx,f-4,2,4,'#3a2416');r(cx+11,f-4,2,4,'#3a2416');face(cx-1,gt+9,15,19,0);
  chandelier(HX+62,gt+4,32,7,1);
  grand(split-sw,f,sw,g.G,{body:'#6e4629',lip:'#c08a55',edge:'#4f301b',rug:['#7a1d18','#a93a28'],rail:['#5a3420','#d8b46c'],arch:1});
  /* library stair landing, training gallery */
  K.win(HX+44,ut+11,13,19,'curt');face(HX+4,ut+9,13,18,2);face(HX+(tall?66:64),ut+9,14,19,0);std(x,'dummy',HX+15,uf);std(x,'srack',HX+46,uf);
    carpet(HX+4,uf,W-sw-10,['#22384a','#3d5f78','#d8c391']);well();railUp(['#5a3420','#d8b46c']);chandelier(HX+(W-sw)/2|0,ut+4,20,3,1);
  /* bedchamber: a carved bed under a tester, tall glass, writing table */
  const bx=split+7;r(bx-2,ut+8,38,6,'#120c07');r(bx-1,ut+9,36,4,'#74502f');r(bx-1,ut+9,36,1,'#c08a55');drape(bx-1,ut+13,6,uf-ut-13,['#243f33','#35594a','#4c7a64']);
    drape(bx+29,ut+13,6,uf-ut-13,['#243f33','#35594a','#4c7a64']);for(let k=0;k<30;k++)r(bx+3+k,ut+13,1,3+Math.abs(Math.sin(k*.6))*3|0,'#35594a');
    r(bx+5,ut+19,24,uf-ut-19,'#54341d');r(bx+8,ut+22,18,12,'#8a5c36');flameMark(r,bx+17,ut+33,['#8a5c36','#c99a45','#e6c986']);r(bx+5,uf-19,24,19,'#120c07');
    r(bx+6,uf-18,22,6,'#efe6d2');r(bx+7,uf-17,9,4,'#fff9ea');r(bx+18,uf-17,9,4,'#fff9ea');r(bx+6,uf-12,22,10,'#3f6b57');r(bx+6,uf-12,22,2,'#d8c391');for(let k=0;k<4;
    k++)r(bx+8+k*5,uf-7,2,2,'#7fa78c');r(bx+6,uf-3,22,3,'#74502f');
  const mx=R-23;r(mx+4,ut+14,13,21,'#120c07');r(mx+5,ut+15,11,19,'#d8b46c');r(mx+6,ut+16,9,17,'#6d8796');for(let k=0;k<7;k++)r(mx+7+k,ut+24-k,2,2,'#a9c0cc');
    r(mx,uf-17,21,17,'#120c07');r(mx+1,uf-16,19,15,'#74502f');r(mx+1,uf-16,19,2,'#b98a57');for(let y=uf-12;y<uf-2;y+=5){r(mx+3,y,15,4,'#5a3a22');
    r(mx+10,y+1,2,1,'#e6c986')}r(mx+3,uf-22,2,5,'#efe6cf');r(mx+3,uf-24,2,2,'#ffd27a');lit(x,mx+4,uf-22,20,.3);
  /* storage: a fitted oak cabinet with an arch to every chest */
  const c0=split+7;chests([[c0+2,f-3],[c0+V/2-3,f-3],[c0+2,f-30],[c0+V/2-3,f-30]],()=>{r(c0-1,gt+6,V-9,f-gt-6,'#120c07');r(c0,gt+7,V-11,f-gt-7,'#6e4629');
    r(c0-2,gt+6,V-7,3,'#c08a55');for(const Y of [gt+10,f-29])for(const X of [c0+1,c0+V/2-4]){r(X,Y,V/2-6,Y===gt+10?f-30-Y-0:26,'#1c110a');
    r(X,Y,V/2-6,1,'#2a1a10')}r(c0,f-30,V-11,3,'#c08a55');r(c0,f-3,V-11,3,'#9c6a40')});
  /* the shell */
  const post=(X,Y,H)=>{r(X,Y,7,H,'#17140f');r(X+1,Y,5,H,'#bdb294');for(let y=Y,k=0;y<Y+H;y+=8,k++){r(X+(k%2),y,6-(k%2)*2,7,trimC[0]);r(X+(k%2),y,6-(k%2)*2,1,trimC[1])}};
    post(HX-6,top+3,GY-top);post(R-1,top+3,GY-top);K.beam(split,ut+3,5,g.U-4,['#74502f','#a8784a','#120c07']);K.beam(split,gt+3,5,g.G-6,['#74502f','#a8784a','#120c07']);
  r(HX-7,gt-3,HW+14,5,'#17140f');r(HX-6,gt-2,HW+12,3,trimC[0]);r(HX-6,gt-2,HW+12,1,trimC[1]);r(split-sw,gt-3,sw-1,6,'#0c0806');
  for(let X=HX-9;X<R+9;X+=16){r(X,GY-1,15,9,'#a2977b');r(X,GY-1,15,1,'#ddd2b4');r(X+15,GY-1,1,9,'#4a463c')}r(HX-10,GY+8,HW+20,1,'#120c07');
  for(const X of [HX-9,R+2])for(let y=GY-3;y>(X<HX?ut:gt)+6;y-=4){const q=4+Math.sin(y*.3+X)*2|0;r(X-(q>>2),y,q+2,3,'#2f4d31');r(X,y,2,1,'#5d7f49');
    if(y%12===0)r(X+q-2,y,2,2,'#d98a9a')}
 }
 if(t===4){/* ═══ KEEP ═══ */
  const S=['#5d636b','#4b5057','#7d848d'],I=['#17191c','#3a4047','#6a727c'];
  /* a great square tower stands up behind, with a beacon on it */
  const dx=HX+HW/2-29,dY=tall?22:16;K.ashlar(dx,dY,58,top-dY,S[1],'#42474d','#676e77',8);r(dx-1,dY,1,top-dY,'#0c0d0f');r(dx+58,dY,1,top-dY,'#0c0d0f');
    {const s=x.createLinearGradient(dx,0,dx+58,0);s.addColorStop(0,'rgba(10,14,24,.1)');s.addColorStop(1,'rgba(8,10,18,.55)');x.fillStyle=s;x.fillRect(dx,dY,58,top-dY)}
  K.crenel(dx-3,dY,64,[S[0],S[2]]);for(let k=0;k<62;k+=6)r(dx-2+k,dY+8,3,3,'#0c0d0f');for(const X of [dx+13,dx+28,dx+43]){r(X-1,dY+(tall?22:16),4,13,'#0c0d0f');
    r(X-3,dY+(tall?27:21),8,3,'#0c0d0f')}
  r(dx+22,dY-12,14,3,I[0]);r(dx+24,dY-9,10,3,I[1]);grateFire(r,x,dx+29,dY-11,11,9);
  /* the fighting gallery: timber hung out over the wall, with drop holes */
  const gy=top-(tall?16:13);r(HX-10,gy-1,HW+20,top-gy+3,'#120c07');for(let X=HX-9;X<R+9;X+=7){r(X,gy+4,6,top-gy-3,n()<.4?'#4f3520':'#5f4229');
    r(X,gy+4,1,top-gy-3,'#2d1c0f')}r(HX-12,gy-3,HW+24,6,'#120c07');for(let X=HX-11;X<R+11;X+=9){r(X,gy-2,8,4,'#3d444c');r(X,gy-2,8,1,'#69717b')}for(let X=HX+8;X<R-6;
    X+=26){r(X,gy+6,8,4,'#120c07');r(X+1,gy+7,6,2,'#e08a34')}r(HX-10,top-1,HW+20,3,'#8a6039');for(let X=HX+2;X<R;X+=22){for(let k=0;k<6;k++)r(X+k,top+7-k,2,2,'#5a3f26')}
  K.room(HX,ut,W,g.U,'ash');K.room(split,ut,V,g.U,'ash');K.room(HX,gt,W,g.G,'ash');K.room(split,gt,V,g.G,'ash');
  const slit=(X,Y)=>{r(X-3,Y-1,9,22,'#0c0d0f');r(X-2,Y,7,20,S[2]);r(X,Y+1,3,18,'#101a26');r(X-1,Y+8,5,3,'#101a26');r(X+1,Y+2,1,15,'#5f7a90');
    lit(x,X+1,Y+10,18,.1,'150,180,210')};
  const torch=(X,Y)=>{r(X-1,Y,3,10,I[0]);r(X,Y+1,1,8,'#8a6039');r(X-2,Y-1,5,2,I[2]);r(X-1,Y-5,3,4,'#f08a34');r(X,Y-7,1,5,'#ffe09a');lit(x,X,Y-3,30,.42)};
  const hang=(k,X,Y)=>{if(k==='sword'){r(X-1,Y,3,18,'#0c0d0f');r(X,Y+1,1,16,'#c3cbd2');r(X-3,Y+4,7,2,'#8f7445');
    r(X,Y-3,1,5,'#5a3f26')}else if(k==='axe'){r(X,Y,1,22,'#8a6039');r(X-5,Y+1,11,7,'#0c0d0f');r(X-4,Y+2,3,5,'#a9b2ba');
    r(X+2,Y+2,3,5,'#8b949c')}else if(k==='spear'){r(X,Y,1,30,'#8a6039');r(X-1,Y-5,3,6,'#0c0d0f');r(X,Y-5,1,5,'#c3cbd2')}else{/* shield */for(let y=0;y<14;
    y++){const q=y<8?6:6-(y-8);r(X-q-1,Y+y,2*q+2,1,'#0c0d0f');r(X-q,Y+y,2*q,1,k==='r'?'#8a2a1e':'#3b4f66');r(X-1,Y+y,2,1,'#d8c391')}r(X-6,Y+5,12,2,'#d8c391')}};
  /* great hall: a rough hearth big enough to roast an ox, arms on the wall, a map on the table */
  const fx=HX+3;K.ashlar(fx,f-44,44,44,'#4b5057','#42474d','#676e77',7);r(fx-1,f-44,1,44,'#0c0d0f');r(fx+44,f-44,1,44,'#0c0d0f');r(fx-3,f-46,50,7,'#0c0d0f');
    r(fx-2,f-45,48,5,'#6a4a2c');r(fx-2,f-45,48,1,'#a8784a');for(let y=0;y<30;y++){const q=y<8?11+Math.sqrt(y/8)*6:17;
    r(fx+22-q,f-31+y,2*q,1,'#0d0a08')}grateFire(r,x,fx+22,f-1,24,17);r(fx+8,f-26,28,1,I[2]);r(fx+17,f-26,1,5,I[1]);r(fx+26,f-26,1,5,I[1]);hang('axe',fx+10,gt+5);
    hang('axe',fx+34,gt+5);hang('r',fx+22,gt+4);
  const tx=HX+52,tw=W-sw-58;r(tx-1,f-15,tw+2,6,'#0c0806');r(tx,f-14,tw,4,'#7a5433');r(tx,f-14,tw,1,'#b98a57');for(const X of [tx+2,tx+tw-5]){r(X,f-10,4,10,'#0c0806');
    r(X+1,f-10,2,9,'#5a3f26')}r(tx+4,f-17,tw-10,3,'#d8c391');r(tx+7,f-16,5,1,'#8a2a1e');r(tx+15,f-16,3,1,'#3b4f66');r(tx+tw-5,f-20,2,6,'#efe6cf');
    r(tx+tw-5,f-22,2,2,'#ffd27a');lit(x,tx+tw-4,f-20,24,.3);
  royal(r,tx+tw/2-7|0,gt+7,13,32,['#5a1814','#7f2319','#99362a']);if(tall){hang('spear',tx-1,gt+14);hang('spear',tx+tw,gt+14)}else hang('sword',tx-1,gt+14);
    r(tx+3,gt+2,W-sw-62,1,I[2]);
  grand(split-sw,f,sw,g.G,{body:'#565b62',lip:'#9aa1a9',edge:'#3a3f45',rail:['#33383e','#7b838c'],arch:1});torch(split-7,gt+16);
  /* armory */
  r(HX+3,ut+8,W-sw-6,3,'#0c0806');r(HX+3,ut+8,W-sw-6,2,'#6a4a2c');/** @type {[string, number][]} */ ([['sword',9],['axe',20],['b',32],['sword',43],['r',54],['spear',66],['sword',76]]).forEach(([k,a])=>{
    if(a<W-sw-4)hang(k,HX+a+2,ut+12)});std(x,'dummy',HX+13,uf);std(x,'armst',HX+(tall?64:60),uf);std(x,'arrowst',HX+36,uf);well();railUp(['#33383e','#7b838c']);
    torch(split-5,ut+20);
  /* the captain's quarters: iron bed, fur, foot locker, shield over the pillow */
  slit(R-14,ut+11);const bx=split+7;r(bx,uf-28,3,28,I[0]);r(bx+1,uf-27,1,27,I[2]);r(bx+37,uf-19,3,19,I[0]);r(bx+38,uf-18,1,18,I[2]);r(bx,uf-28,3,3,I[2]);
    r(bx+2,uf-14,36,9,'#120c07');r(bx+3,uf-13,34,7,'#6b5a48');r(bx+3,uf-13,34,2,'#8f7d66');for(let k=0;k<20;
    k++)r(bx+13+n()*23|0,uf-12+n()*6|0,2,1,n()<.5?'#4f4234':'#a08c72');r(bx+4,uf-17,9,5,'#cfc7b4');r(bx+2,uf-5,36,2,I[1]);hang('r',bx+17,ut+12);
    r(bx+29,ut+9,1,24,'#8a6039');royal(r,bx+30,ut+10,8,18,['#5a1814','#7f2319','#99362a']);const lx=R-23;r(lx,uf-13,20,13,'#0c0806');r(lx+1,uf-12,18,11,'#4a4f45');
    r(lx+1,uf-12,18,2,'#747a69');for(const a of [4,14])r(lx+a,uf-12,2,11,I[1]);r(lx+9,uf-8,3,4,'#b59658');r(lx+3,uf-19,8,6,'#0c0d0f');r(lx+4,uf-18,6,5,'#9aa3ab');
    r(lx+5,uf-16,4,1,'#17191c');
  /* storage: a strongroom behind an iron grille */
  const c0=split+6;chests([[c0+1,f],[c0+33,f],[c0+33,f-26],[c0+1,f-26]],()=>{r(c0,gt+4,V-8,f-gt-4,'rgba(8,9,12,.34)');for(let X=c0+2;X<R-3;
    X+=8){r(X,gt+4,2,f-gt-4,'#1c1f23');r(X,gt+4,1,f-gt-4,'#565e67')}for(const Y of [gt+12,gt+24]){r(c0,Y,V-8,2,'#1c1f23');
    r(c0,Y,V-8,1,'#565e67')}r(c0-1,f-26,V-7,3,'#0c0d0f');r(c0-1,f-26,V-7,1,I[2]);r(c0+V/2-7,gt+14,9,10,'#0c0d0f');r(c0+V/2-6,gt+15,7,8,'#8f7445');
    r(c0+V/2-3,gt+18,2,3,'#0c0d0f')});
  /* the shell: a battered foot, square towers with arrow slits */
  r(HX-3,gt-3,HW+6,6,'#0c0d0f');r(HX-2,gt-2,HW+4,4,S[0]);r(HX-2,gt-2,HW+4,1,S[2]);r(split-sw,gt-3,sw-1,7,'#0c0806');
    for(const [Y,H] of [[ut+3,g.U-5],[gt+3,g.G-3]]){r(split-1,Y,7,H,'#0c0d0f');r(split,Y,5,H,S[0]);r(split,Y,1,H,S[2]);for(let y=Y+6;y<Y+H;y+=8)r(split,y,5,1,'#33373c')}
  const TY=ut-(tall?26:14);for(const X of [HX-21,R+1]){const TW=20;K.ashlar(X,TY,TW,GY-TY,S[0],S[1],S[2],8);r(X-1,TY,1,GY-TY,'#0c0d0f');r(X+TW,TY,1,GY-TY,'#0c0d0f');
    const s=x.createLinearGradient(X,0,X+TW,0);s.addColorStop(0,'rgba(200,215,235,.08)');s.addColorStop(1,'rgba(6,7,10,.5)');x.fillStyle=s;x.fillRect(X,TY,TW,GY-TY);
    for(const y of [TY+22,gt-18,gt+26]){const c=X+10;r(c-1,y,3,14,'#0c0d0f');r(c-3,y+5,7,3,'#0c0d0f')}K.crenel(X-3,TY-2,TW+6,[S[0],S[2]]);for(let k=0;k<TW+4;
    k+=5)r(X-2+k,TY+6,3,3,'#0c0d0f');for(let k=0;k<16;k++)r(X-(k>>2)-1,GY-16+k,TW+(k>>1)+2,1,k%8===7?'#33373c':S[1]);torch(X+10,gt+4)}
  r(HX-26,GY,HW+52,5,'#0c0d0f');r(HX-25,GY+1,HW+50,3,S[0]);r(HX-25,GY+1,HW+50,1,S[2])}
 if(t===5){/* ═══ CASTLE ═══ */
  const S=['#a89d83','#958a71','#ddd2b4'],G=['#a8792c','#e6c176','#fff0c0'],TY=ut-(tall?28:16),mid=HX+HW/2|0;
  /* the great hall's roof, a rose window under the flame, and turrets either side */
  const roof=(tall?17:9),rh=top-6-roof;drum(r,x,mid-66,13,top-(tall?40:26),top,tall?26:16,{win:[8],roof:['#37506b','#283b52','#54718c']});
    drum(r,x,mid+53,13,top-(tall?40:26),top,tall?26:16,{win:[8],roof:['#37506b','#283b52','#54718c']});
  for(let y=0;y<rh;y++){const q=3+(y+1)/rh*50;r(mid-q-2,roof+y,2*q+4,1,'#17140f');r(mid-q-1,roof+y,2*q+2,1,G[1]);r(mid-q+2,roof+y,2*q-4,1,y%7===6?'#8a7f67':S[0]);
    if(y%7===0)r(mid-q+2,roof+y,2*q-4,1,'#c4b99c')}
  const ry=top-(tall?27:18),rr=tall?14:10;for(let y=-rr-2;y<=rr+2;y++){const q=Math.sqrt(Math.max(0,(rr+2.5)*(rr+2.5)-y*y))|0;
    r(mid-q,ry+y,2*q+1,1,G[y<0?1:0])}for(let y=-rr;y<=rr;y++)for(let X=-rr;X<=rr;X++){const d=Math.sqrt(X*X+y*y);if(d>rr)continue;
    const a=Math.floor((Math.atan2(y,X)+Math.PI)/(Math.PI/6)),q=Math.abs((Math.atan2(y,X)+Math.PI)/(Math.PI/6)-Math.round((Math.atan2(y,X)+Math.PI)/(Math.PI/6)))*d;
    r(mid+X,ry+y,1,1,d<rr*.28?'#fff0c0':q<.55||Math.abs(d-rr*.62)<.6?'#4a3a22':d<rr*.62?['#e8a040','#c8452e'][a%2]:['#4f86a8','#e6c176','#b8402c'][a%3])}lit(x,mid,ry,
    rr*3.4,.5,'255,206,140');
  flameMark(r,mid,roof+1,null,tall?1:1);if(tall){r(mid-1,roof,2,3,G[0])}
  K.crenel(HX-3,top-7,HW+6,['#a89d83','#ddd2b4']);r(HX-3,top,HW+6,1,G[1]);for(let X=HX+2;X<R;X+=6)r(X,top-1,3,3,'#6f6651');
  /* rooms: pale stone, gilt cornice */
  for(const [X,Y,w1,H] of [[HX,ut,W,g.U],[split,ut,V,g.U],[HX,gt,W,g.G],[split,gt,V,g.G]]){K.room(X,Y,w1,H,'ash');r(X,Y+4,w1,3,'#6f6651');r(X,Y+4,w1,2,'#c4b99c');
    r(X,Y+6,w1,1,G[1]);r(X,Y+H-4,w1,4,'#8a8068');r(X,Y+H-4,w1,1,'#ddd2b4');for(let a=0;a<w1;a+=12)r(X+a,Y+H-3,6,3,'#5f3630')}
  const glass=(X,Y,W,H,k)=>{/* a tall stained window with the flame in it */r(X-3,Y-1,W+6,H+4,'#17140f');for(let y=0;y<5;
    y++)r(X-2+(4-y)*.8,Y-5+y,W+4-(4-y)*1.6,1,'#ddd2b4');r(X-2,Y,W+4,H+2,'#ddd2b4');
    const C=k?['#2f5a7e','#4f86a8','#7fb2cc','#c8452e']:['#7f2319','#b8402c','#e0803a','#3d6b8a'];for(let y=0;y<H;y++)for(let i=0;i<W;i++){const e=i%4===3||y%6===5;
    r(X+i,Y+y,1,1,e?'#2a2018':C[(i>>2)+(y/6|0)*3&3])}flameMark(r,X+(W>>1),Y+H*.62|0,['#e8a040','#ffd77e','#fff6d8']);
    lit(x,X+W/2,Y+H/2,H*1.3,.3,k?'150,200,230':'255,180,120')};
  /* throne room */
  const fx=HX+4,sx=split-sw,thx=(fx+34+sx)/2|0;r(fx-1,f-38,35,38,'#17140f');r(fx,f-37,33,37,'#c4b99c');r(fx-3,f-41,39,6,'#17140f');r(fx-2,f-40,37,4,'#efe6cc');
    r(fx-2,f-37,37,1,G[1]);for(const X of [fx+1,fx+27]){r(X,f-35,5,35,'#ddd2b4');r(X,f-35,1,35,'#fff6dc');r(X,f-35,5,2,G[1]);
    r(X-1,f-4,7,4,'#efe6cc')}flameMark(r,fx+16,f-25,G);niche(fx+7,f-23,19,23,['#120b07',G[0]]);grateFire(r,x,fx+16,f-1,14,14);
    royal(r,fx+8,gt+8,17,f-gt-52+(tall?0:0)>8?f-gt-50:14);
  /* the dais: three steps, a canopy with a crown, the seat of the house */
  r(thx-20,f-3,40,3,'#17140f');r(thx-19,f-3,38,2,'#ddd2b4');r(thx-16,f-6,32,3,'#17140f');r(thx-15,f-6,30,2,'#ddd2b4');r(thx-6,f-6,12,6,'#a02c22');
    r(thx-6,f-6,12,1,'#d2553f');
  glass(thx-6,gt+14,13,22,1);drape(thx-17,gt+9,7,f-gt-15,['#6a1a18','#8f261d','#b8402c']);drape(thx+11,gt+9,7,f-gt-15,['#6a1a18','#8f261d','#b8402c']);
    r(thx-18,gt+7,37,4,'#17140f');r(thx-17,gt+8,35,2,G[1]);for(let k=0;k<35;k++)r(thx-17+k,gt+10,1,2+Math.abs(Math.sin(k*.45))*4|0,'#a02c22');for(let k=-2;k<3;
    k++)r(thx+k*6,gt+4,2,4,G[k%2?1:2]);
  r(thx-10,f-34,21,28,'#17140f');r(thx-9,f-33,19,27,G[0]);r(thx-9,f-33,19,1,G[2]);r(thx-9,f-33,1,27,G[1]);r(thx-6,f-30,13,16,'#8f261d');r(thx-6,f-30,13,1,'#d2553f');
    for(const [a,b] of [[-3,-27],[3,-27],[0,-23],[-3,-19],[3,-19]])r(thx+a,f+b,1,1,G[1]);r(thx-8,f-15,17,5,'#b8402c');r(thx-8,f-15,17,1,'#e0705a');
    for(const X of [thx-11,thx+8]){r(X,f-20,4,14,'#17140f');r(X+1,f-19,2,12,G[1])}flameMark(r,thx,f-33,G);for(const X of [thx-10,thx+9]){r(X,f-37,2,4,G[1])}
  carpet(fx+36,f+0,Math.max(6,thx-21-fx-36),['#7a1d18','#a93a28','#e6c176']);chandelier(HX+(tall?50:44),gt+6,20,4,1);
  grand(sx,f,sw,g.G,{body:'#b8ad90',lip:'#fff6dc',edge:'#8a7f67',rug:['#8f261d','#c4473a'],rail:[G[0],G[1]],arch:2});
  /* hall of arms: stained glass, tapestry, plate armor on a plinth */
  const uw=W-sw;glass(HX+(uw>>1)-3,ut+14,12,uf-ut-28,0);std(x,'dummy',HX+8,uf);carpet(HX+4,uf,uw-8,['#22384a','#3f6480','#e6c176']);{const X=HX+uw-26;
    r(X,uf-4,22,4,'#17140f');r(X+1,uf-4,20,3,'#ddd2b4');std(x,'armst',X-1,uf-3)}well();railUp([G[0],G[1]]);royal(r,HX+4,ut+9,11,26,['#23405a','#33597a','#5383a4']);
    {const px=split-(sw>>1)-13,pw=26,ph=Math.min(38,uf-ut-24);r(px-2,ut+9,pw+4,ph+4,'#17140f');r(px-1,ut+10,pw+2,ph+2,G[0]);r(px-1,ut+10,pw+2,1,G[2]);
    r(px+1,ut+12,pw-2,ph-2,'#2b3f52');r(px+1,ut+12+ph*.55|0,pw-2,ph*.45-2|0,'#33482f');for(let k=0;k<5;
    k++)r(px+4+k*4,ut+12+ph*.55-(k===2?13:k%2?9:6)|0,4,k===2?14:k%2?10:7,k%2?'#a89d83':'#c4b99c');flameMark(r,px+14,ut+13+ph*.3|0,G)}chandelier(HX+(uw>>1)+18,ut+6,18,2,1);
  /* royal bedchamber */
  const bx=split+7,bw=V>70?44:42;glass(R-14,ut+13,8,20,1);r(bx-2,ut+9,bw+2,6,'#17140f');r(bx-1,ut+10,bw,4,G[0]);r(bx-1,ut+10,bw,1,G[2]);for(let k=0;k<5;
    k++)r(bx+3+k*(bw-8)/4|0,ut+6,2,4,G[k%2?1:2]);flameMark(r,bx+bw/2-1|0,ut+11,G);r(bx+6,ut+15,bw-14,uf-ut-15,'#5a1814');for(let y=ut+17;y<uf-18;
    y+=6)for(let a=9+(y%12?3:0);a<bw-10;a+=7)r(bx+a,y,1,1,G[1]);drape(bx-1,ut+14,8,uf-ut-14,['#6a1a18','#8f261d','#b8402c']);
    drape(bx+bw-9,ut+14,8,uf-ut-14,['#6a1a18','#8f261d','#b8402c']);r(bx-1,ut+34,8,2,G[1]);r(bx+bw-9,ut+34,8,2,G[1]);for(let k=0;k<bw-2;
    k++)r(bx+k,ut+14,1,2+Math.abs(Math.sin(k*.5))*4|0,'#b8402c');
  r(bx+6,uf-21,bw-14,21,'#17140f');r(bx+7,uf-20,bw-16,19,'#8f261d');r(bx+7,uf-20,bw-16,7,'#f4ecd8');r(bx+9,uf-19,8,4,'#fffaf0');r(bx+bw-19,uf-19,8,4,'#fffaf0');
    r(bx+7,uf-13,bw-16,2,G[1]);r(bx+7,uf-4,bw-16,3,G[0]);flameMark(r,bx+bw/2-1|0,uf-2,['#e6c176','#ffd77e','#fff6d8']);r(R-18,uf-17,15,17,'#17140f');
    r(R-17,uf-16,13,15,'#efe6cc');r(R-17,uf-16,13,2,G[1]);for(let y=uf-12;y<uf-2;y+=5){r(R-15,y,9,3,'#cfc4a6');r(R-11,y+1,1,1,G[0])}std(x,'cands',R-20,uf-17);
    lit(x,R-11,uf-34,22,.34);
  /* the treasury: chests on carpeted plinths between gilt columns, coin on the floor */
  const c0=split+6;chests([[c0+2,f-3],[c0+34,f-3],[c0+2,f-30],[c0+34,f-30]],()=>{for(const Y of [f-30,f-3]){r(c0-1,Y-1,V-6,5,'#17140f');r(c0,Y,V-8,3,'#ddd2b4');
    r(c0,Y,V-8,1,G[1]);r(c0+3,Y-1,V-14,2,'#8f261d')}niche(c0+1,gt+9,V/2-7,18,['#4a4234',G[0]]);niche(c0+V/2-1,gt+9,V/2-7,18,['#4a4234',G[0]])});for(let k=0;k<16;
    k++){const X=c0+2+n()*(V-14)|0;r(X,f-(n()*2|0)-1,3,1,k%3?G[1]:G[2])}
  for(let y=0;y<6;y++)r(c0+27-y,f-6+y,2*y+3,1,y%2?G[1]:G[0]);
  /* the shell */
  r(HX-3,gt-3,HW+6,6,'#17140f');r(HX-2,gt-2,HW+4,4,S[0]);r(HX-2,gt-2,HW+4,1,S[2]);r(HX-2,gt+1,HW+4,1,G[0]);r(sx,gt-3,sw-1,7,'#0c0806');col(split-1,ut+7,g.U-10);
    col(split-1,gt+7,g.G-10);
  drum(r,x,HX-22,22,TY,GY,Math.max(12,TY-(tall?12:8)),{win:[14,gt-TY-20,gt-TY+24],flame:1});
    drum(r,x,R,22,TY,GY,Math.max(12,TY-(tall?12:8)),{win:[14,gt-TY-20,gt-TY+24],flame:1});for(const X of [HX-17,R+5])royal(r,X,ut+8,12,30);
  for(const X of [HX-26,R-3]){r(X,GY-9,29,9,'#17140f');r(X+1,GY-8,27,8,S[0]);r(X+1,GY-8,27,1,S[2])}r(HX-27,GY,HW+54,6,'#17140f');r(HX-26,GY+1,HW+52,4,S[0]);
    r(HX-26,GY+1,HW+52,1,S[2]);r(HX-26,GY+4,HW+52,1,G[0])}}
