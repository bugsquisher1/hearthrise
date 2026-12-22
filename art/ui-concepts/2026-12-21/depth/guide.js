/* The Hunting Depth guide: concept only, nothing here is loaded by the game.
   guideBlocks(g, w, h) builds one spread as [left, right]; the Hunts window lays it on an open book over the ground list and the map.
   drawSpread is the Book prototype's open book (book/index.html drawBook) without its index margin. */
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

const GTABS=[['rewards','Depth & Rewards'],['moves','Progression & Risk'],['records','Strategy & Records']];
let gtab='rewards',cmpA=1,cmpB=20,cstat='xp';
/* the retreat and advance lines (src/data/danger.js RISKS, HOLDER.linePm 700): percent of a hero's Health */
const LINES={careful:{adv:65,ret:45,advT:45.5,retT:31.5,die:'None'},steady:{adv:45,ret:25,advT:31.5,retT:17.5,die:'None'},bold:{adv:30,ret:7,advT:21,retT:7,die:'Possible'}};
const gh=(t,s)=>el('div','gh2',`<span>${t}</span>${s?`<small>${s}</small>`:''}`),gp=t=>el('p',null,t),gr=(l,v,c)=>el('div','grow2'+(c?' '+c:''),`<span>${l}</span><i></i><b>${v}</b>`);
function riskTable(){const t=el('div','rt num');t.append(el('span','h',''),...Object.keys(RISK).map(k=>el('span','h'+(k===risk?' on':''),RISK[k].n)));
 for(const [l,k,p] of [['Tank Advances Above','advT',1],['Tank Retreats Below','retT',1],['Death Risk','die',0]])t.append(el('span','l',l),...Object.keys(RISK).map(r=>el('span',(r===risk?'on':'')+(k==='die'&&r==='bold'?' die':''),LINES[r][k]+(p?'%':''))));return t}
/* each Risk's Health bar: under the retreat line, holding, and healthy enough to advance */
function lineBars(W){const box=el('div','lbs');for(const k of Object.keys(RISK)){const l=LINES[k],lw=62,w=Math.floor((W-lw)/2),c=el('canvas','dbar'),x=c.getContext('2d'),paper=HK.onPaper,P=(q,X,Y,A,B)=>{x.fillStyle=q;x.fillRect(X,Y,A,B)};c.width=w;c.height=11;c.style.width=w*2+'px';c.style.height='22px';c.style.margin='0';
  const at=p=>Math.round((w-2)*p/100)+1,a=at(l.ret),b=at(l.adv);P(paper?'#3a2a1c':'#050607',0,0,w,11);for(const [f,t,m,h] of [[1,a,'#7c2418','#a53a2a'],[a,b,'#8a6a2c','#b59658'],[b,w-1,'#4a5e34','#6f8a4e']]){P(m,f,1,t-f,9);P(h,f,1,t-f,2)}P('#efe6cf',a,0,1,11);P('#efe6cf',b,0,1,11);
  const r=el('div','lb'+(k===risk?' on':''));r.style.gridTemplateColumns=lw+'px auto';r.append(el('b',null,RISK[k].n),c);const n=el('div','ln');for(const p of [l.ret,l.adv]){const s=el('span',null,p+'%');s.style.left=lw+at(p)*2+'px';n.appendChild(s)}r.appendChild(n);box.appendChild(r)}
 box.appendChild(el('div','lk','<span><i style="background:#a53a2a"></i>Retreat</span><span><i style="background:#b59658"></i>Hold Depth</span><span><i style="background:#6f8a4e"></i>Advance</span>'));return box}
