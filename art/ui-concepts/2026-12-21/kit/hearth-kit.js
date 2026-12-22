/* Hearth kit: the shared interface components of the approved Inventory benchmark (C · Refined 2, 2026-12-21).
   The drawing functions below are copied unchanged from inventory/approved-2026-12-21.html, so every window built with
   HK.window() is the same construction: nine-slice iron frame B4, title plate B4, rail controls, corner fire.
   Concept prototypes only. Nothing here is loaded by the game. */
let ROOT='../../../../', ART='../';
const S=2; // one art pixel = two screen pixels
const load=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(src);i.src=src});
function crop(img){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);
 const d=x.getImageData(0,0,c.width,c.height).data;let a=1e9,b=1e9,e=-1,g=-1;
 for(let y=0;y<c.height;y++)for(let X=0;X<c.width;X++)if(d[(y*c.width+X)*4+3]>16){a=Math.min(a,X);b=Math.min(b,y);e=Math.max(e,X);g=Math.max(g,y)}
 const o=document.createElement('canvas');o.width=e-a+1;o.height=g-b+1;o.getContext('2d').drawImage(c,a,b,o.width,o.height,0,0,o.width,o.height);return o}
function cornerSize(fr){const d=fr.getContext('2d').getImageData(0,0,fr.width,fr.height).data,w=fr.width;const warm=(x,y)=>{const i=(y*w+x)*4;return d[i+3]>16&&d[i]>100&&d[i]-d[i+2]>40};
 for(let y=0;y<8;y++){let x0=-1;for(let x=0;x<w/2;x++){if(warm(x,y)){x0=x;break}}if(x0<0)continue;let x=x0;while(x<w/2&&(warm(x,y)||warm(x+1,y)))x++;return Math.min(Math.floor(w/2)-6,x+1)}
 return Math.round(w*0.2)}
function nine(fr,FC){const N=document.createElement('canvas'),G=8;N.width=N.height=FC*2+G;const n=N.getContext('2d');const w=fr.width,h=fr.height,s=FC,m=Math.floor(w/2)-4,mh=Math.floor(h/2)-4;
 n.drawImage(fr,0,0,s,s,0,0,s,s);n.drawImage(fr,w-s,0,s,s,s+G,0,s,s);n.drawImage(fr,0,h-s,s,s,0,s+G,s,s);n.drawImage(fr,w-s,h-s,s,s,s+G,s+G,s,s);
 n.drawImage(fr,s+1,0,G,s,s,0,G,s);n.drawImage(fr,(fr._px||s+1),h-s,G,s,s,s+G,G,s);n.drawImage(fr,0,s+1,s,G,0,s,s,G);n.drawImage(fr,w-s,s+1,s,G,s+G,s,s,G);
 n.drawImage(fr,m,mh,G,G,s,s,G,G);return N.toDataURL()}
function cleanBottom(url,FC){return new Promise(res=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);const G=8,d=x.getImageData(FC,FC+G,G,FC);
  for(let y=0;y<FC;y++){const cnt={};let best=null,bn=0;for(let X=0;X<G;X++){const i=(y*G+X)*4,k=d.data[i]+','+d.data[i+1]+','+d.data[i+2]+','+d.data[i+3];cnt[k]=(cnt[k]||0)+1}
   for(const k in cnt){const [r,g,b]=k.split(',').map(Number);const warm=r>110&&r-b>45;const n=cnt[k]-(warm?100:0);if(best===null||n>bn){bn=n;best=k}}
   const p=best.split(',').map(Number);for(let X=0;X<G;X++){const i=(y*G+X)*4;d.data[i]=p[0];d.data[i+1]=p[1];d.data[i+2]=p[2];d.data[i+3]=p[3]}}
  x.putImageData(d,FC,FC+G);res(c.toDataURL())};im.src=url})}
function plainX(fr,FC){const d=fr.getContext('2d').getImageData(0,fr.height-FC,fr.width,FC).data,w=fr.width;const hot=x=>{let n=0;for(let y=0;y<FC;y++){const i=(y*w+x)*4;if(d[i+3]>16&&d[i]>150&&d[i]-d[i+2]>70)n++}return n};
 let best=FC+1,bs=1e9;for(let x=FC+1;x<w-FC-9;x++){let s=0;for(let k=0;k<8;k++)s+=hot(x+k);if(s<bs){bs=s;best=x}}return best}
