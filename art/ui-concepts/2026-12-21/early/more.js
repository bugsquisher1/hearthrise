/* Early game prototype, second set: Welcome Back, a death during a hunt, and opening a Strongbox.
   PROTOTYPE DATA. Rules and prices copied from the game's files on 2026-12-22:
   death: core/action-rules.js (6% of Level XP, 6% of each skill's progress), data/danger.js (Bold becomes Steady for the rest of the hunt, Depth drops 120 steps), data/blessings.js (halves the loss, free below Level 30).
   strongbox: data/ground-caches.js and core/ground-caches.js for The Sewer (1,314 gp to open, 530 gp sealed, 1,971 gp as gold, three rewards, one kept). */
Object.assign(MOB,{walking_vine:{n:'Walking Vine',lv:22,hp:620,head:'pixel/heads/walking_vine',dm:[14,24],at:'Lash'},glade_poacher:{n:'Glade Poacher',lv:19,hp:480,head:'pixel/heads/glade_poacher',dm:[12,20],at:'Shot',rng:1},carrion_crow:{n:'Carrion Crow',lv:16,hp:360,head:'pixel/heads/carrion_crow',dm:[10,16],at:'Peck'}});
Object.assign(ITEMS,{tendril:['pixel/items/mosslight_tendril','Mosslight Tendril',44],quill:['pixel/items/crow_quill','Carrion Crow Quill',32]});
const GL={name:'Mosslight Glade',g:'glade',cam:[960,640],late:0,lv:17,depth:1,risk:'Steady',el:78,xph:133600,xpg:173680,slain:573,gold:9562,sup:1872,bag:{tendril:3,quill:3,bones:29},seed:[['quill',3],['tendril',1],['bones',7]],drops:[['quill',.4,1,1],['tendril',.3,1,1],['bones',.5,1,1]],rare:'spear',tk:[['walking_vine',52],['glade_poacher',30],['carrion_crow',18]],el2:[['Physical',81],['Poison',19]],purse:7240,
 mobs:[['walking_vine',50,-20],['carrion_crow',44,54],['glade_poacher',130,-54],['walking_vine',128,30]],chat:[['w','Global','Ysolde','LFM Mosslight Glade, one tank.','6:02'],['y','System','','Brannoc was slain by Walking Vine.','6:09']]};
SCN.died=Object.assign({},SCN.sewer,GL,{dead:1});
SCN.back=Object.assign({},SCN.sewer,GL,{ret:'return',depth:7,risk:'Steady',el:270,xpg:601200,slain:1986,gold:33100,sup:6480,bag:{tendril:8,quill:9,bones:100},chat:GL.chat.slice(0,1)});
SCN.ended=Object.assign({},SCN.ten,{lv:18,purse:63400,ret:'ended',ten:1,chat:GL.chat.slice(0,1)});
SCN.box=Object.assign({},SCN.ten,{lv:12,purse:9860,box:1});
SCN.poor=Object.assign({},SCN.box,{purse:920});