/* red where the enemies grow, green where the rewards do, and the other way about for a shallower Depth */
const good=(k,d)=>d===0?'':(k==='pack')===(d>0)?'bad':'good';
/* one column a Depth for the row being read: both compared Depths lit and labeled, any column by hover, a click moves the nearer of the two */
function curve(g,wpx,move,ph){const n=DEPTHS,cw=Math.floor(wpx/2/n),w=cw*n,H=Math.max(44,Math.min(170,Math.floor((ph-($('stage').classList.contains('big')?510:450))/2))),T=9,c=el('canvas','dbar'),x=c.getContext('2d');c.width=w;c.height=H+T+1;c.style.width=w*2+'px';c.style.height=(H+T+1)*2+'px';c.style.margin='0';c.style.cursor='pointer';const v=Array.from({length:n},(_,i)=>dval(g,cstat,i+1)),m=Math.max(...v);const P=(k,X,Y,A,B)=>{x.fillStyle=k;x.fillRect(X,Y,A,B)},box=el('div','curve');box.style.width=w*2+'px';
 const hue=cstat==='pack'?['#8a2a1e','#c65a40']:['#3f5a26','#6f8f42'];let cur=0;
 const draw=()=>{x.clearRect(0,0,w,H+T+1);v.forEach((q,i)=>{const h=Math.max(2,Math.round(q/m*(H-2))),d=i+1,on=d===cmpA||d===cmpB,X=i*cw,Y=T+H-h;P('#3a2a1c',X,Y-1,cw-1,h+1);P(on?hue[0]:d===cur?'#7d6238':'#a48b61',X+1,Y,cw-3,h);P(on?hue[1]:'#c4ae82',X+1,Y,cw-3,1)});P('#3a2a1c',0,T+H,w,1)};draw();box.appendChild(c);
 const tag=(d,cl)=>{const h=Math.max(2,Math.round(v[d-1]/m*(H-2))),e=el('span','cv '+cl,X(v[d-1]));e.style.left=(d-.5)*cw*2-1+'px';e.style.top=(T+H-h-1)*2-17+'px';box.appendChild(e);if(d>n-2)e.style.transform='translateX(-70%)';if(d<3)e.style.transform='translateX(-25%)';return e};
 const a=tag(cmpA,''),b=cmpB===cmpA?a:tag(cmpB,'');if(Math.abs(cmpA-cmpB)*cw*2<40&&a!==b){const [l,r]=cmpA<cmpB?[a,b]:[b,a];l.style.transform='translateX(-88%)';r.style.transform='translateX(-12%)'}
 const ax=el('div','cax');for(const d of [...new Set([1,5,10,15,20,cmpA,cmpB])]){const on=d===cmpA||d===cmpB;if(!on&&[cmpA,cmpB].some(q=>Math.abs(q-d)<2))continue;const e=el('span',on?'on':'',d);e.style.left=(d-.5)*cw*2-1+'px';ax.appendChild(e)}box.appendChild(ax);
 const at=e=>Math.max(1,Math.min(n,1+Math.floor((e.clientX-c.getBoundingClientRect().left)/2/cw))),tip=()=>HK.tipHtml({name:'Depth '+cur+'/20',sub:DROWS.find(r=>r[1]===cstat)[0]},HK.tr('Compared with Depth 1',X(v[cur-1]))+HK.tr('Compared with Depth '+cmpA,X(v[cur-1]/v[cmpA-1])));
 c.addEventListener('mousemove',e=>{const k=at(e);if(k===cur)return;cur=k;draw();const t=document.getElementById('tip');if(t.style.display!=='none')t.innerHTML=tip()},true);c.addEventListener('mouseenter',e=>{cur=at(e)},true);c.addEventListener('mouseleave',()=>{cur=0;draw()});HK.hover(c,tip);
 c.onclick=e=>{const d=at(e);document.getElementById('tip').style.display='none';if(Math.abs(d-cmpA)<Math.abs(d-cmpB))cmpA=d;else cmpB=d;move()};return box}
function compare(g,W,ph){const box=el('div','cmp'),draw=()=>{box.innerHTML='';for(const k of ['A','B']){const v=k==='A'?cmpA:cmpB,r=el('div','cmpr');r.append(el('b',null,'Depth '+v+'/20'));
   r.append(depthBarLive(W,{start:v,sel:v,paper:true,pick:d=>{if(k==='A')cmpA=d;else cmpB=d;draw()},tip:d=>depthTip(g,d)}));box.appendChild(r)}
  const t=el('div','ct num');t.append(el('span','h',''),el('span','h','Depth '+cmpA),el('span','h','Depth '+cmpB),el('span','h','Change'));
  for(const [l,k] of DROWS){const a=dval(g,k,cmpA),b=dval(g,k,cmpB),c=Math.round((b/a-1)*100),s=k===cstat?' cs':'';for(const e of [el('span','l'+s,l),el('span',s,X(a)),el('span',s,X(b)),el('span',good(k,c)+s,(c>0?'+':c<0?'−':'')+Math.abs(c)+'%')]){e.onclick=()=>{cstat=k;draw()};t.appendChild(e)}}box.appendChild(t);
  box.append(gh(DROWS.find(r=>r[1]===cstat)[0]+' by Depth','Select a row above'),curve(g,W,draw,ph));};draw();return box}