const PX={ctl:{}};
function px(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');fn((X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)});return c.toDataURL()}
function sock(lipD,lipL,floor,glint){return px(22,22,r=>{r(0,0,22,22,'#050607');r(1,1,20,20,lipD);r(1,20,20,1,lipL);r(20,1,1,20,lipL);r(20,20,1,1,lipL);r(1,1,1,1,'#050607');
  r(2,2,18,18,'#030405');r(3,3,17,17,floor);r(3,3,17,1,'#07080a');r(3,3,1,17,'#07080a');if(glint)r(4,19,16,1,glint)})}
function plate(rim,top,body,hi,lo,extra){return px(12,12,r=>{r(0,0,12,12,'#050607');r(1,1,10,10,rim);r(1,1,10,1,top);r(2,2,8,8,body);r(2,2,8,1,hi);r(2,9,8,1,lo);if(extra)extra(r)})}
function buildPX(){
 PX.sock=sock('#16191d','#3a4048','#101317','#171b20');PX.sockEmpty=sock('#121417','#262a30','#0a0b0d',null);
 PX.sockEq=sock('#3a2f1f','#8f7445','#101317','#171b20');PX.sockEqEmpty=sock('#2a2318','#5e4a2c','#0a0b0d',null);
 PX.sockHover=sock('#6b5632','#d8b46c','#14181d','#1d2228');
 PX.btn=plate('#5e4a2c','#8f7445','#1d2126','#2b3037','#14171b');
 PX.btnHover=plate('#b59658','#e0c078','#232830','#343a43','#181b20');
 PX.btnDown=plate('#8f7445','#5e4a2c','#131518','#0a0b0d','#1d2126',r=>r(2,3,8,1,'#0e1012'));
 PX.btnSel=plate('#8f7445','#b59658','#20242a','#2e333b','#8a3a1a',r=>r(2,8,8,1,'#e08a3e'));
 PX.btnOff=plate('#2c2f35','#33373d','#16181b','#1a1c20','#131517');
 PX.well=px(12,12,r=>{r(0,0,12,12,'#050607');r(1,1,10,10,'#16191d');r(1,10,10,1,'#3a4048');r(10,1,1,10,'#3a4048');r(2,2,8,8,'#030405');r(3,3,7,7,'#0b0c0e')});
 PX.wellFocus=px(12,12,r=>{r(0,0,12,12,'#050607');r(1,1,10,10,'#3a2f1f');r(1,10,10,1,'#b59658');r(10,1,1,10,'#b59658');r(2,2,8,8,'#030405');r(3,3,7,7,'#0b0c0e')});
 PX.lens=px(8,8,r=>{const c='#948d80';r(1,0,3,1,c);r(0,1,1,3,c);r(4,1,1,3,c);r(1,4,3,1,c);r(5,5,1,1,c);r(6,6,1,1,c);r(7,7,1,1,c)});
 PX.tip=px(12,12,r=>{r(0,0,12,12,'#050607');r(1,1,10,10,'#2c3037');r(1,1,10,1,'#4a505a');r(2,2,8,8,'#050607');r(3,3,6,6,'#111316');r(1,1,1,1,'#8f7445');r(10,1,1,1,'#8f7445');r(1,10,1,1,'#5e4a2c');r(10,10,1,1,'#5e4a2c')});
 const cell=g=>px(11,11,r=>{r(0,0,11,11,'#050607');r(1,1,9,9,'#5e4a2c');r(1,1,9,1,'#8f7445');r(2,2,7,7,'#15181c');r(2,2,7,1,'#0b0c0e');g(r,'#d8b46c')});
 PX.ctl.close=cell((r,c)=>{for(let i=0;i<5;i++){r(3+i,3+i,1,1,c);r(7-i,3+i,1,1,c)}});
 PX.ctl.minimize=cell((r,c)=>r(3,7,5,1,c));
 PX.ctl.pin=cell((r,c)=>{r(4,3,3,2,c);r(3,5,5,1,c);r(5,6,1,2,c)});
 // hearthstone pedestal with a grounded shadow, drawn at the hero's pixel size
 PX.ped=px(44,15,r=>{const el=(cy,rx,ry,col)=>{for(let y=-ry;y<=ry;y++){const w=Math.round(rx*Math.sqrt(1-(y*y)/((ry+.5)*(ry+.5))));r(22-w,cy+y,w*2,1,col)}};
  el(10,17,4,'#050607');el(9,16,4,'#1c1f23');el(8,16,4,'#262a30');el(6,17,5,'#050607');el(6,16,4,'#41464e');el(5,15,3,'#4c525b');el(6,15,3,'#454a52');el(6,9,2,'#262a2f');el(6,6,1,'#181b1e')});
}
const SILSRC={helmet:'hearthfire/armour/steel_helm',cape:'hearthfire/items/houndskin_cloak',body:'hearthfire/armour/steel_platebody',belt:'hearthfire/armour/steel_belt',pants:'hearthfire/armour/steel_platelegs',boots:'hearthfire/armour/steel_boots',necklace:'hearthfire/items/spidersilk_choker',earrings:'hearthfire/items/spidereye_studs',gloves:'hearthfire/armour/steel_gauntlets',ring1:'hearthfire/items/banded_signet',ring2:'hearthfire/items/banded_signet',ammo:'hearthfire/weapons/bronze_arrows',weapon:'hearthfire/weapons/steel_sword',shield:'pixel/items/dawn_shield'};
function rng(seed){let r=seed;return()=>{r=(r*16807)%2147483647;return r/2147483647}}
function sock2(lipL,lipD,wall,floor,vi,glow,tex){const rnd=rng(31+vi*97);return px(22,22,r=>{r(0,0,22,22,'#050607');
  r(1,1,20,20,lipD);r(1,1,20,1,lipL);r(1,1,1,20,lipL);r(20,1,1,1,lipD);r(1,20,1,1,lipD);           // raised lip: lit top and left
  r(2,2,18,18,'#020303');r(3,19,17,1,wall);r(19,3,1,17,wall);                                         // inner wall: dark top and left, lit bottom and right
  r(3,3,16,16,floor[1]);r(3,3,16,2,floor[0]);r(3,3,2,16,floor[0]);r(4,18,15,1,floor[2]);              // floor in shadow under the top-left wall
  for(let i=0;i<2+vi;i++){const t=1+Math.floor(rnd()*18);if(rnd()<.5)r(t,1,1,1,lipD);else r(1,t,1,1,lipD)}  // wear on the lit edge
  const c=4+Math.floor(rnd()*13);r(c,5+Math.floor(rnd()*11),1,1,floor[0]);if(glow)r(3,19,17,1,glow);
  if(tex){for(let i=0;i<5+vi;i++){const x=4+Math.floor(rnd()*14),y=5+Math.floor(rnd()*13);r(x,y,1,1,tex[i%2])}r(4,18,15,1,tex[2]);r(18,4,1,15,tex[2])}})}  // tex: a faint grain on the floor and a lighter inner edge at the bottom and right, so an empty socket reads as pressed metal, not a hole
function plate2(fr,frT,frB,body,hi,lo,thick,extra){const c=document.createElement('canvas');c.width=c.height=12;const x=c.getContext('2d');const r=(X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)};
  r(1,0,10,12,'#050607');r(0,1,12,10,'#050607');r(1,1,10,10,fr);r(2,1,8,1,frT);r(2,10,8,1,thick||frB);r(2,9,8,1,frB);r(2,2,8,7,body);r(2,2,8,1,hi);r(3,2,2,1,body);r(2,8,8,1,lo);r(7,3,2,1,hi);if(extra)extra(r);return c.toDataURL()}