/* ── pixel art drawn here: skull, the strongbox (shut and open), a coin pile ── */
const SKULL=px(9,9,r=>{r(1,0,7,7,K);r(0,1,9,5,K);r(2,6,5,3,K);r(2,1,5,1,'#efe6cf');r(1,2,7,3,'#d8cdb4');r(1,2,1,2,'#efe6cf');r(2,5,5,1,'#b8ab90');r(3,6,3,2,'#b8ab90');r(2,3,2,2,'#0b0a0c');r(5,3,2,2,'#0b0a0c');r(4,5,1,1,'#0b0a0c');r(4,7,1,1,'#0b0a0c')});
const iron=(r,x,y,w,h)=>{r(x,y,w,h,'#3d434b');r(x,y,w,1,'#7d8692');r(x,y+h-1,w,1,'#23272c')};
const chest=open=>px(38,34,r=>{const y=open?14:12;
 if(open){r(3,0,32,15,K);r(4,1,30,13,'#2c1a10');r(5,2,28,9,'#4a3020');for(let i=0;i<4;i++)r(5,4+i*2,28,1,'#3a2414');iron(r,4,1,30,2);iron(r,8,1,3,13);iron(r,27,1,3,13);r(3,14,32,4,K);r(5,14,28,3,'#1a0f08');for(const [X,Y,c] of [[8,14,'#c9953f'],[12,13,'#e6c986'],[17,14,'#c9953f'],[21,13,'#efd28c'],[26,14,'#c9953f'],[30,14,'#e6c986']])r(X,Y,3,2,c)}
 else{r(3,3,32,11,K);r(2,6,34,8,K);r(4,4,30,3,'#7a5434');r(3,7,32,6,'#573619');r(4,4,30,1,'#a8845c');r(3,9,32,1,'#3a2414');iron(r,8,3,3,11);iron(r,27,3,3,11)}
 r(2,y+2,34,34-y-2,K);r(3,y+3,32,34-y-5,'#573619');r(3,y+3,32,1,'#7a5434');for(let Y=y+7;Y<31;Y+=5){r(3,Y,32,1,'#2c1a10');r(3,Y+1,32,1,'#66452b')}
 r(5,31,4,3,K);r(29,31,4,3,K);iron(r,3,y+3,3,34-y-5);iron(r,32,y+3,3,34-y-5);iron(r,8,y+3,3,34-y-5);iron(r,27,y+3,3,34-y-5);iron(r,3,30,32,2);iron(r,3,y+2,32,2);
 for(const X of [9,28])for(const Y of [y+6,y+12,28])r(X,Y,1,1,'#b7c0cb');
 r(15,y,8,10,K);r(16,y+1,6,8,'#8f7445');r(16,y+1,6,1,'#e6c986');r(16,y+8,6,1,'#5e4a2c');r(18,y+3,2,2,K);r(18,y+5,2,2,K);r(17,y+3,1,1,'#5e4a2c');r(20,y+3,1,1,'#5e4a2c')});
const BOX=chest(false),BOXO=chest(true);
const COINS=px(26,18,r=>{const st=(x,y,n)=>{for(let i=0;i<n;i++){const Y=y-i*2;r(x,Y,9,3,K);r(x+1,Y,7,2,i%2?'#c9953f':'#b07f33');r(x+1,Y,7,1,'#e6c986')}const Y=y-n*2;r(x,Y,9,3,K);r(x+1,Y,7,2,'#e6c986');r(x+1,Y,7,1,'#ffe9b8');r(x+3,Y+1,3,1,'#c9953f')};st(1,14,3);st(16,14,4);st(8,15,5)});
const LEDGE=px(330,14,r=>{let q=7;const h=()=>(q=(q*1103515245+12345)&0x7fffffff)/0x7fffffff;for(let X=0;X<330;X++){r(X,1,1,1,K);r(X,2,1,5,'#41464b');r(X,2,1,1,h()<.3?'#4c5257':'#5a6064');for(let Y=3;Y<7;Y++){const v=h();if(v<.12)r(X,Y,1,1,'#383c40');else if(v>.93)r(X,Y,1,1,'#50555a')}r(X,7,1,1,K);r(X,8,1,4,'#25282c');r(X,8,1,1,'#30343a');r(X,12,1,1,K)}for(const X of [110,220]){r(X,2,1,5,'#1e2022');r(X,8,1,4,'#101214')}});

