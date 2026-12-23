/* Drawn scenes for the Shop, all at one art pixel to two screen pixels, light from the upper left and from the fires.
   Built from the game's own world props plus a few pieces drawn here. STAND-IN marks what a PixelLab picture would replace. */
const SHOPKEEPER={n:'Bess Tolliver',t:'Shopkeeper'};
const spr=(x,k,X,Y,W,H,sx)=>{const im=IMG[k];if(!im)return;W=W||im.width;H=H||im.height;x.drawImage(im,sx||0,0,W,H,X|0,(Y-H)|0,W,H)};
const lit=(x,X,Y,R,a,c)=>{const g=x.createRadialGradient(X,Y,1,X,Y,R);g.addColorStop(0,`rgba(${c||'255,176,84'},${a})`);g.addColorStop(1,`rgba(${c||'255,150,60'},0)`);x.fillStyle=g;x.fillRect(X-R,Y-R,2*R,2*R)};
const dim=(x,w,h,a)=>{const g=x.createRadialGradient(w/2,h*.6,h*.3,w/2,h*.55,w*.62);g.addColorStop(0,'rgba(5,5,6,0)');g.addColorStop(1,`rgba(5,5,6,${a})`);x.fillStyle=g;x.fillRect(0,0,w,h)};
/* paint on a loose sheet, then put a dark line round everything that was painted */
function figure(W,H,fn){const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),r=(X,Y,w,h,col)=>{x.fillStyle=col;x.fillRect(X,Y,w,h)};const oval=(cx,cy,rx,ry,col)=>{for(let y=-ry;y<=ry;y++){const k=Math.round(rx*Math.sqrt(Math.max(0,1-(y*y)/((ry+.4)*(ry+.4)))));r(cx-k,cy+y,2*k,1,col)}};fn(r,x,oval);
 const d=x.getImageData(0,0,W,H),a=d.data,o=new Uint8ClampedArray(a);for(let y=0;y<H;y++)for(let X=0;X<W;X++){const i=(y*W+X)*4;if(a[i+3]>0)continue;let n=0;for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){const p=X+u,q=y+v;if(p>=0&&q>=0&&p<W&&q<H&&a[(q*W+p)*4+3]>200)n=1}if(n){o[i]=10;o[i+1]=8;o[i+2]=8;o[i+3]=255}}d.data.set(o);x.putImageData(d,0,0);return c}
/* STAND-IN: Bess Tolliver. Copper hair going grey, a charcoal pencil through the bun, brass spectacles, and an apron strung with the
   same parchment tags that hang from the shelves. */