/* Drawn coal bed (PixelLab, gen-hud/picks): left heap, right heap, a sparse middle that tiles. HK.coals={l,m,r} images, 24 art px tall */
function coalStrip(FC,lenPx){const C=HK.coals,c=document.createElement('canvas');c.width=lenPx;c.height=FC+12;const x=c.getContext('2d');x.imageSmoothingEnabled=false;const y=FC+12-24;
 for(let X=C.l.width;X<lenPx-C.r.width;X+=C.m.width)x.drawImage(C.m,X,y);x.drawImage(C.l,0,y);x.drawImage(C.r,lenPx-C.r.width,y);return c.toDataURL()}
function settle(fr,FC,lenPx,heat,wave,clear){ // clear: [[a,b]...] strip px ranges under the health and mana numbers, where coals stay low and nothing rises // coals banked into the two lower corners: a low heap of charred lumps with lit tops that thins out toward the middle.
 // heat (0..1, optional): a trail of coals runs the whole middle, lit from the centre outward as far as heat reaches (the hearth's heat spreading along the bar).
 // wave (0..1.1, optional): a band of golden fire at that distance from the centre (0) toward the frame corners (1), travelling outward (the level-up).
 const UP=12,c=document.createElement('canvas');c.width=lenPx;c.height=FC+UP;const x=c.getContext('2d');const rnd=rng(90211);const band=Math.max(3,Math.floor(FC*0.45)),base=UP+FC-band-Math.floor(FC*0.2)+5;
 const P=(col,X,Y,W,H)=>{x.fillStyle=col;x.fillRect(X,Y,W||1,H||1)};
 const lump=(X,w,h,lit)=>{ // one coal: charred foot, red body, lit crown, hot core on the brightest; rounded by trimming the top corners
   const top=base-h+1,body=lit?['#e08a3e','#b24e1e','#7c2c14','#55200f','#3a160c']:['#4d3a33','#33231f','#261816','#1f1312','#1f1312'];
   for(let r=0;r<h;r++){const trim=(r===0&&w>2&&h>1)?1:0;P(body[Math.min(r,4)],X+trim,top+r,w-2*trim,1)}
   if(lit>1){const cx=X+1+Math.floor(rnd()*Math.max(1,w-2));P('#ffd994',cx,top,1,1);if(h>1)P('#f6b45a',cx,top+1,1,1);if(w>3&&h>2)P('#f6b45a',cx+(cx>X+1?-1:1),top+1,1,1)}
   if(lit&&h>2&&rnd()<.5)P('#2a120c',X+Math.floor(rnd()*w),top+2,1,1);
   if(lit>0){x.globalAlpha=lit>1?.2:.1;P('#ff9a3c',X,top-1,w,1);x.globalAlpha=1}};
 const L=Math.min(120,Math.floor(lenPx*0.27));
 const flame=(X,y0,h)=>{ // a small tongue of fire rising off a hot coal
   for(let r=0;r<h;r++){const y=y0-r,wv=r<h*0.45?2:1,off=(r%3===2?1:0);P(r<h*0.3?'#ffd994':r<h*0.65?'#f6a244':'#d2601f',X+off,y,wv,1)}};
 for(const side of [0,1]){let d=0;
   while(d<L){const t=1-d/L,w=2+Math.floor(rnd()*3)+(t>.6?1:0),h=Math.max(1,Math.round(t*t*6.5+rnd()*1.8)),r=rnd(),lit=r<.14?0:r<.55?1:2;const X=side?lenPx-d-w:d,uw=(lenPx/2-d-w/2)/(lenPx/2),inW=wave!=null&&Math.abs(uw-wave)<.09;lump(X,w,h,inW?2:lit);if(inW){P('#ffd994',X,base-h+1,w,1);P('#ffe9b8',X+Math.floor(w/2),base-h+1,1,1);flame(X+Math.floor(w/2)-1,base-h,5+Math.floor(rnd()*4))}else if(lit>1&&t>.55&&rnd()<.7)flame(X+Math.floor(w/2)-1,base-h,3+Math.floor(rnd()*4));d+=w+(t>.45?(rnd()<.25?1:0):Math.floor(rnd()*3))}
   if(heat==null){let gap=5,n=0;while(d<lenPx*0.46&&n<8){d+=Math.floor(gap);const w=2+(rnd()<.4?1:0),X=side?lenPx-d-w:d;lump(X,w,1,rnd()<.6?1:2);d+=w;gap=gap*(1.6+rnd()*0.5)+3;n++}}
   else{ // the trail: small coals every few px from the heap to the centre. u is 0 at the centre and 1 at the heaps
    const mid=lenPx/2,gold=(X,w,h)=>{P('#ffd994',X,base-h+1,w,1);if(h>1)P('#f6b45a',X,base-h+2,w,1);P('#ffe9b8',X+Math.floor(w/2),base-h+1,1,1)};
    let gap=3,n=0;while(d<mid-2){d+=Math.floor(gap);const w=3+(rnd()<.5?1:0),X=side?lenPx-d-w:d,u=Math.max(0,(mid-d-w/2)/mid),reach=heat*(mid-L)/mid,tall=rnd()<.4;
     const inWave=wave!=null&&Math.abs(u-wave)<.09,hot=u<=reach,front=hot&&u>reach-.04,quiet=clear&&clear.some(([a,b])=>X+w>a&&X<b),h=quiet?1:hot||inWave?(tall?3:2):(tall?2:1); // lit coals sit taller than cold ones
     if(quiet)lump(X,w,1,inWave?2:hot?1:0);
     else if(inWave){lump(X,w,h+1,2);gold(X,w,h+1);flame(X+Math.floor(w/2)-1,base-h-1,6+Math.floor(rnd()*4))}
     else if(hot){lump(X,w,h,front?1:2);if(!front&&heat>.45&&rnd()<(heat-.4)*1.3)flame(X+Math.floor(w/2)-1,base-h,3+Math.floor(rnd()*(heat>.85?4:2)))}
     else lump(X,w,h,0);
     d+=w;gap=2+rnd()*3;n++}}
   for(let i=0;i<6;i++){const dx=3+Math.floor(rnd()*L*0.7),X=side?lenPx-dx:dx;x.globalAlpha=.55+rnd()*.4;P(i%2?'#e08a3e':'#ffd994',X,base-7-Math.floor(rnd()*7));x.globalAlpha=1}}
 return c.toDataURL()}