/* ══ a hero died and the party hunts on: a quiet card beside the party panel ══ */
const DEAD={k:'brannoc',n:'Brannoc',role:'Tank',by:'walking_vine',at:6,to:1,lv:17,xp:41690,left:.04,lost:.36,sk:[['Defense',1240],['Melee',380]],hits:[['Walking Vine',3,'188, 121, 96'],['Glade Poacher',2,'41, 38']]};
const D={on:false,more:false,blessed:false};
function away2(){const h=HEROES.find(x=>x.k===DEAD.k);if(!h)return;h.hid=true;h.dm=[0,0];h.bar=[];h.cdl=[];SC.awayH=[{k:h.k,n:h.n,lv:h.lv,role:h.role,away:{doing:'Slain',where:'Havora',what:'Idle'}}]}
function dcard(){const c=$('dcard');c.innerHTML='';c.className=D.on?'qp on':'';if(!D.on)return;
 const h=el('div','qh',`<img src="${SKULL}" alt=""><span>Brannoc was slain by Walking Vine.</span><span class="g"></span>`),x=el('span','qx','\u00d7');x.title='Close';x.onclick=()=>{D.on=false;dcard()};h.appendChild(x);c.appendChild(h);
 const b=el('div','in');b.append(HK.row('Level XP Lost',`<span class="neg">\u2212${fmt(DEAD.xp)}</span>`));const bar=HK.bar('xp',DEAD.left),l=el('u','lost');l.style.cssText=`left:${DEAD.left*100}%;width:${DEAD.lost*100}%`;bar.appendChild(l);bar.title='Level 17: '+Math.round((DEAD.left+DEAD.lost)*100)+'% before, '+Math.round(DEAD.left*100)+'% now';b.append(bar,...DEAD.sk.map(([s,n])=>HK.row(s+' XP Lost',`<span class="neg">\u2212${fmt(n)}</span>`)),HK.row('Blessing','None'));
 b.append(HK.sec('Party'),HK.row('Risk','<span class="was">Bold</span> \u2192 Steady'),HK.row('Depth',`<span class="was">${DEAD.at}</span> \u2192 ${DEAD.to}`),el('div','nt','A death lowers Risk for the rest of the hunt. On Steady, the party retreats before a hero dies.'));
 if(D.more){b.append(HK.sec('Last 10 Seconds'));DEAD.hits.forEach(([n,q,v])=>b.append(HK.row(`${n} \u00d7${q}`,v)));b.append(HK.row('Healing Received','None'))}
 const f=el('div','f');f.append(HK.btn('Rejoin Party',{sel:true,on:()=>{D.on=false;SC.awayH=[];const q=HEROES.find(z=>z.k===DEAD.k);const n=heroes(false).find(z=>z.k===DEAD.k);Object.assign(q,n,{hid:false,lv:SC.lv});q.hp[0]=q.hp[1];party();dcard();live(true);chat.push(['y','System','','Brannoc rejoined the party.','6:11']);unread++;chatBox()}}));
 const bl=HK.btn(D.blessed?'Blessing Received':'Receive a Blessing',{off:D.blessed,on:()=>{D.blessed=true;dcard()}});HK.hover(bl,()=>HK.tipHtml({name:'Blessing'},HK.tr('XP Lost at Death','50% Less')+HK.tr('Duration','Until the next death')+HK.tr('Cost','Free Until Level 30','sub')));f.append(bl);b.appendChild(f);
 const m=el('div','lk',D.more?'Hide Details':'Details');m.onclick=()=>{D.more=!D.more;dcard()};b.appendChild(m);c.appendChild(b)}

/* ══ a Strongbox: the price before you pay, then three rewards on the ledge ══ */
const BX={n:0,st:'shut',pick:0,kept:null};
const FEE=1314,SEALED=530;
const OFFERS=[[
  {k:'Equipment',ic:'pixel/items/bronze_platelegs',n:'Fine Bronze Platelegs',v:130,for:'Upgrade for Aldric',c:'Compared to Bronze Platelegs',rows:[['Defense','+5','+1'],['Ranged Attack','\u22121'],['Magic Attack','\u22122']]},
  {k:'Imbuement',ic:'pixel/items/imbue_life_leech',n:'Lesser Life Leech',v:154,for:'Helmet Imbuement',c:'Restores 1% of damage dealt as health.',rows:[['Duration','20h of Hunting'],['Imbuing Cost','<span class="gold">2,735 gp</span>']]},
  {k:'Gold',img:COINS,n:'1,971 gp',for:'Added at Once',c:'Pays back the cost to open.',rows:[['Cost to Open','\u22121,314 gp'],['Net Gold','<span class="gold">+657 gp</span>']]}],
 [{k:'Rare Equipment',r:'rare',ic:'pixel/items/bronze_platelegs',n:'Bronze Platelegs',v:null,for:'Upgrade for Aldric',c:'<b class="tr">Sluice Rush I</b> Deals 1.5% more damage while the party is below 80% health.',rows:[['Defense','+4','+0'],['Trait','New','p']]},
  {k:'Equipment',ic:'pixel/items/leather_helmet',n:'Fine Leather Hood',v:50,for:'Upgrade for Tamsin',c:'Compared to Leather Hood',rows:[['Defense','+2','+1'],['Ranged Attack','+2','+1']]},
  {k:'Parts',ic:'pixel/items/sump_membrane',n:'Sump Membrane \u00d76',v:120,for:'Trait Material',c:'Moves a Trait from The Sewer to another item.',rows:[['Found In','The Sewer'],['Shop Value','<span class="gold">120 gp</span>']]}]];
