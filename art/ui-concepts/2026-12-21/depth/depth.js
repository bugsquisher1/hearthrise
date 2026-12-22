/* The Hunting Depth section of the Hunts window: concept only, nothing here is loaded by the game.
   depthScene(w, o)  the illustrated cutaway: one creature of the ground at Depths 1, 10 and 20, on ledges that lead down to the coals
   depthBar(w, o)    the 20-segment bar: filled to the Depth the next hunt starts at, lighter to the deepest reached, a pennant on it
   Drawn at one art pixel = two screen pixels, in the kit's colors. */
const DEPTHS=20;
/* what each ground is dug from */
const STRATA={brick:['#2b2724','#38322d','#1c1917','#46403a'],earth:['#2c251c','#3a3124','#1c1711','#4a4030'],stone:['#25282c','#31353a','#17191c','#40454b'],ash:['#2a2422','#3a2f2b','#1a1514','#4c3c35']};
const STRATUM={mill_cellar:'brick',millrace_sewer:'brick',meadowbrook_thicket:'earth',wickstead:'earth',mosslight_glade:'earth',bellstone_cut:'stone',coppercap_warrens:'earth',pyre_field:'ash',ash_gardens:'ash',lime_kilns:'ash',the_tanyards:'brick',krells_hold:'brick'};
/* one idle frame cut to its own pixels */
function cutSprite(sh){const R=sh.rows['idle:e']||sh.rows['idle:s'],c=el('canvas');c.width=sh.fw;c.height=sh.fh;const x=c.getContext('2d');x.drawImage(sh.img,0,R.row*sh.fh,sh.fw,sh.fh,0,0,sh.fw,sh.fh);return crop(c)}
/* a one-pixel rim in `col` round a sprite: the same creature, hotter the deeper it stands */
function rimmed(sp,col){if(!col)return sp;const o=el('canvas');o.width=sp.width+2;o.height=sp.height+2;const x=o.getContext('2d'),t=el('canvas');t.width=sp.width;t.height=sp.height;const y=t.getContext('2d');y.drawImage(sp,0,0);y.globalCompositeOperation='source-in';y.fillStyle=col;y.fillRect(0,0,t.width,t.height);
 for(const [a,b] of [[0,1],[2,1],[1,0],[1,2]])x.drawImage(t,a,b);x.drawImage(sp,1,1);return o}