/* where the party lands from a few Depths of this ground, read from the game's own steps (depth-data.js back, dead, from) */
const span=(a)=>a[0]===a[1]?String(a[0]):a[0]+'–'+a[1];
function landTable(g){const D=DEPTH_DATA[g.id],t=el('div','ct lt num');t.append(...['From','Retreat','Bold Death','Next Hunt'].map((h,i)=>el('span','h'+(i?'':' l'),h)));
 for(const d of [5,10,15,20])t.append(el('span','l','Depth '+d),el('span',null,span(D.back[d-1])),el('span','bad',span(D.dead[d-1])),el('span',null,D.from[d-1]));return t}
/* one hunt a row. The best XP/h, Profit/h and Depth are marked among the hunts that qualify: 10 minutes or longer */
const DUR=m=>m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+String(m%60).padStart(2,'0')+'m':'');
function huntLog(log){const t=el('div','ct log num'),ok=log.filter(r=>r[1]>=10),mx=i=>Math.max(...ok.map(r=>r[i]));t.append(...['Risk','Duration','Final Depth','Deepest Depth','XP/h','Profit/h'].map((h,i)=>el('span','h'+(i?'':' l'),h.replace(' ','<br>'))));
 for(const r of log){const q=r[1]>=10,c=(v,i,s)=>el('span',(q?'':'off')+(q&&i&&r[i]===mx(i)?' top':''),s==null?v:s);t.append(el('span','l'+(q?'':' off'),RISK[r[0]].n),c(DUR(r[1])),c(r[2]),c(r[3],3),q?c(fmt(r[4]),4):el('span','off','–'),q?c(fmt(r[5]),5):el('span','off','–'))}return t}
/* the example ground for a hero under its first Level: this one, or Bellstone Cut where the ground starts too low to show it */
const UND=g=>{const a=DEPTH_DATA[g.id];return a.kit>=1500?g:gById('bellstone_cut')};
function underTable(g){const D=DEPTH_DATA[g.id],t=el('div','ct lt num');t.append(...['Hero Level','Bonus XP','Bonus Gold'].map((h,i)=>el('span','h'+(i?'':' l'),h)));t.style.gridTemplateColumns='1.4fr 1fr 1fr';
 for(const n of [0,5,10])t.append(el('span','l','Level '+(D.entry-n)),...['xp','gold'].map(k=>el('span',D.under[k][n]?'good':'',D.under[k][n]?'+'+D.under[k][n]+'%':'None')));return t}
/* src/data/danger.js POWER: 5 Levels short free, then 40 steps of 0.35% each, never over 14 steps a Level under the ground */
function underText(g){const D=DEPTH_DATA[g.id],ok=Math.ceil(D.kit/100-5),low=ok-3,st=Math.min(5*14,Math.round((D.kit/100-5-low)*40)),pc=Math.round((1-Math.pow(1.0035,-st))*100);
 return 'Example: a Level '+(D.entry-5)+' hero in '+g.n+' (Level '+D.band[0]+'–'+D.band[1]+') loses no strength if equipment and combat skills average Level '+ok+'. At an average of '+low+', damage and healing are '+pc+'% lower.'}