async function buildPX2(){
 PX.s2=[0,1,2].map(i=>sock2('#3d434b','#171a1e','#2a2f36',['#0b0d10','#11141a','#171b21'],i));
 PX.s2Empty=[0,1,2].map(i=>sock2('#343a42','#141619','#272c33',['#0a0c0f','#10131a','#161a20'],i,null,['#191e25','#13171d','#1e242c']));
 PX.s2EmptyHover=sock2('#8f7445','#3a3326','#3a4048',['#10131a','#181d24','#1f252d'],0,'#6b5632',['#242a32','#1c2128','#2a313a']);
 PX.s2Eq=[0,1,2].map(i=>sock2('#a88a52','#4a3b24','#3a3326',['#0b0d10','#11141a','#171b21'],i));
 PX.s2EqEmpty=[0,1,2].map(i=>sock2('#6b5632','#2f271a','#2a2520',['#0a0c0f','#10131a','#161a20'],i,null,['#191e25','#13171d','#221f1a']));
 PX.s2Hover=sock2('#e0c078','#6b5632','#4a3d28',['#0e1114','#161a20','#1d2229'],0,'#8f7445');
 PX.b2=plate2('#6b5632','#b59658','#4a3b24','#1f2329','#2f353d','#171a1e','#2f271a');
 PX.b2Hover=plate2('#8f7445','#e6c986','#5e4a2c','#252a31','#3a414b','#1b1f24','#3a2f1f');
 PX.b2Down=plate2('#5e4a2c','#3a2f1f','#5e4a2c','#121417','#090a0c','#1a1d21','#5e4a2c',r=>{r(2,3,8,1,'#0d0f11')});
 PX.b2Sel=plate2('#8f7445','#d8b46c','#4a3b24','#22262c','#333941','#8a3a1a','#2f271a',r=>{r(2,7,8,1,'#f0a04a');r(3,7,1,1,'#c8662e');r(8,7,1,1,'#c8662e')});
 PX.b2Off=plate2('#2a2d32','#33373d','#24272b','#15171a','#191b1f','#131517','#24272b');
 PX.tip2=px(14,14,r=>{r(0,0,14,14,'#050607');r(1,1,12,12,'#3a3226');r(1,1,12,1,'#8f7445');r(1,1,1,12,'#6b5632');r(2,2,10,10,'#050607');r(3,3,8,8,'#0f1114');r(1,1,2,2,'#b59658');r(11,1,2,2,'#8f7445');r(1,11,2,2,'#6b5632');r(11,11,2,2,'#4a3b24');r(0,0,1,1,'rgba(0,0,0,0)')});
 // weathered hearthstone: uneven rim, a crack, chips and worn patches
 PX.ped2=px(44,15,r=>{const rnd=rng(907);const row=(cy,rx,ry,fn)=>{for(let y=-ry;y<=ry;y++){const w=Math.round(rx*Math.sqrt(1-(y*y)/((ry+.5)*(ry+.5))));fn(22-w,cy+y,w*2,y)}};
  row(10,17,4,(X,Y,W)=>r(X,Y,W,1,'#050607'));row(9,16,4,(X,Y,W)=>r(X,Y,W,1,'#1a1c1f'));row(8,16,4,(X,Y,W)=>{r(X,Y,W,1,'#25282c');for(let i=X;i<X+W;i++)if(rnd()<.16)r(i,Y,1,1,'#1d2023')});
  row(6,17,5,(X,Y,W)=>r(X,Y,W,1,'#050607'));
  row(6,16,4,(X,Y,W,y)=>{const j=y<0?Math.floor(rnd()*2):0;r(X+j,Y,W-j-Math.floor(rnd()*2),1,'#44474a');for(let i=X+1;i<X+W-1;i++){const t=rnd();if(t<.13)r(i,Y,1,1,'#383b3e');else if(t<.2)r(i,Y,1,1,'#52564f')}});
  row(5,15,3,(X,Y,W,y)=>{if(y===-3)r(X+2,Y,W-5,1,'#5a5e5a')});
  [[9,5],[10,6],[11,6],[12,7],[13,7],[13,8],[31,4],[32,5],[33,5]].forEach(([X,Y])=>r(X,Y,1,1,'#1e2022'));  // crack and a second hairline
  r(6,8,2,1,'#050607');r(36,9,1,1,'#050607');r(27,10,2,1,'#1a1c1f');                                         // chips in the rim
  row(6,9,2,(X,Y,W)=>r(X,Y,W,1,'#2a2d30'));row(6,6,1,(X,Y,W)=>r(X,Y,W,1,'#191b1e'))});                      // contact shadow
 PX.sil={};for(const k in SILSRC){try{const im=await load(ROOT+'assets/icons-bundle/'+SILSRC[k]+'.png');const a=document.createElement('canvas');a.width=a.height=16;const ax=a.getContext('2d');ax.drawImage(im,0,0,16,16);const d=ax.getImageData(0,0,16,16).data;const on=(X,Y)=>X>=0&&Y>=0&&X<16&&Y<16&&d[(Y*16+X)*4+3]>110;
   PX.sil[k]=px(16,16,r=>{for(let Y=0;Y<16;Y++)for(let X=0;X<16;X++)if(on(X,Y))r(X,Y,1,1,(!on(X,Y-1)||!on(X-1,Y))?'#050607':(!on(X,Y+1)||!on(X+1,Y))?'#3d4651':'#272c33')})}catch(e){}}
}
async function sheet(path){const [img,meta]=await Promise.all([load(ROOT+path+'.png'),(window.HK_META&&HK_META[path])?Promise.resolve(HK_META[path]):fetch(ROOT+path+'.json').then(r=>r.json())]);
 const fw=meta.anchor_px[0]*2;const DIRS=['s','e','n','w','se','sw','ne','nw'];const rows={};let r=0;
 for(const a of meta.anims){for(const d of DIRS){if(a.dirs[d]!=null){rows[a.name+':'+d]={row:r,n:a.dirs[d],fps:a.fps};r++}}}
 return {img,fw,fh:fw,rows}}