let KEEP;const keeper=()=>KEEP||(KEEP=figure(58,60,(r,x,o)=>{
 const sk='#d9a27a',sl='#efc09a',sd='#a86f52',hr='#9c4a26',hl='#c56c3a',hd='#642a18',gy='#b9a394',gn='#4d5f3c',gl='#6b8050',gd='#33412a',ap='#7a5232',al='#9a6c43',ad='#54361f',br='#e6c986';
 /* back hair and bun */
 o(29,5,6,5,hd);o(28,4,5,4,hr);r(25,2,4,1,hl);r(24,3,2,2,hl);r(31,3,2,1,gy);o(29,14,10,9,hd);
 /* shoulders and sleeves */
 o(29,38,19,11,gd);o(28,37,18,10,gn);r(11,36,36,24,gn);r(13,30,10,2,gl);r(12,32,6,8,gl);r(42,36,5,20,gd);
 r(8,40,8,12,gn);r(8,40,2,11,gl);r(43,39,8,13,gd);r(44,39,4,12,gn);
 /* rolled cuffs and forearms resting on the counter */
 r(7,50,10,3,'#d8cdb4');r(7,52,10,1,'#a89a7e');r(42,50,10,3,'#c8bb9f');r(8,53,14,5,sk);r(8,53,13,1,sl);r(20,54,6,4,sk);r(20,54,5,1,sl);r(37,53,14,5,sk);r(38,53,11,1,sl);r(33,54,6,4,sk);r(8,57,18,1,sd);r(33,57,18,1,sd);
 /* apron, with its straps and tags */
 r(20,36,19,24,ap);r(20,36,2,24,al);r(37,36,2,24,ad);r(20,36,19,2,al);r(20,28,3,9,ap);r(36,28,3,9,ad);r(22,46,15,1,ad);
 r(23,42,13,1,'#c9b98e');for(const [a,b] of [[23,43],[28,44],[33,43]]){r(a,b,4,5,'#d8c391');r(a,b,4,1,'#efe0b4');r(a+1,b+2,2,1,'#7a5a34')}
 /* scarf at the neck */
 r(24,26,11,5,sd);r(22,29,15,4,'#8a2a1e');r(23,29,12,1,'#b2442e');r(28,32,4,3,'#74211a');
 /* face */
 o(29,17,8,9,sk);r(22,12,4,9,sl);r(24,9,8,2,sl);r(35,13,2,9,sd);r(26,25,7,1,sd);
 /* hair over the brow, a grey streak on the right */
 r(21,9,17,3,hr);r(20,11,3,8,hr);r(36,11,3,8,hd);r(22,8,14,2,hl);r(21,11,2,3,hl);r(31,8,3,3,gy);r(34,10,2,3,gy);r(24,11,3,1,hl);
 /* spectacles and eyes */
 r(23,15,5,1,br);r(23,19,5,1,'#b59658');r(22,16,1,3,br);r(28,16,1,3,br);r(30,15,5,1,br);r(30,19,5,1,'#b59658');r(35,16,1,3,'#b59658');r(29,16,1,1,br);r(23,16,5,3,'#f3e3cf');r(30,16,5,3,'#ead6c0');r(25,16,2,2,'#2c3a2a');r(31,16,2,2,'#2c3a2a');r(25,16,1,1,'#7d946c');r(31,16,1,1,'#7d946c');r(23,13,4,1,hd);r(31,13,4,1,hd);
 /* nose, cheeks, half a smile */
 r(28,19,2,2,sd);r(28,18,1,2,sl);r(22,20,3,2,'#cf8263');r(33,20,3,2,'#c2745a');r(26,23,6,1,'#8a3a2c');r(31,22,1,1,'#8a3a2c');r(27,24,4,1,'#c98468');
 /* the pencil through the bun, a tag in the right hand */
 r(20,4,3,1,'#c9a65c');r(35,1,4,1,'#c9a65c');r(39,0,2,1,'#2a2420');r(17,5,3,1,'#c9a65c');
 r(22,50,9,6,'#d8c391');r(22,50,9,1,'#efe0b4');r(24,52,5,1,'#7a5a34');r(24,54,3,1,'#7a5a34');r(21,52,2,3,sk);
}));
/* the counter under the awning: stocked shelves, the shopkeeper, and room on the wood for whatever is picked */
function stallScene(w,h){return pxCanvas(w,h,(r,x)=>{const n=rn(19),ct=h-22;r(0,0,w,h,'#120b07');for(let y=0;y<ct;y+=10){r(0,y,w,9,y%20?'#2b1b11':'#301f14');r(0,y,w,1,'#3d2819');for(let i=0;i<7;i++)r(n()*(w-16)|0,y+2+(n()*6|0),4+(n()*12|0),1,'#22150d')}
 lit(x,w*.70,h*.42,64,.30);lit(x,w*.24,h*.4,40,.16);
 const jar=(X,Y,c,l)=>{r(X,Y-9,7,9,'#0c0806');r(X+1,Y-8,5,7,c);r(X+1,Y-8,1,7,l);r(X+1,Y-10,5,2,'#6b4a2e');r(X+1,Y-10,5,1,'#a8784a')},shelf=(X,Y,W)=>{r(X,Y,W,4,'#0c0806');r(X,Y,W,3,'#5a3a22');r(X,Y,W,1,'#8a6039');for(let k=X+5;k<X+W-4;k+=W-14){r(k,Y+3,2,5,'#2c3037');r(k,Y+3,1,5,'#5a616b')}};
 const s1=Math.round(h*.36),s2=Math.round(h*.68);
 shelf(4,s1,82);jar(8,s1,'#7f3a26','#b8603c');jar(16,s1,'#6d7a3f','#93a35a');jar(24,s1,'#b08b3e','#dcb865');spr(x,'basket',34,s1);jar(56,s1,'#4d6a78','#7c9aa8');jar(64,s1,'#8a5a78','#b17f9d');r(74,s1-6,10,2,'#c9b98e');r(74,s1-4,10,2,'#8a3a2c');r(74,s1-2,10,2,'#56704a');
 if(h>78){shelf(4,s2,82)}
 shelf(w-34,s1,32);spr(x,'apples',w-31,s1);jar(w-10,s1,'#b08b3e','#dcb865');shelf(w-34,s2,32);jar(w-32,s2,'#4d6a78','#7c9aa8');jar(w-24,s2,'#7f3a26','#b8603c');r(w-15,s2-7,12,7,'#0c0806');r(w-14,s2-6,10,6,'#d8c391');r(w-14,s2-6,10,1,'#efe0b4');
 /* hanging lamp and herbs from the beam */
 for(const [X,c] of [[92,'#5f7a48'],[99,'#8a6a3c']]){r(X+1,0,1,8,'#8d7a58');r(X-1,8,5,3,c);r(X-2,11,7,5,c);r(X,16,3,3,'#3d4f30')}
 r(w-46,0,1,7,'#5a616b');r(w-49,7,7,9,'#0c0806');r(w-48,8,5,7,'#f0b45a');r(w-47,9,3,4,'#ffe6a6');r(w-50,6,9,2,'#4a505a');lit(x,w-45,12,26,.4);
 /* the drawn takes: each stands behind the counter with her hands on the wood where the scene is tall enough, else the counter hides her lower half */
 const T={3:[12,6,66,82],1:[14,8,68,81],2:[16,16,54,67]}[SHOP.keep],im=T&&IMG['keep'+SHOP.keep];x.fillStyle='rgba(0,0,0,.35)';x.fillRect(w-88,ct-3,46,4);
 if(im)x.drawImage(im,T[0],T[1],T[2],T[3],w-65-(T[2]>>1),Math.max(1,ct-T[3]+(SHOP.keep==='3'?1:3)),T[2],T[3]);else x.drawImage(keeper(),w-95,ct-55);
 /* the counter */
 r(0,ct,w,22,'#0c0806');r(0,ct+1,w,6,'#8a5c36');r(0,ct+1,w,1,'#c08a55');for(let i=0;i<22;i++)r(n()*(w-14)|0,ct+3+(n()*3|0),5+(n()*12|0),1,n()<.5?'#6f4728':'#a06c40');r(0,ct+7,w,2,'#1c110a');r(0,ct+9,w,13,'#4a2f1b');r(0,ct+9,w,1,'#6b4629');for(let X=22;X<w;X+=31)r(X,ct+9,1,13,'#2a190f');
 r(14,ct,62,2,'#9c3324');r(14,ct+2,62,5,'#74211a');r(14,ct+7,62,1,'#3a0f0c');for(let X=14;X<76;X+=4)r(X,ct+8,2,1,'#c9a65c');lit(x,46,ct-16,30,.22);
})}
/* ── the four services ── */
const SVCSCENE={
 bless(w,h){return pxCanvas(w,h,(r,x)=>{const n=rn(5),f=h-10,c=w/2|0;r(0,0,w,h,'#2a2c31');for(let y=0;y<f;y+=11)for(let X=-(y/11%2)*9;X<w;X+=20){r(X,y,19,10,n()<.3?'#383b41':'#31343a');r(X,y,19,1,'#474b52');r(X+19,y,1,10,'#1a1b1f');r(X,y+10,20,1,'#1a1b1f')}
  /* carved apse: pilasters, a pointed arch, the flame cut in the stone */
  for(const X of [c-40,c+31]){r(X-1,6,11,f-6,'#0c0d0f');r(X,7,9,f-7,'#50545b');r(X,7,2,f-7,'#767c85');r(X+7,7,2,f-7,'#363940');r(X-3,4,15,5,'#0c0d0f');r(X-2,4,13,4,'#646a73');r(X-2,4,13,1,'#8f98a4');r(X-2,f-6,13,6,'#646a73');for(let y=18;y<f-12;y+=13){r(X+3,y,3,3,'#2a2c31');r(X+4,y+1,1,1,'#b59658')}}
  for(let y=0;y<f-6;y++){const k=y<26?Math.round(29*Math.sqrt(1-Math.pow(1-y/26,2))):29;r(c-k-2,y+4,2*k+4,1,'#646a73');r(c-k,y+4,2*k,1,'#17191d')}lit(x,c,h*.5,58,.5,'255,214,140');
  const fl=[[0,3],[1,5],[1,7],[2,9],[2,11],[1,11],[1,9],[2,7]];fl.forEach(([a,b],i)=>{r(c-(b/2|0),11+i*2,b,2,'#8f7445');r(c-(b/2|0),11+i*2,1,2,'#e6c986')});r(c-1,19,3,6,'#17191d');
  /* steps and altar */
  r(c-36,f-4,72,4,'#5c616a');r(c-36,f-4,72,1,'#8f98a4');r(c-28,f-8,56,4,'#4a4e56');r(c-28,f-8,56,1,'#7d8590');spr(x,'altar',c-15,f-8);
  lit(x,c,f-44,24,.6,'255,226,160');for(const X of [c-34,c+20])spr(x,'cstand',X-2,f-4,18,50);for(const X of [c-65,c+47]){spr(x,'fbanner',X,38);}spr(x,'cshrine',c-76,f);spr(x,'cshrine',c+30,f);for(const X of [c-27,c+27])lit(x,X,f-46,20,.4);lit(x,c-52,f-30,22,.3);lit(x,c+54,f-30,22,.3);
  r(0,f,w,h-f,'#3a3d43');r(0,f,w,1,'#666c75');for(let X=6;X<w;X+=24)r(X,f+1,1,9,'#1a1b1f');dim(x,w,h,.62)})},
 stam(w,h){return pxCanvas(w,h,(r,x)=>{const n=rn(9),f=h-10;r(0,0,w,h,'#8a7c5e');for(let i=0;i<240;i++)r(n()*w|0,n()*f|0,2,1,n()<.5?'#7a6d52':'#9a8c6c');r(0,f-22,w,22,'#5a3a22');for(let X=0;X<w;X+=8){r(X,f-22,1,22,'#331f12');r(X+1,f-22,1,22,'#74502f')}r(0,f-23,w,2,'#8a6039');for(const X of [0,56,112,w-5]){r(X,0,5,f-23,'#3a2517');r(X,0,1,f-23,'#6b4a2e')}r(0,0,w,6,'#3a2517');r(0,5,w,1,'#170e08');
  x.fillStyle='rgba(18,12,10,.42)';x.fillRect(0,0,w,f);
  /* the window: a clear night and the moon */
  r(66,12,36,32,'#170e08');r(68,14,32,28,'#16202e');for(let i=0;i<12;i++)r(69+(n()*30|0),15+(n()*18|0),1,1,'#b9c6d0');r(88,18,7,7,'#e8e2c4');r(87,19,9,5,'#e8e2c4');r(89,19,3,2,'#c9c3a4');r(68,36,32,6,'#0f1610');r(83,14,2,28,'#5a3a22');r(68,27,32,2,'#5a3a22');r(63,43,42,3,'#74502f');r(62,10,5,36,'#74211a');r(101,10,5,36,'#5a1814');r(62,10,2,36,'#9c3a2a');
  /* rug, bed, fire, table */
  r(38,f+2,74,6,'#74211a');r(40,f+3,70,1,'#c9a65c');r(40,f+6,70,1,'#c9a65c');
  spr(x,'bed',14,f+2);spr(x,'chest',42,f+1);const hx=w-44;lit(x,hx+18,f-14,66,.55);spr(x,'hearth',hx,f+1);
  const tx=74;r(tx,f-15,26,3,'#8a6039');r(tx,f-15,26,1,'#b98450');r(tx,f-12,26,1,'#2a1910');r(tx+2,f-11,3,12,'#5a3a22');r(tx+21,f-11,3,12,'#4a2f1b');spr(x,'chair',tx-19,f+1);
  /* the hourglass */
  const gx=tx+9,gy=f-34;r(gx-1,gy-1,13,21,'#0c0806');r(gx,gy,11,2,'#c9a65c');r(gx,gy,11,1,'#f0d27c');r(gx,gy+17,11,2,'#b59658');r(gx,gy+2,1,15,'#8f7445');r(gx+10,gy+2,1,15,'#6b5632');r(gx+1,gy+2,9,15,'#20262b');for(let i=0;i<7;i++){const k=4-Math.round(i*.6);r(gx+5-k,gy+2+i,2*k+1,1,i<3?'#7c97a3':'#e6c176');r(gx+5-k,gy+15-i,2*k+1,1,i<3?'#e6b45a':'#7c97a3')}r(gx+5,gy+8,1,6,'#f0d27c');
  r(tx+2,f-21,5,6,'#0c0806');r(tx+3,f-20,3,5,'#8f7445');r(tx+3,f-21,3,1,'#efe6cf');lit(x,gx+5,gy+9,18,.22);
  spr(x,'chart',118,38);r(0,f+1+7,w,2,'#170e08');for(let X=0;X<w;X+=19)r(X,f+1,1,9,'#2a1910');dim(x,w,h,.6)})},
 temper(w,h){return pxCanvas(w,h,(r,x)=>{const n=rn(3),f=h-10;r(0,0,w,h,'#1f1d1d');for(let y=0;y<f;y+=9)for(let X=-(y/9%2)*7;X<w;X+=15){r(X,y,14,8,n()<.35?'#34302e':'#2b2827');r(X,y,14,1,'#403b38')}
  r(0,0,w,5,'#3a2517');r(0,5,w,1,'#0c0806');lit(x,36,f-16,84,.62,'255,140,56');
  spr(x,'forge',10,f+1,46);r(20,0,26,f-46,'#17191d');r(21,0,24,f-46,'#33363c');r(21,0,3,f-46,'#50545b');r(17,f-49,32,4,'#17191d');r(18,f-48,30,2,'#50545b');
  /* the tool rail */
  const rx=w-66;r(rx,16,58,3,'#0c0806');r(rx,16,58,2,'#74502f');r(rx,16,58,1,'#a8784a');const tool=(X,H,fn)=>{r(X,19,1,2,'#8f98a4');fn(X,21,H)};
  tool(rx+6,16,(X,Y)=>{r(X-1,Y,1,16,'#8f98a4');r(X+1,Y,1,16,'#6a7380');r(X-3,Y+13,2,5,'#8f98a4');r(X+2,Y+13,2,5,'#6a7380')});tool(rx+18,16,(X,Y)=>{r(X,Y,2,13,'#8a6039');r(X-3,Y+11,8,5,'#0c0806');r(X-2,Y+12,6,3,'#8f98a4');r(X-2,Y+12,6,1,'#cfd6d2')});tool(rx+30,16,(X,Y)=>{r(X,Y,2,16,'#6a7380');r(X-1,Y+12,4,6,'#3d434b');r(X-1,Y+12,1,6,'#8f98a4')});tool(rx+42,16,(X,Y)=>{r(X-2,Y,6,14,'#7a5232');r(X-2,Y,1,14,'#a8784a');r(X-1,Y+4,4,1,'#54361f')});tool(rx+52,16,(X,Y)=>{r(X,Y,1,12,'#8f98a4');r(X-3,Y+11,7,2,'#8f98a4');r(X-3,Y+13,1,3,'#6a7380');r(X+3,Y+13,1,3,'#6a7380')});
  spr(x,'quench',w-40,f+2);spr(x,'rack2',0,0,1,1);
  /* the anvil, and the blade still white from the fire */
  const ax=86;lit(x,ax+12,f-30,46,.6,'255,170,80');spr(x,'anvil',ax-2,f+2);const by=f-30;r(ax-20,by,40,5,'#0c0806');r(ax-19,by+1,30,3,'#ff9a3c');r(ax-17,by+1,24,1,'#ffe6a6');r(ax-20,by+2,2,1,'#ffb45a');r(ax+9,by+1,4,3,'#c8662e');r(ax+12,by-3,3,11,'#0c0806');r(ax+13,by-2,1,9,'#c9a65c');r(ax+15,by+1,8,3,'#0c0806');r(ax+15,by+2,7,1,'#8a6039');r(ax+22,by,3,5,'#8f7445');
  for(let i=0;i<34;i++){const a=-Math.PI*(.08+n()*.84),d=6+n()*30,X=ax-2+Math.cos(a)*d*1.3,Y=by+Math.sin(a)*d;r(X|0,Y|0,n()<.25?2:1,1,n()<.4?'#ffe6a6':n()<.6?'#ffb04a':'#e0662a')}
  /* hammer resting on the block */
  r(ax+27,f-8,14,2,'#8a6039');r(ax+38,f-12,7,8,'#0c0806');r(ax+39,f-11,5,6,'#6a7380');r(ax+39,f-11,5,1,'#cfd6d2');
  r(0,f,w,h-f,'#2a2624');r(0,f,w,1,'#4a4340');for(let i=0;i<30;i++)r(n()*w|0,f+2+(n()*7|0),3,1,n()<.3?'#c8662e':'#191615');dim(x,w,h,.6)})},
 prem(w,h){return pxCanvas(w,h,(r,x)=>{const n=rn(8),f=h-10,c=w/2|0;r(0,0,w,h,'#1a1618');
  /* heavy hangings with gold hems, drawn back from the crest */
  for(let X=0;X<w;X++){const k=(X%12);r(X,0,1,f,k<2?'#2b0f12':k<5?'#5a1a1c':k<8?'#74211f':'#451416')}r(0,f-7,w,1,'#6b5632');r(0,f-5,w,2,'#c9a65c');r(0,f-5,w,1,'#f0d27c');for(let X=2;X<w;X+=5)r(X,f-3,2,2,'#b59658');
  for(let y=0;y<f;y++){const k=38+Math.round(Math.pow(y/f,2)*4);r(c-k,y,2*k,1,'#23262b')}for(let y=0;y<f;y+=12)for(let X=c-40;X<c+40;X+=16){r(X+(y/12%2)*8,y,1,12,'#191b1f')}for(const X of [c-43,c+37]){r(X-1,0,8,f,'#0c0806');r(X,0,6,f,'#8f7445');r(X,0,1,f,'#e6c986');r(X+5,0,1,f,'#5e4a2c');for(let y=8;y<f-6;y+=14)r(X+2,y,2,5,'#5e4a2c')}
  lit(x,c,h*.46,62,.5,'255,206,120');
  /* the crest: a hearth arch and its fire on charcoal, rimmed in gold, the crown above */
  const cy=26,S=[19,19,19,19,19,19,19,19,19,19,19,19,19,19,19,18,18,18,17,17,16,16,15,14,13,12,11,10,8,7,5,3,1];const sc=(d,col,o)=>S.forEach((k,i)=>{if(i<o||i>S.length-1-o)return;const q=k-d;if(q>0)r(c-q,cy+i,2*q,1,col)});sc(-1,'#0c0806',0);sc(0,'#e6c986',0);sc(2,'#8f7445',2);sc(3,'#1d2024',3);r(c,cy+3,1,28,'#2a2f36');for(let i=3;i<30;i++){const q=S[i]-3;if(q>0)r(c-q,cy+i,1,1,'#3d434b')}
  const arch=[[6,5],[8,4],[9,4],[10,4]];r(c-10,cy+9,3,14,'#b59658');r(c+7,cy+9,3,14,'#8f7445');r(c-9,cy+7,18,2,'#e6c986');r(c-7,cy+5,14,2,'#e6c986');r(c-10,cy+9,1,14,'#f0d27c');r(c-11,cy+22,22,2,'#b59658');
  [[1,3],[2,3],[3,3],[4,3],[4,2]].forEach(([k,H],i)=>r(c-k,cy+10+i*2,2*k,2,i<2?'#e0662a':'#f08a3a'));[[1],[2],[3]].forEach(([k],i)=>r(c-k+0,cy+14+i*2,2*k,2,'#ffd994'));r(c-1,cy+8,1,2,'#c8461e');
  /* crown */
  const ky=6;r(c-13,ky+1,26,18,'rgba(0,0,0,0)');const P=[-12,-6,0,6,12];r(c-14,ky+12,28,7,'#0c0806');r(c-13,ky+13,26,5,'#c89b3c');r(c-13,ky+13,26,1,'#f0d27c');r(c-13,ky+17,26,1,'#8a6320');P.forEach((p,i)=>{const H=i===2?12:i%2?8:10;for(let y=0;y<H;y++){const k=Math.max(1,Math.round(y/H*3.4));r(c+p-k-1,ky+13-H+y,2*k+2,1,'#0c0806');r(c+p-k,ky+13-H+y,2*k,1,p<0?'#e6b84e':'#c89b3c');r(c+p-k,ky+13-H+y,1,1,'#f7e29a')}r(c+p-2,ky+10-H,4,4,'#0c0806');r(c+p-1,ky+11-H,2,2,i===2?'#d9432e':'#f7e29a')});for(const p of [-9,-3,3,9])r(c+p-1,ky+14,2,2,p%2&&Math.abs(p)===3?'#7a2622':'#3f6a86');
  /* embroidered banners and candles */
  for(const X of [10,w-37]){spr(x,'sway',X,f+1,27,59);}for(const X of [c-38,c+20]){spr(x,'cstand',X,f+1,18,50);lit(x,X+9,f-42,22,.42)}
  r(0,f,w,h-f,'#3a1416');r(0,f,w,1,'#c9a65c');r(c-30,f,60,h-f,'#5a1a1c');r(c-30,f,1,h-f,'#c9a65c');r(c+29,f,1,h-f,'#c9a65c');dim(x,w,h,.58)})}};
