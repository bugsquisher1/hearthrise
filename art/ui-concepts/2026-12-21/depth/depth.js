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
/* what a ground turns into on the way down: `deep` the light at Depth 20, `mid` at Depth 10, `kit` what grows, hangs or lies there */
const THEME={sewer:{mid:'#5e7a34',deep:'#9cc04a',kit:'sewer'},cellar:{mid:'#8a5a26',deep:'#e08a3e',kit:'cellar'},wood:{mid:'#7a5a26',deep:'#e0a83e',kit:'roots'},rock:{mid:'#5a7688',deep:'#8fc0d8',kit:'mine'},copper:{mid:'#8a4a22',deep:'#ff8a3a',kit:'mine'},ash:{mid:'#9a3e1c',deep:'#ff6a2a',kit:'ash'}};
const THEMEOF={mill_cellar:'cellar',millrace_sewer:'sewer',meadowbrook_thicket:'wood',wickstead:'cellar',mosslight_glade:'wood',bellstone_cut:'rock',coppercap_warrens:'copper',pyre_field:'ash',ash_gardens:'ash',lime_kilns:'ash',the_tanyards:'sewer',krells_hold:'ash'};
/* o.left: the width of the way in, so the three chambers stand over the three columns of the table below. o.h: art pixels tall */
function depthScene(wpx,o){const w=Math.floor(wpx/2),h=o.h||(o.short?64:70),c=el('canvas','dscene');c.width=w;c.height=h;c.style.width=w*2+'px';c.style.height=h*2+'px';const x=c.getContext('2d');x.imageSmoothingEnabled=false;
 const kind=STRATUM[o.ground]||'stone',T=THEME[THEMEOF[o.ground]||(kind==='brick'?'cellar':kind==='earth'?'wood':kind==='ash'?'ash':'rock')],[rock,lit,dark,edge]=STRATA[kind],rnd=rng(77+o.ground.length*31);const P=(col,X,Y,W,H)=>{x.fillStyle=col;x.fillRect(Math.round(X),Math.round(Y),W||1,H||1)},A=(a,fn)=>{x.globalAlpha=a;fn();x.globalAlpha=1},ri=n=>Math.floor(rnd()*n);
 P('#050607',0,0,w,h);P(rock,1,1,w-2,h-2);
 for(let Y=1,i=0;Y<h-1;Y+=5,i++)for(let X=1-(i%2)*6;X<w-1;X+=12){if(kind==='brick'){const xx=Math.max(1,X),ww=Math.min(11,w-1-xx,X+11-xx);if(ww>0){P(rnd()<.25?lit:rock,xx,Y,ww,4);P(dark,xx,Y+4,Math.min(12,w-1-xx),1);if(X+11<w-1&&X+11>0)P(dark,X+11,Y,1,4)}}
  else{const n=rnd();if(n<.6)P(n<.3?lit:dark,1+rnd()*(w-9),1+rnd()*(h-3),2+ri(6),1);if(n<.12)P(edge,1+rnd()*(w-4),1+rnd()*(h-3),2,1)}}
 const left=Math.floor(o.left/2),cw=(w-left)/3,step=h>=80?8:4,base=h-7-2*step;
 /* four floors: the way in, then Depths 1, 10 and 20, each lower than the last */
 const R=[{x:2,e:left-3,f:base-step},...[0,1,2].map(i=>({x:Math.round(left+i*cw),e:Math.round(left+(i+1)*cw)-(i===2?3:4),f:base+i*step}))];
 const wall=[['#23272a','#2c3134'],['#24211f','#2e2a26'],['#15161a','#1c1d22'],['#0a090b','#120f10']],top=i=>i?3+(i-1)*(step-2):3;
 /* the back wall of each chamber: lit at the way in, nearly gone at Depth 20 */
 R.forEach((r,i)=>{for(let X=r.x;X<=r.e;X++){const m=Math.min(X-r.x,r.e-X),a=top(i)+(i?[6,4,3,2,1,1][m]||0:0)+(kind==='brick'?0:ri(2));P(wall[i][0],X,a,1,r.f-a);P(edge,X,a-1,1,1);P(dark,X,a,1,1)}
  for(let k=0;k<(r.e-r.x)*(r.f-top(i))/46;k++)P(wall[i][1],r.x+3+rnd()*(r.e-r.x-9),top(i)+7+rnd()*(r.f-top(i)-12),kind==='brick'?5:2+ri(4),kind==='brick'?2:1)});
 /* the doorways and the steps down between them */
 for(let i=0;i<3;i++){const a=R[i],b=R[i+1],n=step/2;P(wall[i+1][0],a.e-1,a.f-26,b.x-a.e+4,26);P(edge,a.e+1,a.f-27,b.x-a.e-1,1);P(rock,a.e+1,a.f,b.x-a.e-1,h-1-a.f);
  for(let k=0;k<n;k++){const X=b.x+k*2-1,Y=a.f+k*2;P(rock,X,Y,2,b.f-Y);P(edge,X,Y,2,1);P(dark,X+1,Y+1,1,b.f-Y-1)}P(edge,a.e-1,a.f,b.x-a.e+1,1)}
 R.forEach((r,i)=>{const s=i?r.x+step-1:r.x;P(edge,s,r.f,r.e-s+1,1);P(lit,s,r.f+1,r.e-s+1,1)});
 const glow=(X,Y,rad,col,a)=>{x.fillStyle=col;for(let k=4;k;k--){x.globalAlpha=a/2.4;const q=rad*k/4;for(let y=-Math.floor(q);y<=q;y++){const hw=Math.round(Math.sqrt(Math.max(0,q*q-y*y)));x.fillRect(Math.round(X-hw),Math.round(Y+y),hw*2,1)}}x.globalAlpha=1};
 const lamp=(X,Y)=>{P('#5e4a2c',X+1,Y-6,1,4);P('#8f7445',X,Y-2,3,1);P('#ffd994',X,Y-1,3,3);P('#fff0c4',X+1,Y,1,1);P('#8f7445',X,Y+2,3,1)};
 const bones=(X,Y)=>{P('#b9b09a',X,Y-1,6,1);P('#d8cfb6',X-1,Y-2,2,1);P('#d8cfb6',X+5,Y-2,2,1);P('#d8cfb6',X+8,Y-4,4,3);P('#8f8876',X+8,Y-1,3,1);P('#17191c',X+9,Y-3,1,1);P('#17191c',X+11,Y-3,1,1)},eyes=(X,Y)=>{P(T.deep,X,Y,1,1);P(T.deep,X+3,Y,1,1)};
 const inside=(i,fn)=>{const r=R[i];x.save();x.beginPath();x.rect(r.x-(i?4:0),top(i)+2,r.e-r.x+1+(i?4:0),r.f-top(i)-2);x.clip();fn(r,top(i)+2);x.restore()};
 /* light: day at the way in, a lantern at Depth 1, a thin light at 10, and the ground's own at 20 */
 inside(0,(r,t)=>glow(r.x+4,t+4,34,'#b9c2c4',.12));inside(1,(r,t)=>{glow(r.x+12,t+11,46,'#e8b35a',.10);glow(r.x+12,t+11,22,'#ffd994',.13)});inside(2,(r)=>glow(r.e-4,r.f,26,T.mid,.16));
 inside(3,(r)=>{glow((r.x+r.e)/2+6,r.f+2,40,T.deep,.20);glow((r.x+r.e)/2+10,r.f+2,20,T.deep,.18)});
 /* what the ground grows, hangs and leaves lying, more of it each time */
 const root=(X,t,n,c1,c2)=>{let a=X;for(let k=0;k<n;k++){if(rnd()<.35)a+=rnd()<.5?-1:1;P(k<n*.6?c1:c2,a,t+k,k<n*.5?2:1,1)}},drip=(X,t,n,c1)=>{for(let k=0;k<n;k+=1+ri(3))P(c1,X,t+k,1,1)};
 const web=(X,t,d)=>{for(let k=0;k<9;k++){P('#4a4843',X+d*k,t+Math.round((9-k)*.9),1,1);if(k%3===0)for(let q=0;q<9-k;q++)P('#3a3936',X+d*k,t+q,1,1)}};
 const KIT={
  sewer(i,r,t){const X=r.x+step+2;if(i===1){P('#3d434b',r.e-20,t+6,14,1);for(let k=0;k<5;k++)P('#5a626c',r.e-19+k*3,t+7,1,8);P('#3d434b',r.e-20,t+15,14,1)}
   if(i===2){P('#30363d',r.e-22,t+8,12,9);P('#17191c',r.e-20,t+10,8,6);P(T.mid,r.e-17,t+16,3,r.f-t-17);drip(r.e-16,t+16,r.f-t-17,T.deep);web(r.x+5,t+3,1);for(let k=0;k<6;k++)P('#46603a',X+rnd()*(r.e-X),r.f-1-ri(2),2,1)}
   if(i===3){P('#243018',X,r.f-3,r.e-X,3);for(let k=0;k<13;k++)P(k%3?'#5e7a34':T.deep,X+rnd()*(r.e-X-5),r.f-3+ri(3),2+ri(5),1);for(const q of [.3,.86])drip(r.x+(r.e-r.x)*q,t+3,r.f-t-7,'#5e7a34');for(let k=0;k<16;k++)P(k%2?'#46603a':'#33472a',r.x+5+rnd()*(r.e-r.x-8),t+2+rnd()*rnd()*14,1+ri(3),2+ri(4))}},
  cellar(i,r,t){if(i===1){for(const X of [r.e-13]){P('#5e4022',X,r.f-13,10,13);P('#7a5530',X+1,r.f-13,3,13);P('#8f8876',X,r.f-10,10,1);P('#8f8876',X,r.f-4,10,1)}}
   if(i===2){web(r.x+5,t+3,1);web(r.e-3,t+3,-1);P('#3f2c18',r.e-15,r.f-6,12,6);P('#5e4022',r.e-15,r.f-6,12,1);P('#6b6250',r.e-13,r.f-3,8,1);for(let k=0;k<5;k++)P('#3a2a1a',r.x+20+rnd()*30,r.f-2,3+ri(4),2)}
   if(i===3){web(r.x+5,t+3,1);web(r.e-3,t+3,-1);for(let k=0;k<r.e-r.x-18;k+=2)P(k%4?'#5a4526':'#3a2c18',r.x+step+6+k,r.f-1-ri(4),3,3);for(let k=0;k<7;k++)P(dark,r.x+12+rnd()*(r.e-r.x-24),t+5+rnd()*18,1,3+ri(6))}},
  roots(i,r,t){const N=[0,4,8,13][i],L=[0,7,16,30][i];for(let k=0;k<N;k++)root(r.x+5+rnd()*(r.e-r.x-10),t,3+rnd()*Math.min(L,r.f-t-22),'#4a3822','#352817');
   if(i===1)for(let k=0;k<14;k++)P(k%2?'#5f7a3c':'#46603a',r.x+step+2+rnd()*(r.e-r.x-step-4),r.f-1-ri(3),1,1+ri(3));
   const cap=(X,Y,c1)=>{P('#c9bfa2',X+1,Y-3,1,3);P(c1,X,Y-4,3,1);P(c1,X+1,Y-5,1,1)};if(i===2)for(const q of [.32,.9])cap(r.x+(r.e-r.x)*q,r.f,'#9a7440');
   if(i===3){for(const q of [.2,.27,.8,.93])cap(r.x+(r.e-r.x)*q,r.f,T.deep);for(const X of [r.x+7,r.e-7])for(let y=t;y<r.f;y++){P('#2e2213',X-2+(Math.sin(y/5)>0?1:0),y,5,1);P('#4a3822',X-2+(Math.sin(y/5)>0?1:0),y,1,1)}}},
  mine(i,r,t){const post=X=>{P('#5e4022',X,t+4,3,r.f-t-4);P('#7a5530',X,t+4,1,r.f-t-4)};if(i===1||i===2){post(r.x+step+4);post(r.e-6);P('#6b4a28',r.x+step+2,t+3,r.e-r.x-step-6,3);P('#8a6236',r.x+step+2,t+3,r.e-r.x-step-6,1);if(i===2){P(wall[2][0],r.e-6,t+18,3,4);P('#5e4022',r.e-9,t+22,3,2);P('#17191c',(r.x+r.e)/2,t+3,2,3)}}
   for(let k=0;k<[0,3,9,20][i];k++){const X=r.x+8+rnd()*(r.e-r.x-14),Y=t+8+rnd()*(r.f-t-18);P(i===3?T.deep:T.mid,X,Y,2,1);if(i===3)P('#fff0d0',X,Y,1,1)}
   if(i===3)for(let k=0;k<9;k++){const X=r.x+step+4+rnd()*(r.e-r.x-step-9),q=2+ri(5);P('#2b2f34',X,r.f-q,q+2,q);P('#454b52',X,r.f-q,q+1,1)}},
  ash(i,r,t){for(let k=0;k<[0,4,10,16][i];k++)P(i>1?'#5e2a18':'#3a3532',r.x+step+2+rnd()*(r.e-r.x-step-8),r.f-1-ri(2),3+ri(5),2);for(let k=0;k<[0,0,7,20][i];k++)P(k%2?T.deep:T.mid,r.x+6+rnd()*(r.e-r.x-10),r.f-4-rnd()*(r.f-t-12),1,1);
   if(i===3)for(let k=0;k<9;k++){let X=r.x+6+rnd()*(r.e-r.x-12),y=r.f-1;for(let q=0;q<4+ri(9);q++){P(k%2?T.deep:T.mid,X,y--,1,1);if(rnd()<.5)X+=rnd()<.5?-1:1}}}};
 [1,2,3].forEach(i=>inside(i,(r,t)=>KIT[T.kit](i,r,t)));lamp(R[1].x+11,top(1)+12);
 inside(3,(r,t)=>{for(const [q,y] of [[.17,11],[.5,8],[.88,15]])eyes(r.x+(r.e-r.x)*q,t+y)});inside(2,(r,t)=>eyes(r.x+(r.e-r.x)*.62,t+10));
 bones(R[2].x+step+3,R[2].f);bones(R[3].x+step+5,R[3].f);if(cw>84)bones(R[3].x+step+20,R[3].f);
 /* the way in: a mouth of daylight and a trodden stair */
 {const r=R[0],n=Math.min(7,Math.floor((r.f-12)/4));for(let k=0;k<n;k++){const X=r.x+k*4,Y=r.f-(n-k)*4+1;P(rock,X,Y,4,r.f-Y);P(edge,X,Y,4,1);P(lit,X,Y+1,3,1)}
  P('#8fa0a8',r.x,top(0)+1,4,r.f-n*4-top(0));P('#c9d3d2',r.x,top(0)+1,2,r.f-n*4-top(0));A(.10,()=>{for(let k=0;k<26;k++)P('#dfe6e2',r.x+4+k,top(0)+3+k,2,8)})}
 /* the reward: a heap that grows with what a kill pays there */
 const heap=(X,f,n)=>{const g=['#7a5a22','#c08a2e','#e6b94e','#ffe08a'];let wd=n,y=f-1;for(;wd>0;y--){const X0=X-Math.floor(wd/2);for(let i=0;i<wd;i+=2)P(g[1+Math.floor(rnd()*2.9)],X0+i,y,Math.min(2,wd-i),1);P(g[0],X0+wd-1,y,1,1);wd-=wd>9?3:2}};
 const pay=o.pay||[1,2,3];[1,2,3].forEach(i=>heap(R[i].e-(i===1?4:i===2?7:11),R[i].f,i===1?4:Math.min(21,Math.round(3+pay[i-1]*4.2))));
 if(o.sprite)[1,2,3].forEach(i=>{const r=R[i],s=rimmed(o.sprite,[null,null,T.mid,T.deep][i]),mid=(r.x+step+r.e-(i===1?6:12))/2,X=Math.round(Math.max(r.x+3,mid-s.width/2)),Y=r.f-s.height+(i>1?1:0);A(.45,()=>P('#000',X+3,r.f-1,s.width-6,2));
  const lo=Math.max(top(i)+2,Y),cut=lo-Y;x.drawImage(s,0,cut,s.width,s.height-cut,X,lo,s.width,s.height-cut)});
 return c}
/* o.start: filled to the next start. o.deep: a pennant over the deepest reached. o.last: a bone pin under the Depth the last hunt ended at.
   o.sel: the Depth being read. o.paper: ink on parchment */
function depthBar(wpx,o){const w=Math.floor(wpx/2),g=Math.floor(w/DEPTHS),W=g*DEPTHS,c=el('canvas','dbar');const top=o.deep?8:o.sel?1:0,h=top+9+(o.last?6:1);c.width=W;c.height=h;c.style.width=W*2+'px';c.style.height=h*2+'px';const x=c.getContext('2d');const P=(col,X,Y,A,B)=>{x.fillStyle=col;x.fillRect(X,Y,A||1,B||1)};
 const K=o.paper?{bg:'#3a2a1c',key:'#5a3c22',seg:'#8e7651',off:'#b9a378',on:['#6b4a2c','#8a6238','#b08a58'],sel:'#1c120a'}:{bg:'#050607',key:'#8f7445',seg:'#3a4048',off:'#0b0c0e',on:['#b24e1e','#e08a3e','#ffd994'],sel:'#efe6cf'};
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