const fmt=n=>n.toLocaleString('en-US');
function el(t,c,h){const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
/* ── the kit ── */
const HK={S,PX,A:null,n:0};
HK.boot=async function(o){o=o||{};if(o.root!=null)ROOT=o.root;if(o.art!=null)ART=o.art;
 const fr=crop(await load(ART+'window-frame/B4-01.png')),pl=crop(await load(ART+'title-plate/B4-01.png'));
 const FC=cornerSize(fr);fr._px=plainX(fr,FC);const TC=Math.max(6,Math.round(pl.width*0.09));
 const A=HK.A={fr,FC,url:nine(fr,FC),plate:pl.toDataURL(),TC,ph:pl.height};
 buildPX();await buildPX2();A.clean=await cleanBottom(A.url,FC);
 HK.PX.bar=px(12,12,r=>{r(0,0,12,12,'#050607');r(1,1,10,10,'#171a1e');r(1,10,10,1,'#3d434b');r(10,1,1,10,'#3d434b');r(2,2,8,8,'#020303');r(3,3,7,7,'#0b0d10')});
 HK.PX.panel=px(14,14,r=>{r(0,0,14,14,'#050607');r(1,1,12,12,'#2a2e34');r(1,1,12,1,'#4a505a');r(1,1,1,12,'#3d434b');r(2,2,10,10,'#050607');r(3,3,8,8,'#16181a');r(1,1,2,2,'#8f7445');r(11,1,2,2,'#6b5632');r(1,11,2,2,'#5e4a2c');r(11,11,2,2,'#4a3b24')});
 HK.PX.panelSel=px(14,14,r=>{r(0,0,14,14,'#050607');r(1,1,12,12,'#6b5632');r(1,1,12,1,'#d8b46c');r(1,1,1,12,'#a88a52');r(2,2,10,10,'#050607');r(3,3,8,8,'#1a1c1f');r(1,1,2,2,'#e6c986');r(11,1,2,2,'#b59658');r(1,11,2,2,'#8f7445');r(11,11,2,2,'#6b5632')});
 HK.PX.chk=px(9,9,r=>{r(0,0,9,9,'#050607');r(1,1,7,7,'#171a1e');r(1,7,7,1,'#3d434b');r(7,1,1,7,'#3d434b');r(2,2,5,5,'#0b0d10')});
 HK.PX.chkOn=px(9,9,r=>{r(0,0,9,9,'#050607');r(1,1,7,7,'#4a3b24');r(1,7,7,1,'#b59658');r(7,1,1,7,'#b59658');r(2,2,5,5,'#0b0d10');r(3,3,3,3,'#e08a3e');r(4,3,1,1,'#ffd994');r(3,5,3,1,'#8a3a1a')});
 HK.PX.hook=px(5,7,r=>{r(1,0,3,1,'#050607');r(2,0,1,5,'#8f7445');r(1,4,1,2,'#6b5632');r(1,6,3,1,'#5e4a2c');r(3,5,1,1,'#5e4a2c')});
 const rs=document.documentElement.style,u=x=>`url(${x})`;
 for(const [k,v] of [['--b-rest',PX.b2],['--b-hover',PX.b2Hover],['--b-down',PX.b2Down],['--b-sel',PX.b2Sel],['--b-off',PX.b2Off],['--w-rest',PX.well],['--w-focus',PX.wellFocus],['--lens',PX.lens],['--tip',PX.tip2],['--sock',PX.s2[0]],['--bar',PX.bar],['--panel',PX.panel],['--panel-sel',PX.panelSel],['--chk',PX.chk],['--chk-on',PX.chkOn],['--hook',PX.hook]])rs.setProperty(k,u(v));
 document.body.classList.add('p2');
 if(!document.getElementById('tip')){const t=el('div');t.id='tip';document.body.appendChild(t)}
 return HK};
/* A window. o: title, w, h (outer px), controls (default pin, minimize, close; [] for none), fire (default true), plate (false for none).
   padX, padY: absolute insets for low strips, where the body may run between the corner brackets. Returns {win, body, ctl}. */
HK.window=function(o){const A=HK.A,W=o.w,H=o.h;const win=el('div','win vC vR vP'+(o.cls?' '+o.cls:''));win.style.width=W+'px';win.style.height=H+'px';
 const fr=el('div','frame');fr.style.borderWidth=A.FC*S+'px';fr.style.borderImage=`url(${A.clean}) ${A.FC} fill / ${A.FC*S}px round`;fr.style.filter='none';win.appendChild(fr);
 if(o.fire!==false){const len=Math.ceil((W-2*A.FC*S)/S);const em=el('div','ember flick steady hot');em.style.left=em.style.right=A.FC*S+'px';em.style.bottom='0';em.style.height=(A.FC+12)*S+'px';
  em.style.backgroundImage=`url(${HK.coals?coalStrip(A.FC,len):settle(A.fr,A.FC,len)})`;em.style.backgroundSize=`${len*S}px ${(A.FC+12)*S}px`;em.style.backgroundRepeat='no-repeat';em.style.zIndex=3;
  const gl=el('div','emglow');gl.style.left=gl.style.right=Math.round(A.FC*S*0.4)+'px';gl.style.bottom=Math.round(A.FC*S*0.35)+'px';if(H<200)gl.style.height=Math.round(H*0.55)+'px';win.append(gl,em)}
 if(o.title&&o.plate!==false){const pl=el('div','plate');pl.textContent=o.title;pl.style.height=A.ph*S+'px';pl.style.top=-Math.round(A.ph*S*0.35)+'px';pl.style.borderWidth=`0 ${A.TC*S}px`;pl.style.borderImage=`url(${A.plate}) 0 ${A.TC} fill / 0 ${A.TC*S}px stretch`;pl.style.padding='0 10px';win.appendChild(pl)}
 const cs=el('div','ctrls rail');cs.style.top='2px';cs.style.right=(A.FC*S-2)+'px';const ctl={};
 for(const k of (o.controls||['pin','minimize','close'])){const s=el('span');s.title={pin:'Pin',minimize:'Minimize',close:'Close'}[k];s.style.backgroundImage=`url(${PX.ctl[k]})`;s.style.width=s.style.height='22px';cs.appendChild(s);ctl[k]=s}
 win.appendChild(cs);const pad=A.FC*S+(o.pad==null?6:o.pad);
 const body=el('div','body');const pX=o.padX!=null?o.padX:pad,pY=o.padY!=null?o.padY:pad;body.style.cssText=`position:absolute;z-index:2;left:${pX}px;right:${pX}px;top:${pY}px;bottom:${pY}px`;win.appendChild(body);
 return {win,body,ctl,pad}};
/* A recessed socket. o: icon (url), q, rarity, eq (bronze rim), empty, sil (url), size, tip (fn returning html), px (true keeps pixel icons crisp) */
HK.slot=function(o){o=o||{};const size=o.size||44;const s=el('div','slot sock'+(o.rarity?' r-'+o.rarity:'')+(o.eq?' eq':'')+(o.icon?'':' empty'));s.style.width=s.style.height=size+'px';
 const vi=(HK.n++)%3,base=o.eq?(o.icon?PX.s2Eq[vi]:PX.s2EqEmpty[vi]):(o.icon?PX.s2[vi]:PX.s2Empty[vi]);s.style.backgroundImage=`url(${base})`;
 if(o.icon){const im=el('img','icon');im.src=o.icon;if(o.px)im.style.imageRendering='pixelated';s.appendChild(im);if(o.q!=null&&o.q!=='')s.appendChild(el('span','q',typeof o.q==='number'?fmt(o.q):o.q));
  s.addEventListener('mouseenter',()=>s.style.backgroundImage=`url(${PX.s2Hover})`);s.addEventListener('mouseleave',()=>s.style.backgroundImage=`url(${base})`)}
 else{if(o.sil){const im=el('img','sil');im.src=o.sil;im.alt='';s.appendChild(im)}s.addEventListener('mouseenter',()=>s.style.backgroundImage=`url(${PX.s2EmptyHover})`);s.addEventListener('mouseleave',()=>s.style.backgroundImage=`url(${base})`)}
 if(o.tip)HK.hover(s,o.tip);return s};
HK.btn=function(label,o){o=o||{};const b=el('span','pbtn'+(o.sel?' sel':'')+(o.off?' off':''),label);if(o.on)b.onclick=o.on;return b};
HK.settle=settle;
HK.sec=function(t){return el('div','sec',t)};
HK.row=function(label,value,cls){return el('div','stat'+(cls?' '+cls:''),`<span>${label}</span><b>${value}</b>`)};
/* A recessed bar. kind: hp, mp, xp, job. text optional. */
HK.bar=function(kind,frac,text){const b=el('div','hk-bar '+kind);const f=el('i');f.style.width=Math.max(0,Math.min(100,frac*100))+'%';b.appendChild(f);if(text)b.appendChild(el('span',null,text));b.set=(fr,t)=>{f.style.width=Math.max(0,Math.min(100,fr*100))+'%';if(t!=null&&b.lastChild!==f)b.lastChild.textContent=t};return b};
/* Tooltip. head: {icon, name, color, sub, gem}; rows: html */
HK.trait=function(name,effect,rarity){return `<div class="tt-trait${rarity==='epic'?' epic':''}">${name?`<span class="tn">${name}</span>`:''}<span class="te">${effect}</span></div>`};
HK.tipHtml=function(h,rows){const col=h.color||'var(--ink)';return `<div class="tt-head">${h.icon?`<span class="tt-ico"><img src="${h.icon}"${h.px?' style="image-rendering:pixelated"':''}></span>`:''}<div><div class="t-name" style="color:${col}">${h.name}</div><div class="tt-type">${h.gem?`<i class="gem" style="background:${h.gem}"></i>`:''}${h.sub||''}</div></div></div><div class="tt-rar" style="background:${h.gem||'#5e4a2c'}"></div><div class="tt-body">${rows}</div>`};
HK.hover=function(node,fn){const t=document.getElementById('tip');const place=e=>{const r=t.getBoundingClientRect();let x=e.clientX+18,y=e.clientY+14;if(x+r.width>innerWidth-8)x=e.clientX-r.width-14;if(y+r.height>innerHeight-8)y=innerHeight-r.height-8;if(y<8)y=8;t.style.left=x+'px';t.style.top=y+'px'};
 node.addEventListener('mouseenter',e=>{t.className='tC tR tP';t.innerHTML=fn();t.style.display='block';place(e)});node.addEventListener('mousemove',place);node.addEventListener('mouseleave',()=>t.style.display='none')};
HK.tr=(l,v,c)=>`<div class="row${c==='sub'?' sub':''}"><span>${l}</span><span${c&&c!=='sub'?` class="${c}"`:''}>${v}</span></div>`;
HK.rule='<div class="rule"></div>';
/* A hero's face cut from the world sprite sheet, for portrait sockets */
HK.face=function(sh,size){const c=el('canvas','face');c.width=c.height=16;const x=c.getContext('2d');x.imageSmoothingEnabled=false;const R=sh.rows['idle:s'];x.drawImage(sh.img,24,R.row*sh.fh+20,16,16,0,0,16,16);c.style.width=c.style.height=(size||32)+'px';return c};