const LEFT=()=>2-BX.n-(BX.st==='shut'?0:1);
/* unopened Strongboxes lie in the Inventory until opened or sold; an opened one holds its 3 rewards until one is chosen (1438-ground-caches.sql) */
const boxOwn=()=>Math.max(0,2-BX.n-(BX.st==='shut'?0:1));
function boxBag(){const q=SC.box?boxOwn():0,i=INV.bag.findIndex(b=>b.id==='strongbox');if(i>=0)INV.bag.splice(i,1);if(q)INV.bag.unshift({id:'strongbox',n:'Tosher\u2019s Strongbox',v:SEALED,icon:'early/strongbox',q,kind:'material'})}
const inv1=inv;inv=function(on){if(on&&picked&&picked.id==='strongbox'){picked=null;inv1(false);refresh();sbox(true);return}inv1(on);if(on)document.querySelectorAll('#inv img').forEach(n=>{if(/early\/strongbox/.test(n.src)){n.src=BOX;n.style.imageRendering='pixelated'}})};
function sbox(on){boxBag();const h=$('sbox');h.className=on?'on':'';h.innerHTML='';BX.on=on;$('stage').classList.toggle('boxed',on);E.sb=on;if(T.done)refresh();if(!on)return;if(invOpen)inv(false);
 const own=2-BX.n,O3=OFFERS[BX.n],shut=BX.st==='shut',done=BX.st==='done',short=FEE-SC.purse;
 const w=HK.window({title:'Strongbox',w:760,h:shut?500:548,controls:['close']});w.win.classList.add('shadow');w.ctl.close.onclick=()=>sbox(false);const b=w.body;
 const fig=(l,v)=>`<div class="fig"><div class="l">${l}</div><div class="v">${v}</div></div>`;
 b.appendChild(el('div','hdr',`<div><div class="kick">The Sewer</div><div class="pl">Tosher\u2019s Strongbox</div><div class="ds">${shut?'Contains 3 rewards. Choose 1.':done?'Reward added to the Inventory.':'Choose 1 of 3 rewards. All 3 are kept until one is chosen.'}</div></div><div class="figs">${shut?fig('Cost to Open','1,314<small>gp</small>')+fig('Shop Value','530<small>gp</small>')+fig('Quantity',own):fig('Paid','1,314<small>gp</small>')+(LEFT()?fig('Strongboxes Left',LEFT()):'')}</div>`));
 const s=el('div','stg');b.appendChild(s);const lg=el('img','lg');lg.src=LEDGE;s.appendChild(lg);
 if(shut){const i=el('img','bx');i.src=BOX;s.appendChild(i);const g=el('div','may');[['Equipment','Fits a hero\u2019s role'],['Parts','Moves Traits between items'],['Imbuements or Bone Chips','For imbuing or the Great Hearth'],['Gold','1,971 gp'],['Rare Equipment','1 in 15 Strongboxes']].forEach(([a,c])=>g.appendChild(HK.row(a,c)));const d=el('div','mw');d.append(HK.sec('Possible Rewards'),g);b.appendChild(d)}
 else O3.forEach((o,i)=>{const on=i===BX.pick,c=el('div','of'+(on?' on':'')+(done&&!on?' lost':'')+(o.r?' rare':''));c.innerHTML=`<div class="im"><img src="${o.img||IC(o.ic)}"${o.img?' class="co"':''} alt=""></div><div class="tx"><div class="k">${o.k}</div><div class="n">${o.n}</div><div class="for">${o.for}</div><div class="c">${o.c}</div></div>`;const t=c.lastChild;o.rows.forEach(([a,v,d])=>t.appendChild(HK.row(a,(d==='p'?`<span class="pos">${v}</span>`:v)+(d&&d!=='p'?` <span class="${d==='+0'?'nil':'pos'}">(${d})</span>`:''))));if(o.v&&!o.rows.find(r=>r[0]==='Shop Value'))t.appendChild(HK.row('Shop Value',`<span class="gold">${o.v} gp</span>`));if(!done)c.onclick=()=>{BX.pick=i;sbox(true)};s.appendChild(c)});
 const f=el('div','foot');
 if(shut){f.append(el('span','fact',(short>0?`<b>Need ${fmt(short)} More gp</b>`:'')+'<span class="kp">Stays in the Inventory until opened</span>'));f.append(el('span','gr'),HK.btn('Sell for 530 gp',{on:()=>{pay(SEALED);BX.n++;BX.n>1?sbox(false):sbox(true)}}),HK.btn('Open for 1,314 gp',{sel:short<=0,off:short>0,on:short>0?null:()=>{pay(-FEE);BX.st='open';BX.pick=-1;sbox(true);$('sbox').classList.add('go')}}))}
 else if(!done)f.append(el('span','gr'),HK.btn(BX.pick<0?'Choose a Reward':'Keep '+O3[BX.pick].n,{sel:BX.pick>=0,off:BX.pick<0,on:BX.pick<0?null:()=>{BX.st='done';if(O3[BX.pick].k==='Gold')pay(1971);sbox(true)}}));
 else{const o=O3[BX.pick],gear=/Equipment/.test(o.k),who=o.for.split(' ').pop();f.append(el('span','gr'));if(gear)f.append(HK.btn(BX.eq?'Equipped on '+who:'Equip on '+who,{sel:!BX.eq,off:BX.eq,on:()=>{BX.eq=true;sbox(true)}}));if(LEFT())f.append(HK.btn('Next Strongbox',{sel:!gear||BX.eq,on:()=>{BX.n++;BX.st='shut';BX.eq=false;sbox(true)}}));f.append(HK.btn('Close',{on:()=>sbox(false)}))}
 b.appendChild(f);h.appendChild(w.win)}

