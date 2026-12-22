/* Training: gold for skill XP while a hero is not hunting. Rates and fees are src/data/training.js, XP to the next Level src/core/xp.js.
   No time limit (owner, 2026-12-21): built and staged on claude/project-thread-13w51h, not live. Live still stops at 12 hours. */
(()=>{const RATE={melee:36000,ranged:36000,magic:36000,defense:5400},NAME={melee:'Melee',ranged:'Ranged',magic:'Magic',defense:'Defense'},GEAR={melee:'sword',ranged:'bow',magic:'wand',defense:'shield'},GN={melee:'Training Sword',ranged:'Training Bow',magic:'Training Wand',defense:'Training Shield'};
const LV={melee:[24,.38,141212],ranged:[10,.12,32727],magic:[10,.5,32727],defense:[22,.7,122416]},fee=l=>300+100*l,PRICE={12:250000,24:450000};
const T={skill:Q.get('skill')||'melee',place:'yard',held:{melee:{12:1,24:0}},buying:0,run:0};
const hm=h=>{const m=Math.round(h*60),a=Math.floor(m/60),b=m%60;return a>=24?Math.floor(a/24)+'d'+(a%24?' '+a%24+'h':''):(a?a+'h':'')+(a&&b?' ':'')+(b||!a?b+'m':'')};
/* XP from a combat skill's level to the next, levels 10 to 60: src/core/xp.js skillXpForLevel */
const STEP=[32727,38473,44571,51006,57768,64844,72225,79901,87864,96104,104615,113388,122416,131693,141212,150967,160952,171161,181588,192228,203076,214128,225377,236821,248453,260271,272268,284443,296790,309306,321987,334830,347830,360986,374293,387748,401348,415091,428972,442991,457142,471425,485836,500373,515033,529814,544714,559730,574860,590102,605454],WEEK=168;
/* the hours a purse pays for, each at the fee of the level it starts on; the server looks a week ahead */
const covers=(l,part,xp,purse)=>{let h=0,have=part*STEP[l-10];while(h<WEEK&&purse>=fee(l)){purse-=fee(l);have+=xp;h++;while(l<60&&have>=STEP[l-10])have-=STEP[l++-10]}return h},lasts=h=>h>=WEEK?'More than 7d':hm(h);
const WHYS={hunting:'Aldric is hunting. Training is available in town.',working:'Aldric is working. Stop the job to train now.',party:'Training is not available in a party.',short:'Need 860 More gp. The first hour costs 2,700 gp.',locked:'Requires Level 10.',closed:'The Training Yard is closed.',busy:'Brannoc is using the Home Dummy.'};
/* the tally stick from this level to the next: burnt as far as the skill has come, alight while the hero trains, lined with brass as far as the gold reaches */
function stick(w,cover,done,mark,run){const c=el('canvas');c.width=w;c.height=17;c.style.width=w*2+'px';c.style.height='34px';const paint=now=>{const x=c.getContext('2d'),r=(X,Y,A,B,k)=>{x.fillStyle=k;x.fillRect(X,Y,A,B)},R=rng(9),u=(w-10)/12;x.clearRect(0,0,w,17);
 r(1,2,w-2,13,'#050607');r(0,4,w,9,'#050607');r(2,3,w-4,11,'#5d4126');r(1,5,w-2,7,'#5d4126');r(2,3,w-4,2,'#7a5733');r(2,12,w-4,2,'#3c2917');
 for(let i=0;i<w*1.1;i++)r(3+Math.floor(R()*(w-8)),5+Math.floor(R()*7),2+Math.floor(R()*7),1,R()<.5?'#523820':'#694a2b');
 const cx=5+Math.round(u*cover),dx=5+Math.round(u*done);
 for(let i=0;i<12;i++){const X=5+Math.round(u*i),B=5+Math.round(u*(i+1)),lit=i<cover;if(i)for(let y=3;y<9;y++){const s=Math.max(0,Math.floor((9-y)/3));r(X-s,y,s*2+1,1,'#1a100a');r(X+s,y,1,1,'#8a6440')}
  if(lit)r(X+3,10,Math.max(1,Math.min(B,cx)-X-5),2,'#c79a4a'),r(X+3,11,Math.max(1,Math.min(B,cx)-X-5),1,'#8a5f28')}
 if(done){for(let X=5;X<dx;X++){const k=dx-X;r(X,9,1,3,!run?(X*7%5<2?'#a8552a':'#7c3a1c'):k<4?'#ffd994':(X*7+Math.floor(now/240))%5<2?'#f0a04a':'#c8662e');if((X*13)%7<3)r(X,8,1,1,'#3a1408')}if(run){const f=Math.floor(now/140)%3;r(dx-1,5-f%2,2,5,'#f0a04a');r(dx,3+f%2,1,4,'#ffd994')}}
 if(mark!=null&&mark<=12){const X=5+Math.round(u*mark);r(X-2,1,5,15,'#050607');r(X-1,1,3,14,'#d8b46c');r(X,2,1,12,'#ffe9b8')}};paint(0);if(run)TOWN.tick.push(paint);return c}
function draw(){const s=ST.t,sk=T.skill,L=LV[sk],run=s==='running'||T.run,active=s==='item'||(s==='running'&&sk==='melee'),mult=active?2:1,xp=RATE[sk]*mult,home=T.place==='home',f=home?0:fee(L[0]);
 const purse=s==='short'?1840:s==='gold'?5900:612400,cover=home?WEEK:covers(L[0],L[1],xp,purse),need=L[2]*(1-L[1])/xp,el0=run?3.4:0,left=cover+(run?.6:0),reach=Math.min(1,L[1]+left*xp/L[2]);
 const w=640,x=W-w-Math.round(W<=1500?W*.03:W*.08);YARD.view(x);YARD.fight={skill:sk,on:run&&s!=='locked'};
 const nm=el('div','nm','Aldric');$('names').appendChild(nm);TOWN.tick.push(()=>{if(YARD.pos){nm.style.left=YARD.pos[0]+'px';nm.style.top=YARD.pos[1]+'px'}});
 const o=win('Training',w,Math.min(H-40,run?590:s.startsWith('ended')?608:578),x),b=o.body,lock=run||s==='locked'||s==='closed';b.style.padding='2px 6px 0';
 if(s==='ended')put(b,row('Last Training Session','Melee 19h, Out of Gold','gold'),el('div','gap'));
 const pl=el('div','plaques');for(const k in NAME){const q=el('button','plaque hk-panel'+(k===sk?' sel':''),`<img class="nopip" src="${item('training_'+GEAR[k]+'_12h')}" alt=""><span><b>${NAME[k]}</b>Level ${LV[k][0]}</span>`);q.type='button';q.disabled=run;q.onclick=()=>{T.skill=k;if(T.place==='home'&&k!=='defense')T.place='yard';draw_()};HK.hover(q,()=>TIP(NAME[k],({melee:'Used with swords, clubs and hatchets.',ranged:'Used with bows and crossbows.',magic:'Used with wands, spellbooks and staves.',defense:'Monsters miss more often. Trains at 15% of the rate of other skills.'})[k],item('training_'+GEAR[k]+'_12h'),'Level '+LV[k][0]));pl.appendChild(q)}
 b.append(HK.sec('Skill'),el('div','g4'),pl,el('div','gap'));
 const owned=sk==='defense'||s==='home',pc=el('div','plaques');const place=(k,n,sub,off,tip)=>{const q=el('button','plaque place hk-panel'+(T.place===k?' sel':''),`<span><b>${n}</b>${sub}</span>`);q.type='button';q.disabled=run||off;q.onclick=()=>{T.place=k;draw_()};HK.hover(q,()=>TIP(n,tip));if(off)q.style.opacity=.72;return q};
 pc.append(place('yard','Training Yard',s==='closed'?'Closed':fmt(fee(L[0]))+' gp/h',false,'Available from Level 10. The fee increases with skill level and is charged at the start of each hour.'),place('home','Home Dummy',s==='busy'?'In Use: Brannoc':owned?'Free':`${NAME[sk]} Not Unlocked`,!owned,owned?'No hourly fee. Trains one hero at a time.':'Unlocked in the House, one skill at a time. Requires the Homestead.'));
 b.append(HK.sec('Location'),el('div','g4'),pc,el('div','gap'));
 b.appendChild(HK.sec(run?'Current Training Session':'Training Session (No Time Limit)'));const sw=el('div','stick'),aw=280;sw.appendChild(stick(aw,reach*12,L[1]*12,reach<1&&cover?reach*12:null,run));const at=h=>(5+(aw-10)*h)*2;
 const lab=(cls,h,t,al)=>{const q=el('span',cls,t);q.style.left=at(h)+'px';q.style.transform=al==='r'?'translateX(-100%)':al==='l'?'none':'translateX(-50%)';sw.appendChild(q)};
 lab('up',L[1],`<b>${Math.round(L[1]*100)}%</b>`);if(reach<1&&cover)lab('up',reach,'Gold Runs Out',reach>.88?'r':'');lab('dn',0,`${NAME[sk]} ${L[0]}`,'l');lab('dn',1,`${NAME[sk]} ${L[0]+1}`,'r');b.appendChild(sw);
 const g=el('div','two rows');const nx=row('Next Level',`${NAME[sk]} ${L[0]+1} in ${hm(need)}`);
 if(run)g.append(row('Time Trained',hm(el0)),row('Gold Spent',home?'None':fmt(f*4)+' gp'),row('XP/h',fmt(xp),active?'gold':''),row('Fee',home?'Free':fmt(f)+' gp/h'),nx,home?row('Ends','When Stopped'):row('Gold Runs Out In',lasts(left),cover<12?'warn':''));
 else g.append(row('XP/h',fmt(xp),active?'gold':''),row('Fee',home?'Free':fmt(f)+' gp/h'),nx,home?row('Ends','When Stopped'):row('Gold Runs Out In',cover?lasts(cover):'\u2014',cover<12?'warn':''));
 put(b,g,el('div','gap'));b.appendChild(HK.sec(`Training Items (Bought Today: ${s==='limit'?10:T.today||0} / 10)`));
 const size=T.size||12,ge=el('div','gear'),id=h=>'training_'+GEAR[sk]+'_'+h+'h',has=T.held[sk]&&T.held[sk][size];
 const sl=HK.slot({icon:item(id(size)),px:1,rarity:active?'legendary':'',tip:()=>TIP(GN[sk],`+100% ${NAME[sk]} XP for ${size} hours of training. Counts down only while training ${NAME[sk]}.`,item(id(size)),size+'h')});ge.appendChild(sl);
 const info=el('div','g');if(active)info.innerHTML=`<b>${GN[sk]} Active</b>+100% ${NAME[sk]} XP, 8h 36m left`;else info.innerHTML=T.buying?`<b>${GN[sk]} (${size}h)</b>Buy for ${fmt(PRICE[size])} gp?`:`<b>${GN[sk]}</b>+100% ${NAME[sk]} XP for ${size}h<br>Owned: ${has?1:0}`;ge.appendChild(info);
 if(!active){ge.appendChild(pick(size,[[12,'12h','250,000 gp'],[24,'24h','450,000 gp']],v=>{T.size=v;T.buying=0;draw_()},{label:'Duration',up:1}));
  if(has)ge.appendChild(btn('Use',()=>{T.held[sk][size]=0;ST.t='item';draw_()},{off:lock}));else if(T.buying)ge.append(btn('Buy',()=>{T.buying=0;(T.held[sk]=T.held[sk]||{})[size]=1;T.today=(T.today||0)+1;draw_()},{sel:1}),btn('Cancel',()=>{T.buying=0;draw_()}));
  else ge.appendChild(btn(`Buy for ${fmt(PRICE[size])} gp`,()=>{T.buying=1;draw_()},{off:purse<PRICE[size]||s==='limit'}))}
 b.appendChild(ge);
 const sub=s==='limit'?'Daily limit reached. Resets in 4h 12m.':!active&&!has&&purse<PRICE[size]?`Need ${fmt(PRICE[size]-purse)} More gp`:'';if(sub)b.appendChild(el('p','why',sub));
 b.appendChild(el('div','grow'));const ft=el('div','foot2');ft.style.alignItems='center';const why=WHYS[s];ft.appendChild(el('div','g grow',why?`<p class="why">${why}</p>`:`<span class="dim">${run?'Training continues offline.':'Available Gold'}</span> ${run?'':`<b class="gold">${fmt(purse)} gp</b>`}`));
 if(s==='party')ft.appendChild(btn('Leave Party',()=>{ST.t='ready';draw_()}));
 const stop=run&&btn('Stop Training',()=>{T.run=0;ST.t='ready';draw_()});if(stop&&!home)HK.hover(stop,()=>TIP('Stop Training','The hour already paid for is not refunded.'));ft.appendChild(run?stop:btn(home?'Start Training':`Start Training (${fmt(f)} gp/h)`,()=>{T.run=1;draw_()},{off:!!why}));b.appendChild(ft)}
const draw_=()=>window.draw();
TOWN.pages.training={draw,reset(){T.run=0;T.buying=0;T.place=ST.t==='home'||ST.t==='busy'?'home':'yard';if(ST.t==='busy')T.skill='defense'},states:()=>[['ready','Ready'],['running','Training'],['item','Item in Use'],['gold','Low Gold'],['short','No Gold'],['home','Home Dummy'],['busy','Dummy in Use'],['limit','Ten Bought'],['ended','Gold Ran Out'],['party','In a Party'],['hunting','Hunting'],['working','At Work'],['locked','Below Level 10'],['closed','Yard Closed']]};
TOWN.pages.training.reset()})();
