/* THE BOSS'S OWN ROOM: the picture over Call Out and Boss Hall. A cutaway in the style of the approved Hunting Depth pictures (../../2026-12-21/hunts-refined/scenes.js,
   whose helpers P, bricks, column, post, beam, chain, skull, bones, banner, flame, water, lump are used here again), with the party on the left, the boss on the right and
   his adds in the dark behind him. One art pixel = two screen pixels. The rooms are drawn by script; every figure is the game's own sprite. No generated art.
   bossRoom(w, h, { ground, boss, heroes, adds }) -> canvas, w and h in art pixels; it moves while it stands in the page (the figures breathe, the fires burn). */
const bossRoom=(()=>{
 let x,rnd;const P=(c,X,Y,W,H)=>{x.fillStyle=c;x.fillRect(Math.round(X),Math.round(Y),Math.round(W||1),Math.round(H||1))},ri=n=>Math.floor(rnd()*n),any=a=>a[ri(a.length)],each=(n,f)=>{for(let k=0;k<n;k++)f(k)};
 const A=(a,f)=>{const o=x.globalAlpha;x.globalAlpha=a;f();x.globalAlpha=o};
 const line=(c,a,b,d,e,w)=>{const n=Math.max(Math.abs(d-a),Math.abs(e-b),1);for(let k=0;k<=n;k++)P(c,a+(d-a)*k/n,b+(e-b)*k/n,w||1,1)};
 const seeded=s=>()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return((s^s>>>14)>>>0)/4294967296};
 const lump=(X,Y,rx,ry,[d,m,l])=>{for(let y=-ry;y<=ry;y++){const w=Math.round(rx*Math.sqrt(Math.max(0,1-y*y/(ry*ry+.5)))+rnd()*1.6);P(m,X-w,Y+y,w*2,1);P(d,X+w*.35,Y+y,w*.65,1);if(y<ry*.3&&w>2)P(l,X-w+1+ri(2),Y+y,1+ri(Math.max(1,w*.7)),1)}};
 const post=(X,t,b,w=4)=>{P('#5a3d22',X,t,w,b-t);P('#8a6236',X,t,1,b-t);P('#2c1c0e',X+w-1,t,1,b-t);each(3,()=>P('#46301a',X+1,t+4+rnd()*(b-t-8),1,3))},beam=(X,Y,w)=>{P('#6b4a28',X,Y,w,4);P('#96703e',X,Y,w,1);P('#2c1c0e',X,Y+4,w,1);each(w/14,k=>P('#4a3019',X+4+k*14+ri(5),Y+2,4,1))};
 const column=(X,t,b,[d,m,l],w=9)=>{P(m,X,t,w,b-t);P(l,X,t,2,b-t);P(d,X+w-2,t,2,b-t);each(Math.floor((b-t)/11),k=>P(d,X,t+8+k*11,w,1));P(l,X-2,t,w+4,3);P(d,X-2,t+3,w+4,1);P(l,X-2,b-5,w+4,1);P(m,X-2,b-4,w+4,4);P(d,X+w,b-4,2,4)};
 const barrel=(X,b)=>{P('#6b4a28',X,b-12,10,12);P('#96703e',X+1,b-12,3,12);P('#9a937f',X,b-10,10,1);P('#9a937f',X,b-4,10,1);P('#2c1c0e',X+9,b-12,1,12)},crate=(X,b,s=10)=>{P('#6b4a28',X,b-s,s,s);P('#96703e',X,b-s,s,1);P('#96703e',X,b-s,1,s);line('#3a2614',X+1,b-2,X+s-2,b-s+1);P('#2c1c0e',X+s-1,b-s,1,s)};
 const chain=(X,t,n,c='#7a8088')=>each(n,k=>P(k%3===2?'#2a2e34':c,X+(k%2),t+k));
 const bricks=(X,Y,w,h,[d,m,l],s=5)=>{P(m,X,Y,w,h);for(let y=0,i=0;y<h;y+=s,i++){P(d,X,Y+Math.min(y+s-1,h-1),w,1);for(let q=(i%2)*5-5;q<w;q+=10){if(q>=0)P(d,X+q,Y+y,1,Math.min(s,h-y));if(q>=0&&rnd()<.34)P(l,X+q+2,Y+y,Math.min(5,Math.max(1,w-q-3)),1);if(q>=0&&rnd()<.1)P(d,X+q+1,Y+y+1,Math.min(8,w-q-1),s-2)}}};
 const skull=(X,b)=>{P('#d8cfb6',X,b-4,5,3);P('#a49b84',X+1,b-1,3,1);P('#17191c',X+1,b-3);P('#17191c',X+3,b-3)},bones=(X,b)=>{P('#b9b09a',X,b-1,7,1);P('#d8cfb6',X-1,b-2,2,1);P('#d8cfb6',X+6,b-2,2,1);skull(X+10,b)};
 const banner=(X,t,h,w=12)=>{P('#8a6236',X-2,t,w+4,2);P('#8a2a22',X,t+2,w,h);P('#a83a2c',X,t+2,2,h);P('#5e1a16',X+w-3,t+2,3,h);P('#e0b866',X+w/2-2,t+8,4,1);P('#e0b866',X+w/2-3,t+9,1,4);P('#e0b866',X+w/2+2,t+9,1,4);P('#e0b866',X+w/2-2,t+13,4,1);P('#e0b866',X+w/2-1,t+10,2,2);each(w/3,k=>P(k%2?'#8a2a22':'#5e1a16',X+k*3,t+2+h,3,3-k%2*2))};
 const web=(X,t,d)=>{each(12,k=>{P('#8a8880',X+d*k,t+Math.round((12-k)*.9));if(k%3===0)each(12-k,q=>P('#5a5852',X+d*k,t+q))})};
 const flame=(X,b,h,t=0,c=['#9a2e14','#e0622a','#ffc45a','#fff0c4'])=>{const tongue=(cx,H,W,ph)=>{const lay=(k,q,s)=>{const n=Math.round(H*s);for(let y=0;y<n;y++){const u=y/n,w=W*q*(u<.22?.72+u*1.27:Math.pow(1-(u-.22)/.78,.85)),X0=cx+Math.sin(y/3.6+ph+t*1.7)*(.4+u*2.2)*Math.min(1,H/18);P(c[k],Math.round(X0-w),b-1-y,Math.max(1,Math.round(w*2)),1)}};lay(0,1,1);lay(1,.78,.86);lay(2,.5,.58);lay(3,.24,.3)};const H=h*(1+.12*Math.sin(t*2.3+X)),W=Math.max(1.4,h*.2);if(h>11){tongue(X-W*1.05,H*.6,W*.8,X);tongue(X+W*1.1,H*.7,W*.8,X+2)}tongue(X,H,W,X+4)};
 const torchAt=(X,Y)=>{P('#6b4a28',X-1,Y,3,9);P('#96703e',X-1,Y,1,9);P('#8f7445',X-2,Y-1,5,2);P('#d8b46c',X-2,Y-1,5,1)};
 const floor=(W,F,h,[d,m,l,e],stone)=>{P(m,0,F,W,h-F);P(e,0,F,W,1);if(stone){for(let y=F+4,i=0;y<h;y+=5+i,i++){P(d,0,y,W,1);for(let q=(i*9)%22;q<W;q+=22+i*3)P(d,q,y-4,1,4);each(W/16,()=>P(l,rnd()*W,y-3+ri(2),3+ri(5),1))}}else each(W/2.4,()=>P(any([d,l,d]),rnd()*W,F+2+rnd()*(h-F-2),2+ri(4),1))};
 /* a round tunnel mouth in the wall, ringed in cut stone */
 const mouth=(X,Y,R,c,inn)=>{for(let y=-R-4;y<=R+4;y++){const o=Math.sqrt(Math.max(0,(R+4)*(R+4)-y*y)),i=Math.sqrt(Math.max(0,R*R-y*y));P(c[1],X-o,Y+y,o*2,1);if(i>0)P(inn,X-i,Y+y,i*2,1)}each(18,k=>{const a=k*Math.PI/9;line(c[0],X+Math.cos(a)*(R+1),Y+Math.sin(a)*(R+1),X+Math.cos(a)*(R+4),Y+Math.sin(a)*(R+4))});each(26,k=>{const a=Math.PI+k*Math.PI/26;P(c[2],X+Math.cos(a)*(R+4),Y+Math.sin(a)*(R+4))})};

 /* light: each lamp { x, y, r, c } adds to a dark room, in stepped bands with a fine dither between them, so the light stays pixel art */
 const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
 const lit=(cv,dark,lamps,tint)=>{const w=cv.width,h=cv.height,y0=cv.getContext('2d'),d=y0.getImageData(0,0,w,h),p=d.data,N=7;for(let Y=0;Y<h;Y++)for(let X=0;X<w;X++){const i=(Y*w+X)*4;if(!p[i+3])continue;let r=dark*tint[0],g=dark*tint[1],b=dark*tint[2];for(const L of lamps){const dx=X-L.x,dy=(Y-L.y)*1.15,k=1-Math.sqrt(dx*dx+dy*dy)/L.r;if(k<=0)continue;const q=Math.floor(k*N+B4[(Y&3)*4+(X&3)]/16)/N;r+=q*L.c[0];g+=q*L.c[1];b+=q*L.c[2]}p[i]=Math.min(255,p[i]*r);p[i+1]=Math.min(255,p[i+1]*g);p[i+2]=Math.min(255,p[i+2]*b)}y0.putImageData(d,0,0)};

 /* every room: draw(W, F, h) paints the walls and what stands in them in full light; lamps(W, F) are its lights; fires(W, F) burn in front of the wall; boss is where he stands */
 const ROOMS={
 millrace_sewer:{boss:.62,tint:[.92,1.05,1],dark:.42,floor:['#2a302c','#434b44','#5a645a','#76806f'],stone:1,adds:[.80,.925,.985],
  lamps:(W,F)=>[{x:W*.17,y:-6,r:78,c:[.86,.88,.80]},{x:W*.65,y:F-22,r:58,c:[.46,.78,.26]},{x:W*.46,y:F-26,r:30,c:[.62,.42,.18]},{x:W*.93,y:F-22,r:36,c:[.34,.56,.18]}],
  fires:(W,F)=>[[W*.46+.5,F-26,7]],
  draw(W,F,h){const c=['#2c3431','#4a5651','#66746d'];bricks(0,0,W,F,c);
   /* the vault: two ribs and the grate the party came down through */
   [.33,.93].forEach(k=>{const X=Math.round(W*k);P('#5c6963',X-5,0,10,F);P('#7a8982',X-5,0,2,F);P('#333d39',X+3,0,2,F);each(F/8,q=>P('#333d39',X-5,q*8+6,10,1));P('#7a8982',X-7,F-5,14,1);P('#5c6963',X-7,F-4,14,4)});
   const gx=Math.round(W*.17);P('#c9d3c4',gx-13,0,26,5);P('#e8eee0',gx-13,0,26,2);each(6,k=>P('#22282a',gx-13+k*5,0,2,5));P('#3a4440',gx-15,0,2,7);P('#3a4440',gx+13,0,2,7);P('#3a4440',gx-15,5,30,2);
   /* iron rungs under it */
   P('#7a848a',gx-22,8,1,F-8);P('#7a848a',gx-14,8,1,F-8);each(Math.floor((F-12)/5),k=>P('#8d979c',gx-22,11+k*5,9,1));
   /* the outflow he stands before */
   const X=Math.round(W*.65),R=Math.round(F*.40);mouth(X,F-R-1,R,['#333d39','#6b7972','#97a69e'],'#0a120c');each(R,k=>{const a=X-R+4+k*2;if(a<X+R-3)P(any(['#5e7a34','#86a844','#46603a']),a,F-6-ri(3)-Math.round(Math.sqrt(Math.max(0,k*(R-k)))*.25),2,10)});each(9,()=>P('#4c662e',X-R+3+rnd()*R*1.8,F-R*2+6+rnd()*R*.7,1,3+ri(8)));
   /* his hoard: what the town washed down */
   const g=X+R+5;barrel(g,F);crate(g+9,F,9);skull(g+3,F-12);lump(X-R-10,F-3,9,4,['#4a4236','#7a6d56','#a39576']);bones(X-R-18,F);P('#e0b866',X-R-9,F-7,3,1);P('#f2d890',X-R-5,F-6,2,1);P('#e0b866',X-R-13,F-5,2,1);
   /* small drains */
   [[.40,.30],[.965,.42]].forEach(([a,b])=>{const u=W*a,v=F*b;P('#7a848a',u-4,v-4,9,9);P('#a2adb2',u-4,v-4,9,1);P('#080c0a',u-2,v-2,5,5);each(4,k=>P(any(['#5e7a34','#86a844','#46603a']),u-2+k,v+3,1,F-v-4-ri(9)))});
   each(26,()=>P(any(['#4c662e','#5e7a34','#3a4a2e']),rnd()*W,rnd()*rnd()*24,1+ri(2),2+ri(6)));P('#8f7445',W*.46-2,F-26,6,2);P('#6b4a28',W*.46,F-24,2,6)},
  front(W,F,h){P('#26351a',0,h-6,W,6);P('#6d8c3a',0,h-6,W,1);P('#8d979c',0,h-8,W,1);P('#3a4440',0,h-7,W,1);each(W/7,()=>P(any(['#4c6a2a','#7a9c3a','#a8c85a']),rnd()*W,h-5+ri(4),3+ri(7),1))}},
 coppercap_warrens:{boss:.61,tint:[1.06,.94,.84],dark:.38,floor:['#3a2c1c','#5e482e','#7a6040','#94784e'],adds:[.755,.88,.975],gloom:.42,
  lamps:(W,F)=>[{x:W*.03,y:F-24,r:46,c:[.66,.70,.66]},{x:W*.25,y:F-28,r:42,c:[.92,.62,.30]},{x:W*.75,y:F-12,r:66,c:[1.05,.58,.22]},{x:W*.55,y:F-28,r:26,c:[.62,.40,.18]}],
  fires:(W,F)=>[[W*.25+.5,F-28,8],[W*.75-9,F-1,11],[W*.75,F-1,15],[W*.75+9,F-1,11]],
  draw(W,F,h){P('#6b5236',0,0,W,F);each(W*F/42,()=>{const X=rnd()*W,Y=rnd()*F,n=2+ri(6);P(any(['#7e6242','#58422a','#4a3622','#8a6e4a']),X,Y,n,1+ri(2))});each(W/9,()=>{const X=rnd()*W,Y=4+rnd()*(F-14),w=4+ri(7);P('#4a3622',X,Y+3,w,1);P('#8f7450',X,Y,w,1);P('#785c3c',X,Y+1,w,2)});
   /* copper in the wall */
   each(W/5,()=>{const X=rnd()*W,Y=5+rnd()*(F-16);P('#c8743a',X,Y,3,2);P('#f2ac70',X,Y,1,1);if(rnd()<.35)P('#5fa08a',X+2,Y+1,2,1)});
   /* the way in, and the props */
   P('#8f9a90',0,F-32,7,32);P('#b9c4b6',0,F-32,3,32);[.045,.37,.57,.955].forEach(k=>post(Math.round(W*k),5,F,5));beam(0,3,W);
   each(Math.floor(W/30),k=>line('#5a3d22',W*[.045,.37,.57,.955][k%4]+(k<4?5:0),15,W*[.045,.37,.57,.955][k%4]+(k<4?13:-7),7,2));
   /* a tunnel deeper in, where his diggers wait */
   const t=Math.round(W*.36);for(let y=0;y<26;y++){const q=y<7?Math.sqrt(49-(7-y)*(7-y))+4:11;P('#0c0806',t-q+22,F-26+y,q*2,1)}
   const t2=Math.round(W*.975);for(let y=0;y<24;y++){const q=y<7?Math.sqrt(49-(7-y)*(7-y))+3:10;P('#0c0806',t2-q,F-24+y,q*2,1)}
   /* his great cauldron, copper gone green at the rim */
   const X=Math.round(W*.75),y=F-13;for(let k=0;k<23;k++){const u=k/22,w=17+Math.round(Math.sin(u*Math.PI*.86)*5);P('#b0622e',X-w,y-23+k,w*2,1);P('#e0925a',X-w+2,y-23+k,5,1);P('#ffd0a0',X-w+4,y-23+k,1,1);P('#6e3818',X+w-9,y-23+k,9,1)}P('#e8a870',X-20,y-25,40,3);P('#ffd8b0',X-20,y-25,40,1);P('#5fa08a',X-14,y-23,5,1);P('#5fa08a',X+7,y-23,8,1);P('#4a7c6a',X+11,y-21,2,5);P('#3a2410',X-16,y-26,32,1);each(9,()=>P(any(['#d8a03a','#f2c860']),X-14+rnd()*28,y-27+ri(2),3,1));
   P('#33383e',X-19,y-1,3,14);P('#33383e',X+16,y-1,3,14);each(5,k=>line('#5a3d22',X-13+k*5,F,X-9+k*4,F-4,2));
   crate(W*.32,F,10);crate(W*.32+4,F-10,7);P('#7a848a',W*.415,F-11,8,2);line('#8a6236',W*.415+4,F-10,W*.415+1,F);torchAt(W*.25,F-28);each(11,k=>{const a=W*.12+k*2;P(any(['#b0622e','#e0925a','#6e3818']),a,F-2-ri(4),3,3)})},
  front(W,F,h){each(W/9,()=>P(any(['#c8743a','#3a2c1c','#8a6e4a']),rnd()*W,F+5+rnd()*(h-F-6),2,1))}},
 krells_hold:{boss:.63,tint:[1,.92,.98],dark:.40,floor:['#2c2a30','#4a474f','#625e68','#7e7985'],stone:1,adds:[.80,.90,.98],
  lamps:(W,F)=>[{x:W*.10,y:F-30,r:44,c:[.52,.60,.78]},{x:W*.43,y:F-22,r:50,c:[.98,.52,.24]},{x:W*.565,y:F-22,r:40,c:[.80,.42,.20]},{x:W*.77,y:F-10,r:58,c:[1.05,.42,.20]}],
  fires:(W,F)=>[[W*.43,F-15,13],[W*.565,F-15,13]],
  draw(W,F,h){bricks(0,0,W,F,['#322f38','#524e5a','#6e6978'],6);
   /* the door the key opened, and the cold light behind it */
   const D=Math.round(W*.10);for(let y=0;y<38;y++){const q=y<9?Math.sqrt(81-(9-y)*(9-y))+2:11;P('#7a7686',D-q-3,F-38+y,q*2+6,1);P('#8fa0b8',D-q,F-38+y,q*2,1);P('#c4d2e4',D-q+2,F-38+y,3,1)}each(4,k=>P('#3a3f48',D-9+k*6,F-38,2,9));each(5,k=>P('#3a3f48',D-9+k*6-1,F-29,1,3));
   /* columns, banners */
   [.20,.485,.95].forEach(k=>column(Math.round(W*k),0,F,['#3c3844','#6a6574','#948ea0']));banner(Math.round(W*.27),6,24);banner(Math.round(W*.38),6,24);banner(Math.round(W*.565)-1,6,24);
   /* his seat on the dais, under the great banner, between beds of coals */
   const X=Math.round(W*.76);P('#8a6236',X-20,2,40,2);P('#7e2620',X-18,4,36,F-14);P('#9a3428',X-18,4,3,F-14);P('#56181a',X+10,4,8,F-14);each(9,k=>P(k%2?'#7e2620':'#56181a',X-18+k*4,F-10,4,3-k%2));
   P('#e0b866',X-5,10,10,2);P('#e0b866',X-7,12,2,8);P('#e0b866',X+5,12,2,8);P('#e0b866',X-5,20,10,2);P('#f2d890',X-1,13,2,6);
   const b=F-6;P('#4a4452',X-26,b,52,6);P('#8a8494',X-26,b,52,1);P('#3a3542',X-30,F-3,60,3);P('#746e80',X-30,F-3,60,1);
   P('#4a3436',X-10,b-34,20,34);P('#8a6660',X-10,b-34,20,1);P('#8a6660',X-10,b-34,1,34);P('#241a1e',X-7,b-29,14,17);[-10,7].forEach(q=>{P('#5e4446',X+q,b-40,3,8);P('#c0a06a',X+q,b-41,3,2)});skull(X-2,b-33);P('#5e4446',X-13,b-13,26,4);P('#8a6660',X-13,b-13,26,1);P('#7e2620',X-6,b-16,12,3);
   [-1,1].forEach(s=>{const a=s<0?X-46:X+31;P('#3a3f48',a,F-7,16,7);P('#7a8088',a,F-7,16,1);each(16,k=>P(any(['#ffc45a','#e0622a','#9a2e14','#ff8a3a']),a+k,F-9-ri(2),1,3))});
   [.43,.565].forEach(k=>{const a=Math.round(W*k);P('#1e2126',a-6,F-15,13,4);P('#c9ced4',a-6,F-15,13,1);P('#1e2126',a-4,F-11,9,2);P('#1e2126',a-1,F-9,3,9);P('#5a6068',a-1,F-9,1,9);P('#1e2126',a-5,F-2,11,2);P('#5a6068',a-5,F-2,11,1)});web(3,1,1)},
  front(W,F,h){const a=Math.round(W*.16),n=Math.round(W*.58);P('#6e2420',a,F+6,n,5);P('#8e3028',a,F+6,n,1);P('#c09a58',a,F+7,n,1);P('#4a1716',a,F+10,n,1)}}};

 /* one facing of a sheet's idle, frame by frame, trimmed to the figure */
 const cut=(sh,dir)=>{const R=sh.rows['idle:'+dir]||sh.rows['idle:s'],out=[];let a=sh.fw,b=sh.fh,c=0,d=0;const all=[];for(let k=0;k<R.n;k++){const m=el('canvas');m.width=sh.fw;m.height=sh.fh;const y=m.getContext('2d',{willReadFrequently:true});y.drawImage(sh.img,k*sh.fw,R.row*sh.fh,sh.fw,sh.fh,0,0,sh.fw,sh.fh);const p=y.getImageData(0,0,sh.fw,sh.fh).data;for(let Y=0;Y<sh.fh;Y++)for(let X=0;X<sh.fw;X++)if(p[(Y*sh.fw+X)*4+3]>40){a=Math.min(a,X);b=Math.min(b,Y);c=Math.max(c,X);d=Math.max(d,Y)}all.push(m)}
  for(const m of all){const o=el('canvas');o.width=c-a+1;o.height=d-b+1;o.getContext('2d').drawImage(m,-a,-b);out.push(o)}return out};
 /* a figure in the light it stands in; dim < 1 is one that has not come yet: near black, its rim caught by the fire behind */
 const inLight=(frames,X,Y,room,W,F,dim,rim)=>frames.map(f=>{const o=el('canvas');o.width=f.width+2;o.height=f.height+2;const y=o.getContext('2d',{willReadFrequently:true});y.drawImage(f,1,1);const lamps=room.lamps(W,F).map(L=>({...L,x:L.x-X+1,y:L.y-Y+1,r:L.r*1.25}));lit(o,dim?room.gloom||.26:.62,dim?[]:lamps.map(L=>({...L,c:L.c.map(v=>v*.55)})),dim?[.95,.85,.85]:[1,1,1]);
  if(rim){const m=el('canvas');m.width=o.width;m.height=o.height;const z=m.getContext('2d');for(const [u,v] of [[0,1],[2,1],[1,0]])z.drawImage(f,u,v);z.globalCompositeOperation='source-in';z.fillStyle=rim;z.fillRect(0,0,m.width,m.height);z.globalCompositeOperation='source-over';z.drawImage(o,0,0);return m}return o});
 /* the room alone, in full light: what tools/make-depth-scenes.mjs saves for the game, which lights it itself (src/shell/windows/boss-room.js) */
 const bare=(w,h,ground)=>{const room=ROOMS[ground],F=h-Math.round(h*.24),bg=el('canvas');bg.width=w;bg.height=h;rnd=seeded(ground.length*7919+13);x=bg.getContext('2d',{willReadFrequently:true});room.draw(w,F,h);floor(w,F,h,room.floor,room.stone);room.front(w,F,h);return bg};
 const make=(w,h,o)=>{const c=el('canvas','broom');c.width=w;c.height=h;c.style.width=w*2+'px';c.style.height=h*2+'px';const room=ROOMS[o.ground],F=h-Math.round(h*.24),bg=bare(w,h,o.ground);
  lit(bg,room.dark,room.lamps(w,F),room.tint);
  /* who stands where: the tank ahead of the rest; the back row a step up the floor */
  const cast=[],put=(sh,dir,X,Y,dim,rim)=>{const f=cut(sh,dir);Y=Math.max(Y,Math.min(h-2,f[0].height+3));/* a tall one steps forward in a low room, so a crown is never cut */cast.push({f:inLight(f,X-f[0].width/2,Y-f[0].height,room,w,F,dim,rim),X:Math.round(X-f[0].width/2)-1,Y:Y-f[0].height-1,w:f[0].width,b:Y,k:cast.length,dim})};
  (o.adds||[]).forEach((sh,i)=>sh&&put(sh,'w',w*room.adds[i%room.adds.length],F+1+i%2,1,o.rim));
  const spots=[[.355,.62],[.265,.98],[.175,.55],[.085,.92]];(o.heroes||[]).forEach((sh,i)=>sh&&put(sh,'e',w*spots[i][0],F+Math.round((h-F)*spots[i][1]*.62)+1));
  if(o.boss)put(o.boss,'w',w*room.boss,F+Math.round((h-F)*.52));cast.sort((a,b)=>a.b-b.b);
  const fires=room.fires(w,F),z=c.getContext('2d');let n=0;
  const step=()=>{x=z;z.drawImage(bg,0,0);fires.forEach(([X,Y,H])=>flame(Math.round(X),Math.round(Y),H,n*.55));for(const q of cast){if(!q.dim){z.globalAlpha=.42;z.fillStyle='#000';z.fillRect(q.X+3,q.b-1,q.w-4,2);z.fillRect(q.X+5,q.b+1,q.w-8,1);z.globalAlpha=1}z.drawImage(q.f[(n+q.k)%q.f.length],q.X,q.Y)}
   z.fillStyle='#050607';z.fillRect(0,0,w,1);z.fillRect(0,h-1,w,1);z.fillRect(0,0,1,h);z.fillRect(w-1,0,1,h);n++};
  step();if(!matchMedia('(prefers-reduced-motion:reduce)').matches){const t=setInterval(()=>{if(c.isConnected)c.seen=1,step();else if(c.seen||n>40)clearInterval(t);else n++},200)}return c};
 return Object.assign(make,{ROOMS,bare})})();
