/* The Hunting Depth guide: concept only, nothing here is loaded by the game.
   guideBlocks(g, which) builds one spread as [left, right]; version A lays it on parchment in its own window, version B on the kit's dark
   panel inside the Hunts window. drawSpread is the Book prototype's open book (book/index.html drawBook) without its index margin. */
function drawSpread(cv,W,H){const gilt=false;const w=W>>1,h=H>>1,m=w>>1;cv.width=w;cv.height=h;cv.style.width=w*2+'px';cv.style.height=h*2+'px';const x=cv.getContext('2d'),r=(X,Y,A,B,c)=>{x.fillStyle=c;x.fillRect(X,Y,A,B)};const rnd=rng(4177);
 r(0,1,w,h-1,'#050607');r(1,0,w-2,h,'#050607');r(1,1,w-2,h-2,'#3b2016');r(1,1,w-2,1,'#6a3d28');r(1,1,1,h-2,'#573020');r(1,h-2,w-2,1,'#1f0f0a');r(w-2,1,1,h-2,'#26130c');
 for(let i=0;i<w;i++){const X=1+Math.floor(rnd()*(w-2)),Y=rnd()<.5?2+Math.floor(rnd()*3):h-5+Math.floor(rnd()*3);r(X,Y,1+(rnd()*2|0),1,rnd()<.5?'#4a291b':'#2c170f')}
 r(m-7,1,14,h-2,'#2c170f');r(m-7,1,1,h-2,'#573020');r(m+6,1,1,h-2,'#1f0f0a');
 const px0=12,px1=w-12,py0=5,py1=h-12;                                                              // pages
 for(let i=7;i>=0;i--){const c=(gilt?['#8f6a24','#e2bd62','#a87a26','#cf9f42','#f0d488','#a87a26','#c79a3c','#6b4a16']:['#a8906a','#c5b084','#8e7651','#bba57b','#cdb88d','#8e7651','#b39a6c','#6b5638'])[i],o=i+1,lift=(i*5)%3;r(px0-o,py0+o-(i>5?1:0)+lift,1,py1-py0-lift,c);r(px1-1+o,py0+o+((i*7)%3),1,py1-py0-((i*7)%3),c);r(px0-o+((i*3)%4),py1-1+o,m-px0-((i*3)%4)+o-6-i,1,c);r(m+6+i,py1-1+o,px1-m-6-i+o-((i*5)%4),1,c)}                      // the leaves under this one, cut a little unevenly
 for(let i=0;i<26;i++){const s=rnd()<.5,Y=py0+10+Math.floor(rnd()*(py1-py0-30)),k=1+Math.floor(rnd()*7);r(s?px0-k:px1-1+k,Y,1,3+Math.floor(rnd()*14),gilt?(rnd()<.35?'#7a5418':'#f7e3a6'):rnd()<.5?'#6b5638':'#dccba2')}
 r(px0-9,py0+8,1,py1-py0,'#050607');r(px1+8,py0+8,1,py1-py0,'#050607');r(px0-9,py1+8,px1-px0+18,1,'#050607');
 r(px0,py0,px1-px0,py1-py0,'#cdb88d');r(px0,py0,px1-px0,1,'#dccba2');r(px0,py1-1,px1-px0,1,'#a8906a');
 for(let i=0;i<(px1-px0)*(py1-py0)/26;i++){const k=rnd();r(px0+Math.floor(rnd()*(px1-px0-2)),py0+1+Math.floor(rnd()*(py1-py0-3)),k>.96?2:1,1,k<.55?'#c4ae82':k<.85?'#d5c296':'#b9a378')}
 for(let i=0;i<4;i++){const c=['#a8906a','#b9a378','#c0aa7e','#c5b084'][i];r(px0+i,py0+i,1,py1-py0-2*i,c);r(px1-1-i,py0+i,1,py1-py0-2*i,c);r(px0+i,py1-1-i,px1-px0-2*i,1,c)}
 for(const [cx,cy] of [[px0+5,py1-6],[px1-6,py0+5],[px1-9,py1-8]])for(let i=0;i<46;i++){const a=rnd()*6.3,d=rnd()*rnd()*18,X=Math.round(cx+Math.cos(a)*d),Y=Math.round(cy+Math.sin(a)*d);if(X>px0&&X<px1&&Y>py0&&Y<py1)r(X,Y,1,1,'#b79f73')}
 const g=['#6b5638','#8a7350','#a08860','#b19a6e','#bca678','#c5af84'];g.forEach((c,i)=>{const s=[1,2,2,3,4,5][i],o=[0,1,3,5,8,12][i];r(m-o-s,py0,s,py1-py0,c);r(m+o,py0,s,py1-py0,c)});r(m-1,py0,2,py1-py0,'#2c1f14');for(let i=0;i<34;i++)for(let y=py0+(i%2);y<py1;y+=2)if(i>16||(i+y)%4){if(i>12){r(m-1-i,y,1,1,i<22?'#b9a378':'#c4ae82');r(m+i,y,1,1,i<22?'#b9a378':'#c4ae82')}}for(let y=py0+14;y<py1-10;y+=26){r(m-1,y,2,9,'#d8c79d');r(m-1,y+4,2,1,'#8e7651')}  // gutter: a soft binding shadow and the sewn thread
 const cap=(X,Y,sx,sy)=>{for(let i=0;i<9;i++){const L=9-i;r(sx>0?X:X-L+1,Y+sy*i,L,1,'#8f7445');r(sx>0?X+L:X-L,Y+sy*i,1,1,'#050607')}r(sx>0?X:X-8,sy>0?Y:Y,9,1,sy>0?'#d8b46c':'#5e4a2c');r(X,sy>0?Y:Y-8,1,9,sx>0?'#b59658':'#5e4a2c');r(sx>0?X+2:X-3,sy>0?Y+2:Y-3,2,2,'#e6c986');r(sx>0?X+3:X-2,sy>0?Y+3:Y-2,1,1,'#5e4a2c')};
 cap(0,0,1,1);cap(w-1,0,-1,1);cap(0,h-1,1,-1);cap(w-1,h-1,-1,-1);
 const rb=m+5;r(rb,0,5,h-1,'#6e1f16');r(rb,0,1,h-1,'#a53a2a');r(rb+4,0,1,h-1,'#4a130d');r(rb+5,py0,1,py1-py0,'#a08860');for(let y=2;y<h;y+=3)r(rb+2,y,1,1,'#7f281c');r(rb,h-1,1,1,'#050607');r(rb+2,h-2,1,2,'#2c170f');
 return{px0:px0*2,px1:px1*2,py0:py0*2,py1:py1*2,mid:m*2}}