/* ══ scenes ══ */
let RB=null;const ready=()=>RB||(RB=RET.boot());
window.onReturn=t=>{$('stage').classList.remove('away2');if(SC.ret==='ended'&&/Hunting/.test(t))scene('died')};
const scene1=scene;scene=function(k){D.on=false;D.more=false;D.blessed=false;RET.close();sbox(false);$('stage').classList.remove('away2');scene1(k);const s=SC;
 if(s.g==='glade'||s.ret){HEROES.forEach(h=>{h.hp=h.hp.map(v=>v*2);h.eta=Math.round((100-h.xp)/100*114828/33400*60);if(s.ret==='ended'){h.stam=0;if(h.k==='brannoc')h.lv=17}});if(!s.town){party();stats()};T.held=s.ret==='ended'?[]:[{id:'poach',n:'Glade Poachers',ground:'Mosslight Glade',have:11,need:24,pay:4900,ic:'pixel/heads/glade_poacher'}];T.travel=T.want=false;T.paid=1;T.bless=s.ret==='ended'?4:T.bless;tasks();if(s.town)top3();place()}
 if(s.dead){away2();view=0;party();sign();const c=[...document.querySelectorAll('#sign .c')].find(q=>/Risk/.test(q.textContent));if(c){c.classList.add('chg');c.title='Changed from Bold after a death'}live(true);D.on=true}dcard();
 if(s.ret)ready().then(()=>{if(SC!==s)return;$('stage').classList.add('away2');RET.open(s.ret)});
 if(s.box){Object.assign(BX,{n:0,st:'shut',pick:-1,eq:false});s.purse=k==='poor'?920:9860;top3();sbox(true)}};
addEventListener('keydown',e=>{if(e.key==='Escape'){if(BX.on)sbox(false);else if(D.on){D.on=false;dcard()}}if((e.key===' '||e.key==='Enter')&&$('stage').classList.contains('away2')&&!e.target.closest('input')&&RET.key()){e.preventDefault();e.stopPropagation()}},true);
(()=>{const b=$('bar2'),at=[...b.querySelectorAll('b')].find(x=>x.textContent==='Task Board');const add=n=>b.insertBefore(n,at);add(el('b',null,'New: Return, Death, Strongbox'));[['Welcome Back, Still Hunting','back'],['Welcome Back, Hunt Ended','ended'],['Hero Slain During a Hunt','died'],['Strongbox, 2 to Open','box'],['Strongbox, Low Gold','poor']].forEach(([n,k])=>{const x=el('button',null,n);x.dataset.e=k;x.onclick=()=>scene(k);add(x)})})();