const boldWarn=()=>el('div','dwarn','<b>Death on Bold</b><p>Your party falls back about 10 Depths or more, often to Depth 1, and switches to Steady for the rest of the hunt.</p>');
function guideBlocks(g,cw,ph){const L=el('div','gcol'),R=el('div','gcol'),W=Math.floor(cw/2)*2,r=rec(g),D=DEPTH_DATA[g.id],start=r?D.from[r.last-1]:1;
 if(gtab==='rewards'){
  L.append(gh('Hunting Depth',g.n),gp('Every hunting ground has 20 Depths. Deeper monsters are stronger and give greater rewards.'));
  const big=$('stage').classList.contains('big'),H=Math.max(72,Math.min(big?230:120,Math.floor((ph-(ph>650?345:260))/2))),slot=el('div','gscene');slot.style.height=H*2+'px';L.appendChild(slot);const draw=sp=>{const k=big?3:2,c=depthScene(Math.floor(W/k)*2,{ground:g.id,left:LEFT()*2/k,h:Math.floor(H*2/k),sprite:sp,pay:[1,10,20].map(d=>dval(g,'loot',d))});c.style.width=c.width*k+'px';c.style.height=c.height*k+'px';slot.replaceChildren(c)};draw(null);featured(g).then(draw).catch(()=>{});
  L.append(dtable(g,W,LEFT(),DROWS),el('p','fine','For '+partyWords()+'. Depth 1 is 1.00×. Rare Chance covers Rare and Very Rare equipment.'));
  R.append(gh('Compare Depths','Preview Only'),compare(g,W,ph));
 }else if(gtab==='moves'){
  L.append(gh('Advancing'),gp('Your party advances after two consecutive fights in which every hero remains above their advancement threshold. Continued success makes each advance longer, up to several Depths at a time.'),
   gh('Retreating'),gp('If a hero’s Health falls below their retreat threshold, your party withdraws from combat and falls back, usually 2–3 Depths. Your party must complete another 10 fights before it can begin progressing again.'),
   gh('Returning to a Hunting Ground'),gp('Your party resumes hunting a few Depths shallower than your previous hunt ended. Bringing a hero who has never hunted here resets your Starting Depth to 1.'),
   gh('Resulting Depth',g.n),landTable(g));
  R.append(gh('Hunting Risk','Lowest Health in a Fight'),lineBars(W),riskTable());
  const ds=el('div','rds');for(const [k,t] of [['careful','Prioritizes survival and retreats early.'],['steady','Balances progression and safety. Heroes cannot die.'],['bold','Pushes deeper at the risk of death.']])ds.append(el('b',k===risk?'on':'',RISK[k].n),el('span',null,t));R.append(ds);
  if(risk==='bold')R.append(boldWarn());
 }else{
  L.append(gh('Strengthen Your Weakest Hero'),gp('A single struggling hero can prevent your entire party from advancing. Improve their equipment, supplies or healing to help your party reach greater Depths.'),
   gh('Choose Your Hunting Ground Wisely'),gp('Hunting deeper in a familiar area can yield more XP and gold per hour than struggling in a higher-level hunting ground.'));
  const u=UND(g);L.append(gh('Hunting Above Your Level'),gr('Low Level','No combat penalty'),gr('Weak Equipment or Skills','Less damage and healing'),gp(underText(u)),
   gp('Heroes near a ground’s lowest Level earn bonus XP and gold. Below it, the bonus shrinks:'),underTable(u));
  R.append(gh('Hunting Records',(SC().heroes[0].n)+(SC().heroes.length>1?' · Party Hunts':' · Solo Hunts')));
  if(!r)R.append(gr('Starting Depth','1/20'),el('p','fine','No hunts recorded here yet.'));
  else{const q=el('div','g2 num'),full=recMode==='full',c=(l,v)=>v&&q.appendChild(gr(l,v));c('Last Hunt',r.last+'/20');c('Best XP/h',r.xp&&fmt(r.xp));c('Personal Best',full&&r.deep+'/20');c('Best Profit/h',r.gp&&fmt(r.gp)+' gp');c('Starting Depth',start+'/20');c('Average Depth',full&&r.avg+'/20');R.append(q);
   if(full&&r.log)R.append(gh('Recent Hunts','Best Results Marked'),huntLog(r.log))}
  R.append(gh('Qualifying Hunts'),gp('Hunts of 10 minutes or longer count. XP/h and Profit/h are this hero’s own, over the full hunt, without event bonus XP. Solo and party hunts are recorded separately.'),
   gh('Find Your Ideal Risk'),gp('Compare your recent hunts to discover which risk setting produces the best results for your party.'));
 }return [L,R]}