const GTABS=[['rewards','Depths and Rewards'],['moves','Advancing and Retreating'],['records','Strategy and Records']];
let gtab='rewards',cmpA=1,cmpB=20,cstat='xp';
/* the retreat and advance lines (src/data/danger.js RISKS, HOLDER.linePm 700): percent of a hero's Health */
const LINES={careful:{adv:65,ret:45,advT:45.5,retT:31.5,die:'None'},steady:{adv:45,ret:25,advT:31.5,retT:17.5,die:'None'},bold:{adv:30,ret:7,advT:21,retT:7,die:'Possible'}};
const gh=(t,s)=>el('div','gh2',`<span>${t}</span>${s?`<small>${s}</small>`:''}`),gp=t=>el('p',null,t),gr=(l,v,c)=>el('div','grow2'+(c?' '+c:''),`<span>${l}</span><i></i><b>${v}</b>`);
function riskTable(){const t=el('div','rt num');t.append(el('span','h',''),...Object.keys(RISK).map(k=>el('span','h'+(k===risk?' on':''),RISK[k].n)));
 for(const [l,k,p] of [['Advances Above','adv',1],['Tank Advances Above','advT',1],['Retreats Below','ret',1],['Tank Retreats Below','retT',1],['Death Risk','die',0]])t.append(el('span','l',l),...Object.keys(RISK).map(r=>el('span',(r===risk?'on':'')+(k==='die'&&r==='bold'?' die':''),LINES[r][k]+(p?'%':''))));return t}