/* o.left: the width of the way in, so the three chambers stand over the three columns of the table below */
function depthScene(wpx,o){const w=Math.floor(wpx/2),h=o.short?64:70,c=el('canvas','dscene');c.width=w;c.height=h;c.style.width=w*2+'px';c.style.height=h*2+'px';const x=c.getContext('2d');x.imageSmoothingEnabled=false;
 const kind=STRATUM[o.ground]||'stone',[rock,lit,dark,edge]=STRATA[kind],rnd=rng(77+o.ground.length*31);const P=(col,X,Y,W,H)=>{x.fillStyle=col;x.fillRect(Math.round(X),Math.round(Y),W||1,H||1)};
 P('#050607',0,0,w,h);P(rock,1,1,w-2,h-2);
 for(let Y=1,i=0;Y<h-1;Y+=5,i++)for(let X=1-(i%2)*6;X<w-1;X+=12){if(kind==='brick'){const xx=Math.max(1,X),ww=Math.min(11,w-1-xx,X+11-xx);if(ww>0){P(rnd()<.25?lit:rock,xx,Y,ww,4);P(dark,xx,Y+4,Math.min(12,w-1-xx),1);if(X+11<w-1&&X+11>0)P(dark,X+11,Y,1,4)}}
  else{const n=rnd();if(n<.6)P(n<.3?lit:dark,1+rnd()*(w-9),1+rnd()*(h-3),2+Math.floor(rnd()*6),1);if(n<.12)P(edge,1+rnd()*(w-4),1+rnd()*(h-3),2,1)}}
 const left=Math.floor(o.left/2),cw=(w-left)/3,step=o.short?4:6,base=h-7-2*step;
 /* four floors: the way in, then Depths 1, 10 and 20, each lower than the last */
 const R=[{x:2,e:left-3,f:base-step},...[0,1,2].map(i=>({x:Math.round(left+i*cw),e:Math.round(left+(i+1)*cw)-(i===2?3:4),f:base+i*step}))];
 const ink=['#1b1a19','#14151a','#100f12','#0e0a0a'],top=i=>i?3+(i-1)*(step-2):3;
 R.forEach((r,i)=>{for(let X=r.x;X<=r.e;X++){const m=Math.min(X-r.x,r.e-X),a=top(i)+(i?[6,4,3,2,1,1][m]||0:0)+(kind==='brick'?0:Math.floor(rnd()*2));P(ink[i],X,a,1,r.f-a);P(edge,X,a-1,1,1);P(dark,X,a,1,1)}});
 /* the doorways and the steps down between them */
 for(let i=0;i<3;i++){const A=R[i],B=R[i+1],n=step/2;P(ink[i+1],A.e-1,A.f-26,B.x-A.e+4,26);P(edge,A.e+1,A.f-27,B.x-A.e-1,1);P(rock,A.e+1,A.f,B.x-A.e-1,h-1-A.f);
  for(let k=0;k<n;k++){const X=B.x+k*2-1,Y=A.f+k*2;P(rock,X,Y,2,B.f-Y);P(edge,X,Y,2,1);P(dark,X+1,Y+1,1,B.f-Y-1)}P(edge,A.e-1,A.f,B.x-A.e+1,1)}
 R.forEach((r,i)=>{const s=i?r.x+step-1:r.x;P(edge,s,r.f,r.e-s+1,1);P(lit,s,r.f+1,r.e-s+1,1)});
 /* light: day at the way in, a lantern at Depth 1, then only the coals */
 const glow=(X,Y,rad,col,a)=>{x.fillStyle=col;for(let k=4;k;k--){x.globalAlpha=a/2.4;const q=rad*k/4;for(let y=-Math.floor(q);y<=q;y++){const hw=Math.round(Math.sqrt(Math.max(0,q*q-y*y)));x.fillRect(Math.round(X-hw),Math.round(Y+y),hw*2,1)}}x.globalAlpha=1};
 const lamp=(X,Y,on)=>{P('#5e4a2c',X+1,Y-6,1,4);P('#8f7445',X,Y-2,3,1);P('#ffd994',X,Y-1,3,3);P('#fff0c4',X+1,Y,1,1);P('#8f7445',X,Y+2,3,1)};
 R.forEach((r,i)=>{x.save();x.beginPath();x.rect(r.x-(i?4:0),top(i)+2,r.e-r.x+1+(i?4:0),r.f-top(i)-2);x.clip();
  if(i===0)glow(r.x+4,top(0)+6,34,'#b9c2c4',.10);if(i===1)glow(r.x+12,top(1)+13,24,'#e8b35a',.14);if(i===2)glow(r.e,r.f,24,'#d2601f',.13);if(i===3)glow((r.x+r.e)/2,r.f,34,'#ff7a2a',.22);x.restore()});
 lamp(R[1].x+11,top(1)+12);
 /* the way in: a mouth of daylight and a trodden stair */
 {const r=R[0],n=Math.min(7,Math.floor((r.f-12)/4));for(let k=0;k<n;k++){const X=r.x+k*4,Y=r.f-(n-k)*4+1;P(rock,X,Y,4,r.f-Y);P(edge,X,Y,4,1);P(lit,X,Y+1,3,1)}
  const dw=Math.min(13,r.e-r.x-10);P('#8fa0a8',r.x,top(0)+1,4,r.f-n*4-top(0));P('#c9d3d2',r.x,top(0)+1,2,r.f-n*4-top(0))}
 /* the reward: a heap that grows with what a kill pays there */
 const heap=(X,f,n)=>{const g=['#7a5a22','#c08a2e','#e6b94e','#ffe08a'];let wd=n,y=f-1;for(;wd>0;y--){const X0=X-Math.floor(wd/2);for(let i=0;i<wd;i+=2)P(g[1+Math.floor(rnd()*2.9)],X0+i,y,Math.min(2,wd-i),1);P(g[0],X0+wd-1,y,1,1);wd-=wd>9?3:2}};
 const pay=o.pay||[1,2,3];
 [1,2,3].forEach(i=>heap(R[i].e-(i===1?4:i===2?6:8),R[i].f,i===1?4:Math.min(17,Math.round(3+pay[i-1]*3.4))));
 {const r=R[3];for(let X=r.x+step+1;X<r.e;X+=2+Math.floor(rnd()*3)){const t=rnd();P(t<.35?'#ffd994':t<.7?'#e08a3e':'#7c2c14',X,r.f+1+Math.floor(rnd()*2),1+Math.floor(rnd()*2),1)}
  for(let i=0;i<8;i++)P(i%2?'#e08a3e':'#b24e1e',r.x+10+rnd()*(r.e-r.x-14),r.f-6-rnd()*26,1,1)}
 if(o.sprite)[1,2,3].forEach(i=>{const r=R[i],s=rimmed(o.sprite,[null,null,'#8a4a22','#ff8a3a'][i]),mid=(r.x+step+r.e-(i===1?6:12))/2,X=Math.round(Math.max(r.x+3,mid-s.width/2)),Y=r.f-s.height+(i>1?1:0);x.globalAlpha=.45;P('#000',X+3,r.f-1,s.width-6,2);x.globalAlpha=1;
  const lo=Math.max(top(i)+2,Y),cut=lo-Y;x.drawImage(s,0,cut,s.width,s.height-cut,X,lo,s.width,s.height-cut)});
 return c}