/* each Risk's Health bar: under the retreat line, holding, and healthy enough to advance */
function lineBars(W){const box=el('div','lbs');for(const k of Object.keys(RISK)){const l=LINES[k],lw=62,w=Math.floor((W-lw)/2),c=el('canvas','dbar'),x=c.getContext('2d'),paper=HK.onPaper,P=(q,X,Y,A,B)=>{x.fillStyle=q;x.fillRect(X,Y,A,B)};c.width=w;c.height=11;c.style.width=w*2+'px';c.style.height='22px';c.style.margin='0';
  const at=p=>Math.round((w-2)*p/100)+1,a=at(l.ret),b=at(l.adv);P(paper?'#3a2a1c':'#050607',0,0,w,11);for(const [f,t,m,h] of [[1,a,'#7c2418','#a53a2a'],[a,b,'#8a6a2c','#b59658'],[b,w-1,'#4a5e34','#6f8a4e']]){P(m,f,1,t-f,9);P(h,f,1,t-f,2)}P('#efe6cf',a,0,1,11);P('#efe6cf',b,0,1,11);
  const r=el('div','lb'+(k===risk?' on':''));r.style.gridTemplateColumns=lw+'px auto';r.append(el('b',null,RISK[k].n),c);const n=el('div','ln');for(const p of [l.ret,l.adv]){const s=el('span',null,p+'%');s.style.left=lw+at(p)*2+'px';n.appendChild(s)}r.appendChild(n);box.appendChild(r)}
 box.appendChild(el('div','lk','<span><i style="background:#a53a2a"></i>Retreat</span><span><i style="background:#b59658"></i>Hold Depth</span><span><i style="background:#6f8a4e"></i>Advance</span>'));return box}
/* one column a Depth for the reward being read, the two compared Depths lit */
function curve(g,wpx){const n=DEPTHS,cw=Math.floor(wpx/2/n),w=cw*n,H=46,c=el('canvas','dbar'),paper=HK.onPaper,x=c.getContext('2d');c.width=w;c.height=H+1;c.style.width=w*2+'px';c.style.height=(H+1)*2+'px';const v=Array.from({length:n},(_,i)=>dval(g,cstat,i+1)),m=Math.max(...v);const P=(k,X,Y,A,B)=>{x.fillStyle=k;x.fillRect(X,Y,A,B)};
 v.forEach((q,i)=>{const h=Math.max(2,Math.round(q/m*(H-2))),on=i+1===cmpA||i+1===cmpB,X=i*cw,Y=H-h;P(paper?'#3a2a1c':'#050607',X,Y-1,cw-1,h+1);P(on?(paper?'#8a2a1e':'#b24e1e'):(paper?'#a48b61':'#33302b'),X+1,Y,cw-3,h);P(on?(paper?'#c65a40':'#ffd994'):(paper?'#c4ae82':'#5e4a2c'),X+1,Y,cw-3,1)});P(paper?'#3a2a1c':'#5e4a2c',0,H,w,1);
 let cur=1;c.addEventListener('mousemove',e=>{cur=Math.max(1,Math.min(n,1+Math.floor((e.clientX-c.getBoundingClientRect().left)/2/cw)));const t=document.getElementById('tip');if(t.style.display!=='none')t.innerHTML=depthTip(g,cur)},true);HK.hover(c,()=>depthTip(g,cur));return c}
function compare(g,W){const box=el('div','cmp'),draw=()=>{box.innerHTML='';for(const k of ['A','B']){const v=k==='A'?cmpA:cmpB,r=el('div','cmpr');r.append(el('b',null,'Depth '+v+'/20'));
   r.append(depthBarLive(W,{start:v,sel:v,paper:!!HK.onPaper,pick:d=>{if(k==='A')cmpA=d;else cmpB=d;draw()},tip:d=>depthTip(g,d)}));box.appendChild(r)}
  const t=el('div','ct num');t.append(el('span','h',''),el('span','h','Depth '+cmpA),el('span','h','Depth '+cmpB),el('span','h','Change'));
  for(const [l,k] of DROWS){const a=dval(g,k,cmpA),b=dval(g,k,cmpB),c=Math.round((b/a-1)*100),s=k===cstat?' cs':'';for(const e of [el('span','l'+s,l),el('span',s,X(a)),el('span',s,X(b)),el('span',(c>0?'up':c<0?'dn':'')+s,(c>0?'+':c<0?'−':'')+Math.abs(c)+'%')]){e.onclick=()=>{cstat=k;draw()};t.appendChild(e)}}box.appendChild(t);
  box.append(gh(DROWS.find(r=>r[1]===cstat)[0]+' by Depth','Select a row above'),curve(g,W));};draw();return box}
function guideBlocks(g,cw){const L=el('div','gcol'),R=el('div','gcol'),W=Math.floor(cw/2)*2,r=rec(g),D=DEPTH_DATA[g.id],start=r?D.from[r.last-1]:1;
 if(gtab==='rewards'){
  L.append(gh('Hunting Depth',g.n),gp('Every hunting ground has 20 Depths. As your party ventures deeper, monsters become stronger and rewards increase.'));
  const slot=el('div','gscene');slot.style.height='128px';L.appendChild(slot);const draw=sp=>slot.replaceChildren(depthScene(W,{ground:g.id,left:LEFT(),short:true,sprite:sp,pay:[1,10,20].map(d=>dval(g,'loot',d))}));draw(null);featured(g).then(draw).catch(()=>{});
  L.append(dtable(g,W,LEFT(),DROWS),el('p','fine','Compared with Depth 1, for a party of four. Rare Chance covers Rare and Very Rare equipment.'));
  R.append(gh('Compare Depths','Select a Depth on each bar'),compare(g,W));
 }else if(gtab==='moves'){
  L.append(gh('Automatic Advancement'),gp('Your party advances after two fights in a row in which every hero stays above the advance line. Each further advance covers more Depth until the party retreats.'),
   gh('Retreat'),gp('When a hero drops below the retreat line, the party leaves the fight and moves back 2–3 Depths. The next 10 fights do not count toward advancing.'),
   gh('Returning to a Hunting Ground'),gp('The next hunt starts a few Depths shallower than the last one ended. A hero new to the ground starts the party at Depth 1.'));
  R.append(gh('Hunting Risk','Lowest Health in a fight'),lineBars(W),riskTable(),gp('<b>Careful</b> retreats early and holds shallower Depths. <b>Steady</b> holds deeper with no risk of death. <b>Bold</b> fights on past the point where the others retreat.'),
   gp('A death on Bold moves the party back 10 or more Depths, and the hunt continues on Steady.'));
 }else{
  L.append(gh('Underleveled Heroes'),gp('A lower Level alone does not weaken a hero. Below the Recommended Level, a hero whose gear and skills are far behind the ground deals less damage and heals less.'),gp('The bonus XP and gold a ground pays its first Levels fades over the 10 Levels below it.'),
   gh('Hunting Strategy'),gp('<b>Lowest Health decides.</b> One weak hero holds the whole party at a shallower Depth. Improve that hero’s armor, food or healing first.'),
   gp('<b>Depth can beat Level.</b> A party hunting deep within a familiar hunting ground can earn more than one struggling at the entrance of a harder one.'));
  R.append(gh('Hunting Records',g.n));
  if(!r)R.append(gr('First Hunt Starts At','Depth 1/20'),el('p','fine','Records appear after the first hunt here.'));
  else{R.append(gr('Last Depth',r.last+'/20'));if(recMode==='full')R.append(gr('Deepest Reached',r.deep+'/20'),gr('Average Depth',r.avg+'/20'));R.append(gr('Next Start',start+'/20'));if(r.xp)R.append(gr('Best XP/h',fmt(r.xp)));if(r.gp)R.append(gr('Best Profit/h',fmt(r.gp)+' gp'));
   if(recMode==='full'&&r.log){R.append(gh('Recent Hunts'));const t=el('div','ct log num');t.append(...['Risk','Ended At','XP/h','Profit/h'].map((h,i)=>el('span','h'+(i?'':' l'),h)));for(const [k,d,x,p] of r.log)t.append(el('span','l',RISK[k].n),el('span',null,d+'/20'),el('span',null,fmt(x)),el('span',null,fmt(p)+' gp'));R.append(t)}}
 }return [L,R]}