/* o.start: filled to the next start. o.deep: a pennant over the deepest reached. o.last: a bone pin under the Depth the last hunt ended at.
   o.sel: the Depth being read. o.paper: ink on parchment */
function depthBar(wpx,o){const w=Math.floor(wpx/2),g=Math.floor(w/DEPTHS),W=g*DEPTHS,c=el('canvas','dbar');const top=o.deep?8:o.sel?1:0,h=top+9+(o.last?6:1);c.width=W;c.height=h;c.style.width=W*2+'px';c.style.height=h*2+'px';const x=c.getContext('2d');const P=(col,X,Y,A,B)=>{x.fillStyle=col;x.fillRect(X,Y,A||1,B||1)};
 const K=o.paper?{bg:'#3a2a1c',key:'#8a2a1e',seg:'#8e7651',off:'#b9a378',on:['#8a2a1e','#a53a2a','#c65a40'],sel:'#3a2a1c'}:{bg:'#050607',key:'#8f7445',seg:'#3a4048',off:'#0b0c0e',on:['#b24e1e','#e08a3e','#ffd994'],sel:'#efe6cf'};
 for(let i=0;i<DEPTHS;i++){const X=i*g,d=i+1,key=d===1||d===10||d===20,Y=top;P(K.bg,X,Y,g,9);P(key?K.key:K.seg,X,Y+8,g-1,1);P(key?(o.paper?K.key:'#6b5632'):(o.paper?K.seg:'#1a1d21'),X,Y,g-1,1);P(K.off,X+1,Y+1,g-3,6);
  const on=o.start&&d<=o.start,was=o.deep&&d<=o.deep;if(on){P(K.on[0],X+1,Y+1,g-3,6);P(K.on[1],X+1,Y+1,g-3,3);P(K.on[2],X+1,Y+1,g-3,1);if(d===o.start&&!o.paper){P('#ffd994',X+1,Y+1,g-3,6);P('#fff0c4',X+1,Y+1,g-3,2)}}else if(was){P('#4a2c1a',X+1,Y+1,g-3,6);P('#6e3f20',X+1,Y+1,g-3,1)}
  if(o.hover===d||o.sel===d){P(K.sel,X,Y,g-1,1);P(K.sel,X,Y+8,g-1,1);P(K.sel,X,Y,1,9);P(K.sel,X+g-2,Y,1,9)}}
 if(o.deep){const X=(o.deep-1)*g+Math.floor(g/2)-1;P('#d8b46c',X,0,1,9);P('#b03a22',X+1,1,5,4);P('#d5573a',X+1,1,5,1);P('#050607',X+5,2,1,2)}
 if(o.last){const X=(o.last-1)*g+Math.floor(g/2)-1,Y=top+10;P('#e8dfc6',X,Y);P('#e8dfc6',X-1,Y+1,3);P('#e8dfc6',X-2,Y+2,5,2);P('#9c9484',X-2,Y+4,5)}
 return c}
/* the bar with its readings: hover any segment for that Depth's own numbers, click to keep it */
function depthBarLive(wpx,o){const box=el('div','dbarbox');let hov=0;const cv=depthBar(wpx,o);box.appendChild(cv);const g=cv.width/DEPTHS;
 const redraw=h=>{if(h===hov)return;hov=h;const n=depthBar(wpx,{...o,hover:h});const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.drawImage(n,0,0);if(o.over)o.over(h)};
 const at=e=>Math.max(1,Math.min(DEPTHS,1+Math.floor((e.clientX-cv.getBoundingClientRect().left)/2/g)));
 let cur=1;cv.addEventListener('mousemove',e=>{cur=at(e);redraw(cur)},true);cv.addEventListener('mouseleave',()=>redraw(0));cv.addEventListener('mouseenter',e=>{cur=at(e)},true);
 if(o.pick){cv.style.cursor='pointer';cv.addEventListener('click',e=>{const t=document.getElementById('tip');if(t)t.style.display='none';o.pick(at(e))})}
 if(o.tip){HK.hover(cv,()=>o.tip(cur));let last=0;cv.addEventListener('mousemove',()=>{if(cur!==last){last=cur;const t=document.getElementById('tip');if(t&&t.style.display!=='none')t.innerHTML=o.tip(cur)}})}
 return box}
