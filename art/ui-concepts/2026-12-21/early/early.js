/* Early game prototype. Loaded after the locked Hunting HUD's own script; every function it changes is wrapped here, the HUD file stays as it is.
   PROTOTYPE DATA: all names, counts, prices and results are examples. Nothing talks to the server. */
const COIN=()=>{const p=ART+'gen-hud/picks/coin-12.png';return (window.PACK||{})[p]||p};
const E={rep:false,repFull:false,repOpen:null,chat:true,ct:'All',cs:'Global',roll:false,board:'new',tb:false,bonus:null};
/* ── pixel art drawn here: the Havora crest (the shield carved on the Great Hearth), Town, Home, Heroes ── */
const K='#050607';
const CREST=px(18,22,r=>{const w=[16,18,18,18,18,18,18,18,18,18,18,18,16,16,14,14,12,10,8,6,4,2];w.forEach((n,y)=>{const x=(18-n)/2;r(x,y,n,1,K);if(y&&n>2)r(x+1,y,n-2,1,'#8f7445');if(y>1&&n>4&&y<20)r(x+2,y,n-4,1,y<8?'#2b3a52':'#3a2a1e')});
 r(2,1,14,1,'#e6c986');r(1,2,1,9,'#c9ab6e');r(2,2,14,1,K);
 r(7,4,4,3,'#e6c986');r(8,3,2,1,'#e6c986');r(6,5,1,2,'#c9953f');r(11,5,1,2,'#c9953f');r(4,3,1,1,'#c9953f');r(13,3,1,1,'#c9953f');r(3,6,2,1,'#c9953f');r(13,6,2,1,'#c9953f');
 r(3,8,12,1,'#4f6b45');r(5,7,3,1,'#4f6b45');r(11,7,3,1,'#5d7d50');r(3,9,12,1,'#3a5236');
 r(8,10,2,1,'#e08a3e');r(7,11,4,1,'#e08a3e');r(6,12,6,2,'#e08a3e');r(6,14,6,2,'#c8553a');r(8,12,2,3,'#ffd994');r(8,14,2,1,'#fff3d6');r(7,16,4,1,'#9a2f20');r(6,17,6,1,'#6e4a2a')});
const TOWN=px(14,14,r=>{r(5,0,4,14,K);r(6,1,2,12,'#7d8692');r(6,1,1,12,'#b7c0cb');r(4,2,6,2,K);r(5,2,4,1,'#6a7380');r(6,8,2,5,'#e08a3e');r(6,9,2,2,'#ffd994');
 r(0,6,6,8,K);r(1,9,4,4,'#cdbf9a');r(1,7,4,2,'#9a2f20');r(2,6,2,1,'#c8553a');r(2,10,2,3,'#3a2a1e');r(8,7,6,7,K);r(9,10,4,3,'#efe6cf');r(9,8,4,2,'#6b5632');r(10,7,2,1,'#b59658');r(10,11,2,2,'#4a3b24')});
const HOME=px(14,14,r=>{r(9,0,3,5,K);r(10,1,1,3,'#8a8f98');for(let i=0;i<7;i++){r(6-i,1+i,2+i*2,1,K)}for(let i=1;i<6;i++){r(7-i,1+i,i*2,1,i%2?'#c8553a':'#9a2f20')}r(1,7,12,7,K);r(2,7,10,6,'#cdbf9a');r(2,7,10,1,'#8f8466');r(5,9,3,4,'#4a3b24');r(5,9,1,4,'#6e4a2a');r(9,9,2,2,'#ffd994')});
const HEROI=px(14,14,r=>{r(3,1,8,12,K);r(2,3,10,9,K);r(4,2,6,2,'#b7c0cb');r(3,4,8,5,'#7d8692');r(3,4,2,5,'#b7c0cb');r(4,6,6,2,K);r(6,6,2,6,K);r(3,9,3,3,'#7d8692');r(8,9,3,3,'#5d6671');r(6,0,2,3,'#c8553a');r(8,0,3,2,'#9a2f20')});
const MAPI=()=>HP.nav.map;

/* ── creatures, items and scenes this prototype adds ── */
Object.assign(MOB,{crat:{n:'Giant Rat',lv:1,hp:40,head:'pixel/heads/drain_rat',dm:[1,3],at:'Bite'},slime:{n:'Sewer Slime',lv:6,hp:150,head:'pixel/heads/slime',dm:[6,11],at:'Splash'},culvert_bat:{n:'Culvert Bat',lv:7,hp:130,head:'pixel/heads/culvert_bat',dm:[7,12],at:'Bite'},cistern_spider:{n:'Cistern Spider',lv:8,hp:170,head:'pixel/heads/cistern_spider',dm:[8,13],at:'Venom Bite'},rat_king:{n:'Rat King',lv:12,hp:1400,head:'pixel/heads/rat_king',dm:[14,24],at:'Gnaw',boss:1}});
Object.assign(ITEMS,{gel:['pixel/items/slime_gel','Slime Gel',9],silk:['hearthfire/items/silk_thread','Silk Thread',55],helm:['pixel/items/bronze_helm','Bronze Helm',60],copper:['pixel/items/copper_ore','Copper Ore',12],spear:['pixel/items/coppercap_shield','Coppercap Shield',900,'rare','Rare Shield']});
const base=SCN.early;
SCN.first=Object.assign({},base,{name:'Havora',town:1,g:'town',cam:[830,440],lv:5,solo:1,mobs:[],el:21,xpg:388,xph:1108,gold:421,slain:47,sup:36,bag:{tail:38,bones:29,fang:7,helm:1},seed:[['tail',3]],purse:920,online:214,rep:1,chat:[['w','Global','Hale','Selling Small Fangs, 15 gp each.','12:31'],['w','Global','Ysolde','LFM The Sewer, one healer.','12:33'],['w','Global','Osric','Joining. On my way.','12:34'],['y','System','','Reached Level 5.','12:36']]});
SCN.after=Object.assign({},SCN.first,{solo:0,rep:0});
SCN.sewer=Object.assign({},base,{name:'The Sewer',g:'sewer',cam:[760,430],lv:7,depth:3,el:38,xph:9200,xpg:5830,gold:640,slain:142,sup:172,bag:{tail:44,gel:51,silk:6},seed:[['tail',3],['gel',2],['silk',1]],drops:[['tail',.5,1,2],['gel',.5,1,2],['silk',.15,1,1]],rare:'spear',tk:[['cistern_spider',44],['slime',31],['culvert_bat',25]],el2:[['Physical',78],['Poison',22]],purse:1460,mobs:[['slime',46,-18],['culvert_bat',42,52],['cistern_spider',108,-54],['slime',126,24]],
 chat:[['w','Global','Hale','Selling Small Fangs, 15 gp each.','1:02'],['w','Global','Ysolde','LFM The Sewer, one healer.','1:04'],['y','System','','Your party reached Depth 3.','1:05']]});
SCN.ten=Object.assign({},SCN.after,{lv:10,purse:660,el:252,ten:1,chat:[['w','Global','Hale','Buying Silk Thread, 60 gp each.','4:12'],['p','Party','Rook','Back in ten minutes.','4:13'],['w','Global','Ysolde','Selling Bronze Platebody, 700 gp.','4:15']]});
SCN.adv.late=1;SCN.adv.task=null;SCN.adv.purse=184320;SCN.fell=SCN.adv;
SCN.done=Object.assign({},SCN.ten,{purse:2140,clear:1});
OUTFIT.aldric.sheet='outfit_berserker';
const G1=(id,n,v,slot,icon,o)=>Object.assign({id,n,v,type:slot==='weapon'?'weapon':'armor',slot,icon,kind:'gear',tier:1,reqLv:1,iL:1},o||{});
function earlyInv(ten){for(const k in INV.equipped)INV.equipped[k]=null;
 INV.equipped.weapon=G1('practice_sword','Practice Sword',10,'weapon','pixel/items/practice_sword',{atkB:3,strB:2,weaponType:'sword'});INV.equipped.shield=G1('practice_shield','Practice Shield',10,'shield','pixel/items/practice_shield',{defB:2});INV.equipped.helmet=G1('leather_helmet','Leather Helmet',18,'helmet','pixel/items/leather_helmet',{defB:2,armourClass:'leather'});INV.equipped.gloves=G1('leather_gloves','Leather Gloves',12,'gloves','pixel/items/leather_gloves',{defB:1,armourClass:'leather'});
 INV.bag=[G1('bronze_helm','Bronze Helm',60,'helmet','pixel/items/bronze_helm',{defB:6,magicAtkB:-2,armourClass:'plate',rarity:'uncommon',iL:5,reqLv:5}),{id:'cooked_shrimp',n:'Cooked Shrimp',v:2,icon:'hearthfire/food/cooked_shrimp',q:31,kind:'food',heals:42},{id:'turnip_juice',n:'Turnip Juice',v:3,icon:'pixel/items/turnip_juice',q:14,kind:'food'},
  {id:'rat_tail',n:'Rat Tail',v:6,icon:'hearthfire/items/rat_tail',q:38,kind:'material'},{id:'small_fang',n:'Small Fang',v:15,icon:'hearthfire/items/small_fang',q:7,kind:'material'},{id:'bones',n:'Bones',v:1,icon:'hearthfire/items/bones',q:29,kind:'material'},{id:'turnip_seed',n:'Turnip Seed',v:4,icon:'pixel/items/turnip_seed',q:6,kind:'material'},{id:'wheat',n:'Wheat',v:3,icon:'pixel/items/wheat',q:12,kind:'material'},
  G1('practice_bow','Practice Bow',10,'weapon','pixel/items/practice_bow',{rangeAtkB:4,weaponType:'bow',twoHanded:true}),G1('practice_staff','Practice Staff',10,'weapon','pixel/items/practice_staff',{magicAtkB:4,weaponType:'staff'}),G1('practice_club','Practice Club',10,'weapon','pixel/items/practice_club',{atkB:2,strB:3,weaponType:'mace'}),
  G1('leather_boots','Leather Boots',14,'boots','pixel/items/leather_boots',{defB:1,armourClass:'leather'}),G1('iron_sword','Iron Sword',200,'weapon','hearthfire/weapons/iron_sword',{atkB:10,strB:8,weaponType:'sword',rarity:'uncommon',tier:2,reqLv:10,iL:20}),{id:'copper_ore',n:'Copper Ore',v:12,icon:'pixel/items/copper_ore',q:4,kind:'material'}];
 INV.bagSize=100;WORN.brannoc={weapon:{n:'Practice Club',atkB:2,strB:3,iL:1},shield:{n:'Practice Shield',defB:2,iL:1}};WORN.maela={weapon:{n:'Practice Staff',magicAtkB:4,iL:1}};WORN.tamsin={weapon:{n:'Practice Bow',rangeAtkB:4,iL:1}};UNOPENED=[]}
const LATE=JSON.stringify([INV.equipped,INV.bag,WORN]);

/* ══ tasks: one list for the town and for Tamsin ══ */
let T={};
function seedTasks(){const c=SC;T={sell:c.town&&!c.clear&&!c.ten,equip:c.town&&!c.clear&&!c.ten,bless:c.town&&!c.clear?4:0,recruit:!!c.solo,travel:c.town&&!c.clear,want:!!c.ten&&!c.clear,paid:c.clear?3:c.ten?1:0,cache:c.clear?0:1,held:[]};
 const H=(id,n,ground,have,need,pay,ic,x)=>Object.assign({id,n,ground,have,need,pay,ic},x||{});
 if(c.solo||(c.town&&!c.ten&&!c.clear))T.held=[H('rats','Giant Rats','The Mill Cellar',9,9,420,'pixel/heads/drain_rat',{good:'4 Copper Ore, 1 Silk Thread'})];
 if(c===SCN.sewer)T.held=[H('king','Rat King','The Sewer',2,5,4700,'pixel/heads/rat_king',{good:'3 Silk Thread'}),H('pups','Gray Wolf Pups','Meadowbrook Thicket',0,10,1400,'pixel/heads/gray_whelp')];
 if(c.ten&&!c.clear)T.held=[H('wolves','Gray Wolves','Meadowbrook Thicket',20,20,3800,'pixel/heads/gray_wolf'),H('king','Rat King','The Sewer',3,5,4700,'pixel/heads/rat_king',{good:'3 Silk Thread'}),H('spiders','Barn Spiders','Wickstead',0,35,4700,'pixel/heads/barn_spider',{cache:'Granary Barrel'})];
 if(c===SCN.adv)T.held=[H('buckers','Ogre Buckers','Hobb\u2019s Fell',64,150,31000,'pixel/heads/ogre_bucker',{cache:'Lost Traveler\u2019s Trunk'}),H('boars','Camp Boars','Hobb\u2019s Fell',150,150,26000,'pixel/heads/camp_boar'),H('hoods','Turncoats','Wickstead',5,12,4700,'pixel/heads/turncoat')]}
const PURSE=()=>SC.purse;
function pay(n){SC.purse+=n;E.flash=n>0;top3()}
const lootVal=()=>INV.bag.filter(b=>['rat_tail','small_fang','bones'].includes(b.id)).reduce((a,b)=>a+b.v*b.q,0);
function taskRows(){const R=[],town=!!SC.town;const add=(id,ic,pxl,t,s,b,fn,x)=>R.push(Object.assign({id,ic,px:pxl,t,s,b,fn},x||{}));
 const held=T.held,here=t=>t.ground===SC.name,done=t=>t.have>=t.need;
 const tam=t=>{const d=done(t);add('t-'+t.id,IC(t.ic),1,t.n,town?(d?fmt(t.pay)+' gp':t.ground):(d?'Complete':here(t)?'':t.ground),d&&town?'Claim':null,()=>gone('t-'+t.id,()=>{T.held=T.held.filter(q=>q!==t);T.paid++;if(t.cache)T.cache=0;pay(t.pay)}),{n:t.have+' / '+t.need,p:t.have/t.need,ok:d,tip:t})};
 if(town){held.filter(done).forEach(tam);
  if(T.equip)add('equip',IC('pixel/items/bronze_helm'),1,'Equip an Upgrade','Bronze Helm','View',()=>{picked=INV.bag.find(b=>b.id==='bronze_helm')||null;inv(true)});
  if(T.sell)add('sell',IC('hearthfire/items/rat_tail'),0,'Sell Hunt Loot',fmt(lootVal())+' gp','Sell',()=>gone('sell',()=>{const v=lootVal();INV.bag=INV.bag.filter(b=>!['rat_tail','small_fang','bones'].includes(b.id));T.sell=false;pay(v);if(invOpen)inv(true)}));
  if(T.recruit)add('recruit',HEROI,1,'Recruit 3 Heroes','Arrive at Level '+SC.lv,'Recruit',()=>gone('recruit',recruit));
  if(T.bless)add('bless',IC('pixel/abilities/protective_ward'),1,'Receive a Blessing','Free Below Level 30','Bless',()=>gone('bless',()=>{T.bless=0;top3()}));
  if(T.travel&&!T.recruit)add('go',MAPI(),1,'Next Hunting Ground',SC.ten?'Meadowbrook Thicket':'The Sewer','Travel',()=>go(SC.ten?'fell':'sewer'));
  if(T.want){const c=200*4,m=c-PURSE();add('want',IC('hearthfire/weapons/iron_sword'),0,'Buy Iron Weapons',m>0?'Gold Needed '+fmt(m)+' gp':fmt(c)+' gp',m>0?null:'Buy',()=>gone('want',()=>{T.want=false;pay(-c)}),{no:m>0})}
  held.filter(t=>!done(t)).forEach(tam)}
 else{held.filter(here).sort((a,b)=>done(a)-done(b)).forEach(tam);held.filter(t=>!here(t)).forEach(tam)}
 return R}
function gone(id,fn){const n=document.querySelector(`#tasks [data-t="${id}"]`);if(!n){fn();refresh();return}n.classList.add('gone');setTimeout(()=>{fn();refresh()},680)}
function tasks(){const h=$('tasks');h.innerHTML='';h.className='qp'+(E.tl?'':' shut');const R=taskRows(),rd=R.filter(r=>r.b).length;
 const hd=el('div','qh',`<span>Tasks</span>${rd?`<span class="cnt" title="Ready">${rd}</span>`:''}<span class="g"></span>`);const c=el('span','cell');c.style.backgroundImage=`url(${HP.minus})`;c.title='Minimize Tasks';c.onclick=()=>showTasks(false);hd.appendChild(c);h.appendChild(hd);
 const L=el('div','l');R.forEach(r=>{const d=el('div','tk'+(r.ok?' ok':'')+(!SC.town&&r.tip&&r.tip.ground!==SC.name?' off':''));d.dataset.t=r.id;d.innerHTML=`<img src="${r.ic}"${r.px?' class="p"':''} alt=""><div><div class="t">${r.t}</div>${r.s?`<div class="s${r.no?' no':''}">${r.s}</div>`:''}</div>`;
  if(r.b){const q=el('span','qb',r.b);q.onclick=r.fn;d.appendChild(q)}else d.appendChild(el('span','n',r.n||''));if(r.p!=null&&!(r.b))d.appendChild(el('div','pg',`<i style="width:${Math.min(100,r.p*100)}%"></i>`));
  if(r.tip)HK.hover(d,()=>HK.tipHtml({icon:r.ic,px:true,name:r.tip.n,sub:r.tip.ground},HK.tr('Defeated',r.tip.have+' / '+r.tip.need)+HK.tr('Pays',`<span class="gold">${fmt(r.tip.pay)} gp</span>`)+(r.tip.good?HK.tr('Also Pays',r.tip.good):'')+(r.tip.cache&&E.board==='new'?HK.tr('Daily Cache',r.tip.cache):'')));L.appendChild(d)});
 if(!R.length)L.appendChild(el('div','empty','All Tasks Complete'));h.appendChild(L);
 if(E.board==='new'&&SC.lv>=10)h.appendChild(el('div','tks dc',`<span>Daily Cache</span><b>${T.cache?'Available':'Claimed'}</b>`));const f=el('div','tks');const o=el('span','lk','Task Board');o.onclick=()=>board(!E.tb);if(SC.town||E.board==='new')f.appendChild(o);f.appendChild(el('span',null,`Paid Today <b>${T.paid} / 3</b>`));h.appendChild(f)}
/* the list lives behind one icon in the top bar; the badge counts what is ready to claim, buy or do */
const TASKI=px(16,16,r=>{r(2,1,12,15,K);r(3,2,10,13,'#d8c49a');r(3,2,10,1,'#f3e8c8');r(12,3,1,12,'#a8906a');r(3,14,10,1,'#a8906a');r(5,0,6,3,K);r(6,0,4,2,'#c9953f');r(6,0,4,1,'#ffd994');
 for(const y of [5,10]){r(8,y+1,4,1,'#5e4a2c');r(8,y+3,3,1,'#8a744c')}r(3,6,1,2,'#2f7a2c');r(4,7,1,2,'#2f7a2c');r(5,6,1,2,'#2f7a2c');r(6,5,1,2,'#2f7a2c');r(4,11,3,3,'#5e4a2c');r(5,12,1,1,'#f3e8c8')});
const readyN=R=>R.filter(r=>r.b||r.ok).length;
function showTasks(on){E.tl=on;top3();tasks();hrep();place()}
function taskIcon(){const R=taskRows(),n=readyN(R),cur=!SC.town&&R.find(r=>r.p!=null&&r.tip.ground===SC.name);const d=el('div','tb tki'+(E.tl?' on':''),`<img src="${TASKI}" alt="Tasks">${n?`<u>${n}</u>`:''}${cur?`<i class="${cur.ok?'ok':''}"><s style="width:${Math.min(100,cur.p*100)}%"></s></i>`:''}`);
 if(n>(E.tn||0))d.classList.add('new');E.tn=n;d.onclick=()=>{const t=$('tasks');showTasks(!E.tl||t.offsetParent===null)};
 HK.hover(d,()=>HK.tipHtml({name:'Tasks'},(n?HK.tr('Ready',n):'')+R.filter(r=>r.tip).map(r=>HK.tr(r.t,r.ok?'<span class="pos">Complete</span>':r.n)).join('')+(R.length?'':HK.tr('Status','All Tasks Complete'))));return d}
/* Tamsin's board, a window you open */
function board(on){E.tb=on;const h=$('tally2');h.style.display=on?'block':'none';if(!on)return;h.innerHTML='';const nw=E.board==='new';
 const all=[['wolves','Gray Wolves','Meadowbrook Thicket, Levels 8\u201314',20,3800,''],['king','Rat King','The Sewer, Levels 5\u201319',5,4700,'3 Silk Thread'],['briar','Briarcoat Wolves','Meadowbrook Thicket, Levels 8\u201314',12,5600,'']].concat(nw?[['spiders','Barn Spiders','Wickstead, Levels 13\u201322',35,4700,'','Granary Barrel']]:[]);
 const w=HK.window({title:'Task Board',w:600,h:150+all.length*54+(nw?0:0),controls:['close']});w.win.classList.add('shadow');w.ctl.close.onclick=()=>board(false);
 w.body.appendChild(el('div','day',`<span>Paid Today <b>${T.paid} / 3</b></span>${nw?`<span>Daily Cache <b>${T.cache?'Available':'Claimed'}</b></span>`:''}<span>Tasks Held <b>${T.held.length} / 3</b></span>`));
 all.forEach(([id,n,g,need,p,good,ca])=>{const has=T.held.find(t=>t.id===id),full=T.held.length>=3;const r=el('div','bd',`<div><b>${n} \u00d7${need}</b>${g}</div><div><span class="gold">${fmt(p)} gp</span>${good?'<br>'+good:''}${ca?`<br><span class="ca">${ca}</span>`:''}</div>`);
  const can=!has&&!full&&(SC.town||nw);const b=HK.btn(has?has.have+' / '+has.need:'Take',{off:!can,on:can?()=>{T.held.push({id,n,ground:g.split(',')[0],have:0,need,pay:p,good,cache:ca,ic:{wolves:'pixel/heads/gray_wolf',king:'pixel/heads/rat_king',briar:'pixel/heads/briarcoat_wolf',spiders:'pixel/heads/barn_spider'}[id]});refresh();board(true)}:null});if(!has&&full)b.title='3 Tasks Held';r.appendChild(b);w.body.appendChild(r)});
 h.appendChild(w.win)}

/* ══ the top bar in town ══ */
function top3(){const P=$('tparty');P.innerHTML='';P.className='bar';const nar=$('stage').classList.contains('nar');
 HEROES.forEach((h,i)=>{if(h.hid)return;const on=i===view,d=el('div','pc'+(on?' on':''));const po=el('div','po');po.style.backgroundImage=`url(${on?PX.s2Eq[0]:PX.s2[0]})`;po.append(bust(sheets[h.k]),el('b',null,h.lv));d.appendChild(po);const r=el('div');r.innerHTML=`<div class="nm">${h.n}</div>`;
  if(on)r.innerHTML+='<div class="do">Idle in Havora</div>';const hurt=h.hp[0]<h.hp[1]*.98;
  if(!on||!nar)r.innerHTML+=`<div class="stm"><i style="background-image:url(${HP.pip.stam})"></i>${span(h.stam)}</div>`;
  d.appendChild(r);HK.hover(d,()=>HK.tipHtml({name:h.n,sub:'Level '+h.lv+' '+h.role},HK.tr('Status','Idle in Havora')+HK.tr('Stamina',span(h.stam)+' of 10h')+HK.rule+HK.tr('Health',vit(h.hp))+HK.tr('Mana',vit(h.mp))+HK.tr('Next Level',Math.floor(h.xp)+'%')));
  d.onclick=()=>{view=i;crest();top3();if(invOpen)inv(true);live(true)};P.appendChild(d)});
 if(SC.solo){for(let i=0;i<3;i++){const d=el('div','pc open ready');const po=el('div','po');po.style.backgroundImage=`url(${PX.s2[0]})`;d.appendChild(po);d.title='Recruit 3 Heroes';d.onclick=()=>gone('recruit',recruit);P.appendChild(d)}}
 const C=$('tplace');C.innerHTML='';C.className='bar';C.appendChild(el('div','loc',`<img src="${CREST}" alt="">HAVORA`));[['Town',TOWN,1],['Home',HOME,0]].forEach(([n,ic,on])=>{const b=el('div','tb'+(on?' on':''),`<img src="${ic}" alt="">${n}`);C.appendChild(b)});
 const R=$('tright');R.innerHTML='';const b=el('div','bar');b.appendChild(taskIcon());
 b.appendChild(el('div','tb',`<img src="${HEROI}" alt="">Heroes`));const g=el('div','gp'+(E.flash?' flash':''),`<img src="${COIN()}" style="image-rendering:pixelated" alt="">${fmt(PURSE())}`);g.title='Gold';b.appendChild(g);R.appendChild(b);E.flash=false;place()}
function recruit(){SC.solo=0;T.recruit=false;pmode='own';const v=view;HEROES=heroes(false);applyParty();BY={};HEROES.forEach(h=>BY[h.k]=h);HEROES.forEach(h=>{h.lv=SC.lv;h.hp[0]=h.hp[1];h.mp[0]=h.mp[1];h.xp=0});view=0;crest();refresh()}
function go(k){E.rep=false;inv(false);board(false);scene(k)}
function refresh(){top3();tasks();hrep();if(invOpen)inv(true);place()}

/* ══ the quiet Hunt Analyzer: same numbers, no window frame ══ */
const stats0=stats;stats=function(){const W0=HK.window;HK.window=o=>{const win=el('div','qp qa'),h=el('div','qh',`<span>${o.title}</span><span class="g"></span>`),m=el('span','cell');m.style.backgroundImage=`url(${statsMin?HP.plus:HP.minus})`;h.appendChild(m);const body=el('div','body');win.append(h,body);return {win,body,ctl:{minimize:m},pad:0}};try{stats0()}finally{HK.window=W0}
 document.querySelectorAll('#stats .foot .pbtn').forEach(b=>{if(b.textContent==='Hunt Prep')b.title='Hunt Prep (P)'})};
sizeStats=function(){};

/* ══ chat: the see-through box ══ */
const CH=['All','Global','Party','Clan','System'],CC={Global:'w',Party:'p',Clan:'c',System:'y'};let seen={},CP=null;try{CP=JSON.parse(localStorage.getItem('hr-early-chat'))}catch(e){}
const clock2=()=>{const d=new Date();return (d.getHours()%12||12)+':'+String(d.getMinutes()).padStart(2,'0')};
function chatBox(focus){const c=$('chat'),pl=$('chatp');const tot=chat.length-(seen.All||0);const hidden=E.chat&&$('stage').classList.contains('noc');const on=E.chat&&!hidden;c.classList.toggle('on',on);pl.className='qp'+(on?'':' on');pl.innerHTML=`Chat${tot>0?`<u>${tot}</u>`:''}<kbd>Enter</kbd>`;pl.onclick=()=>openChat();if(!on){if(unread!==tot){unread=tot;feedT();dock()}return}
 if(unread){unread=0;feedT();dock()}const keep=$('say')?$('say').value:'';c.className='qp on';c.innerHTML='';const tb=el('div','tabs2');CH.forEach(k=>{const n=chat.filter(m=>m[1]===k).length;if(k===E.ct){seen[k]=n;if(k==='All')CH.forEach(q=>seen[q]=chat.filter(m=>m[1]===q).length)}const t=el('span','ct'+(k===E.ct?' on':''),k+(k!=='All'&&k!==E.ct&&n>(seen[k]||0)?'<u></u>':''));t.onclick=()=>{E.ct=k;if(k!=='All'&&k!=='System')E.cs=k;chatBox(1)};tb.appendChild(t)});seen.All=chat.length;
 tb.appendChild(el('span',null,''));tb.lastChild.style.flex='1';const big=isBig(),m=el('span','qx mx');m.innerHTML=big?'<i class="sm"></i>':'<i></i>';m.title=big?'Smaller Chat':'Larger Chat';m.onclick=()=>{if(big)CP=null;else CP=chatBig();saveChat();chatBox()};tb.appendChild(m);const x=el('span','qx','\u00d7');x.title='Close';x.onclick=()=>{E.chat=false;chatBox()};tb.appendChild(x);c.appendChild(tb);
 const ms=el('div','msgs'),L=chat.filter(m=>E.ct==='All'||m[1]===E.ct);L.forEach(m=>{m[4]=m[4]||clock2();const d=el('div',m[0]==='y'?'y':null);d.innerHTML=`<span class="t">${m[4]}</span>${E.ct==='All'&&m[1]!=='System'?`<span class="${m[0]}">[${m[1]}]</span> `:''}${m[2]?`<b class="${m[0]}">${m[2]}:</b> `:''}${m[3]}`;ms.appendChild(d)});if(!L.length)ms.appendChild(el('div','none',`No ${E.ct.toLowerCase()} messages yet.`));c.appendChild(ms);
 const sy=el('div','say');const b=el('span','ch '+CC[E.cs],E.cs);b.title='Change Channel';b.onclick=()=>{const o=['Global','Party','Clan'];E.cs=o[(o.indexOf(E.cs)+1)%3];chatBox(1)};const i=el('input');i.id='say';i.placeholder=({Global:'Message everyone\u2026',Party:'Message the party\u2026',Clan:'Message the clan\u2026'})[E.cs];i.value=keep;i.spellcheck=false;
 i.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')i.blur();if(e.key==='Enter'){const v=i.value.trim();if(!v){i.blur();return}chat.push([CC[E.cs],E.cs,HEROES[view].n,v.replace(/</g,'&lt;'),clock2()]);i.value='';chatBox(1)}};sy.append(b,i);c.append(sy,el('i','grip'));
 ['n','s','e','w','ne','nw','se','sw'].forEach(g=>{const n=el('i','gr '+g);n.onmousedown=e=>dragChat(e,g);c.appendChild(n)});tb.onmousedown=e=>{if(!e.target.closest('.ct,.qx'))dragChat(e,'move')};ms.scrollTop=1e5;if(focus)i.focus();placeChat()}
function openChat(){E.chat=true;if($('stage').classList.contains('noc')){inv(false);board(false);if(E.rep){E.rep=false;hrep()}}place();chatBox(1)}
function chatHome(){const st=$('stage'),nar=st.clientWidth<1720,H=st.clientHeight,ch=108,w=nar?380:430,h=nar?196:216;const low=nar?14+ch+14:14;const by=SC.town?low:Math.max(low,$('feed').offsetHeight+28);return {x:14,y:H-by-h,w,h}}
const saveChat=()=>{try{CP?localStorage.setItem('hr-early-chat',JSON.stringify(CP)):localStorage.removeItem('hr-early-chat')}catch(e){}};
const chatBig=()=>{const h=chatHome(),st=$('stage'),w=Math.round(Math.max(520,Math.min(720,st.clientWidth*.4))),H=Math.round(Math.max(330,st.clientHeight*.5)),b=h.y+h.h;return {x:14,y:Math.max(10,b-H),w,h:Math.min(H,b-10)}};
const isBig=()=>!!CP&&CP.w>=500&&CP.h>=320;
function placeChat(){const p=CP||chatHome(),c=$('chat'),st=$('stage');const w=Math.min(p.w,st.clientWidth),h=Math.min(p.h,st.clientHeight);c.style.width=w+'px';c.style.height=h+'px';c.style.left=Math.max(0,Math.min(st.clientWidth-w,p.x))+'px';c.style.top=Math.max(0,Math.min(st.clientHeight-h,p.y))+'px'}
function dragChat(e,g){e.preventDefault();const c=$('chat'),o={x:c.offsetLeft,y:c.offsetTop,w:c.offsetWidth,h:c.offsetHeight},sx=e.clientX,sy=e.clientY;
 const mv=v=>{const dx=v.clientX-sx,dy=v.clientY-sy,p=Object.assign({},o);if(g==='move'){p.x+=dx;p.y+=dy}else{if(g.includes('e'))p.w=Math.max(280,o.w+dx);if(g.includes('s'))p.h=Math.max(130,o.h+dy);if(g.includes('w')){p.w=Math.max(280,o.w-dx);p.x=o.x+o.w-p.w}if(g.includes('n')){p.h=Math.max(130,o.h-dy);p.y=o.y+o.h-p.h}}if(g!=='move'){const st=$('stage'),W=st.clientWidth,H=st.clientHeight;if(p.x<0){p.w+=p.x;p.x=0}if(p.y<0){p.h+=p.y;p.y=0}p.w=Math.min(p.w,W-p.x);p.h=Math.min(p.h,H-p.y)}CP=p;placeChat();const m=c.querySelector('.msgs');m.scrollTop=1e5};
 const up=()=>{removeEventListener('mousemove',mv);removeEventListener('mouseup',up);c.classList.remove('drag');saveChat();chatBox()};c.classList.add('drag');addEventListener('mousemove',mv);addEventListener('mouseup',up)}
const feed0=feed;function feedT(){feed0();const t=[...document.querySelectorAll('#feed .tab')].find(x=>x.textContent.startsWith('Chat'));if(t)t.onclick=()=>{E.chat?(E.chat=false,chatBox()):openChat()}}feed=function(){if(feedTab==='chat'){feedTab='loot';openChat()}feedT();if(E.chat&&document.activeElement!==$('say'))chatBox()};

/* ══ menu block: zoom sits on it, at the left end of the online line ══ */
const dock0=dock;dock=function(){dock0();const z=el('div','zm');[['minus','Zoom Out'],['plus','Zoom In']].forEach(([k,t])=>{const c=el('span','cell');c.style.backgroundImage=`url(${HP[k]})`;c.title=t;z.appendChild(c)});z.style.bottom=($('dock').querySelector('.dkp').offsetHeight+3+(SC.event&&$('stage').classList.contains('nar')?20:0))+'px';$('dock').appendChild(z)};

/* ══ inventory: the picked item ══ */
const FK={Defense:'defB',Attack:'atkB',Strength:'strB','Ranged Attack':'rangeAtkB','Magic Attack':'magicAtkB'};
const pane0=itemPane;itemPane=function(W,H){const p=pane0(W,H),it=picked;if(typeof it==='string')return p;const b=p.querySelector('.body'),me=HEROES[view],q=reqOf(it),w=it.slot?wornOf(it,me):null;
 const il=b.querySelector('.ihead .il');if(il)il.remove();const big=b.querySelector('.big');big.classList.toggle('px',it.icon.startsWith('pixel/'));if(it.rarity){big.classList.add('rar');big.style.setProperty('--rc',`var(--rar-${it.rarity})`)}
 const f=el('div','facts');f.append(HK.row('Type',ITYPE(it)),HK.row('Shop Value',`<span class="gold">${fmt(it.v)} gp</span>`));if(it.slot)f.append(HK.row('Requires Level',`<span class="${q&&me.lv<q[1]?'miss':'met'}">${q?q[1]:1}</span>`),HK.row('Item Level',it.iL));else f.append(HK.row('Quantity',fmt(it.q||1)),HK.row('Stack Value',`<span class="gold">${fmt(it.v*(it.q||1))} gp</span>`));b.querySelector('.ihead').after(f);b.querySelectorAll('.fr .wn').forEach(w=>{if($('stage').classList.contains('nar'))w.innerHTML=w.innerHTML.replace(/ <i>.<\/i> /g,' ').replace(/\+1 Trait/,'+Trait').replace(/Requires Level \d+ . /,'')});
 b.querySelector('.ihead .ty').innerHTML=b.querySelector('.ihead .ty').innerHTML.replace(/(<\/b>).*/,'$1'+(it.twoHanded?'&nbsp;Two-Handed':''));
 const at=b.querySelector('.attrs');if(at&&it.slot){const isW=w===it;b.querySelector('.atth').after(el('div','vs',isW?`Equipped on <b>${me.n}</b>`:w?`Compared to <b>${w.n}</b> on ${me.n}`:`${me.n} has nothing in this slot`));if(!isW){const have=new Set();at.querySelectorAll('.stat').forEach(r=>{const k=FK[r.firstChild.textContent];have.add(k);const d=(it[k]||0)-(w&&w[k]||0);r.lastChild.insertAdjacentHTML('beforeend',`<span class="dx ${d>0?'pos':d<0?'neg':''}">${d?'('+sgn(d)+')':'(0)'}</span>`)});
   if(w)for(const n in FK)if(w[FK[n]]&&!have.has(FK[n]))at.appendChild(HK.row(n,`0<span class="dx ${w[FK[n]]>0?'neg':'pos'}">(${sgn(-w[FK[n]])})</span>`))}}
 if(innerWidth<=1500){const sc=b.querySelector('.more');if(sc)sc.parentNode.firstChild.data='Comparison';b.querySelectorAll('.fit .wn').forEach(n=>{n.textContent.includes(' becomes ')&&!fitsOpen&&(n.textContent=n.textContent.split(' becomes ')[1])});if(!fitsOpen)b.querySelectorAll('.fit .wn').forEach(n=>{if(!n.parentNode.querySelector('.vd.best'))return;const i=n.querySelector('i');if(i){while(i.nextSibling)i.nextSibling.remove();i.remove()}})}b.querySelectorAll('.more').forEach(m=>m.textContent=fitsOpen?'Hide Full Comparison':'Compare All Stats');
 const REN={Eat:'Eat One',Deposit:'Deposit to Storage','Action Bar':'Add to Action Bar',Give:'Give to a Hero',Lock:'Lock Item',Unlock:'Unlock Item'};b.querySelectorAll('.acts .pbtn').forEach(x=>{const t=x.firstChild;if(t&&t.nodeType===3&&REN[t.data])t.data=REN[t.data]});return p};
let gscroll=0;const inv0=inv;inv=function(on){if(on&&!SC.town&&pexp){E.px=1;setPexp(false)}else if(!on&&E.px){E.px=0;if(!SC.town)setPexp(true)}const og=$('inv').querySelector('.grid');if(og)gscroll=og.scrollTop;if(on)T.equip=T.equip&&INV.bag.some(b=>b.id==='bronze_helm');inv0(on);if(on){const h=$('inv'),g=h.querySelector('.grid'),nar=$('stage').classList.contains('nar'),sl=nar?40:44;g.style.boxSizing='border-box';g.style.height=(6*sl+20+22)+'px';g.scrollTop=gscroll;g.classList.toggle('has',!!picked);
  h.querySelector('.foot .cnt').textContent=INV.bag.length+(UNOPENED.length?0:0)+' / '+INV.bagSize+' Slots';const it=picked;
  if(it&&it.slot){const w=wornOf(it,HEROES[view]);if(w&&w!==it){const ks=Object.keys(DOLL),n=[...h.querySelectorAll('.doll .slot')][ks.findIndex(k=>INV.equipped[k]===w)];if(n)n.classList.add('versus')}}}
 if(E.rep){hrep();const w=$('inv').querySelector('.win');if(on&&w)invPlace(w.offsetWidth,w.offsetHeight)}place();if(on)top3(),tasks(),place()};
tuckST=()=>invOpen&&!SC.town&&(picked||innerWidth<1500);
invPlace=function(W,H){const h=$('inv'),st=$('stage'),nar=st.classList.contains('nar'),PW=picked?paneW()+4:0,iw=st.clientWidth,ih=st.clientHeight;let p=null;try{p=JSON.parse(localStorage.getItem('hr-early-inv'))}catch(e){}
 const lft=E.rep?(E.mini?(picked&&nar?180:246):repW()+30):SC.town?14:(nar?(picked?134:242):246);const rt=iw-14-((SC.town&&!(nar&&picked))?($('tasks').offsetWidth||272)+12:(!SC.town&&!(nar&&picked))?(nar?272:374):0);let x=Math.max(lft,Math.min(rt-W-PW,lft+(rt-lft-W-PW)/2));if(nar&&picked)x=iw-14-W-PW;
 const top=SC.town?74:(nar?52:120);let y=nar?Math.max(top,Math.min(ih-108-74-H,top+10)):Math.max(top,(ih-150-H)/2);if(p&&!picked&&!E.rep){x=p.x;y=p.y}
 h.style.left=Math.round(x+(nar&&picked?PW:0))+'px';h.style.top=Math.round(y)+'px';h.style.bottom='auto';h.style.transform='none';if(picked){const pn=h.querySelector('.pane');if(pn)pn.style.left=(nar?-PW:W+4)+'px'}};
invDrag=function(win,W,H){const h=$('inv');win.addEventListener('mousedown',e=>{if(e.target.closest('.slot,.pbtn,.tab,input,.ctrls,label'))return;e.preventDefault();const sx=e.clientX-h.offsetLeft,sy=e.clientY-h.offsetTop;const mv=v=>{h.style.left=(v.clientX-sx)+'px';h.style.top=Math.max(0,v.clientY-sy)+'px'},up=()=>{removeEventListener('mousemove',mv);removeEventListener('mouseup',up);localStorage.setItem('hr-early-inv',JSON.stringify({x:h.offsetLeft,y:h.offsetTop}))};addEventListener('mousemove',mv);addEventListener('mouseup',up)})};

/* the Hunting Depth prototype's own bar, copied unchanged */
const DEPTHS=20;
function depthBar(wpx,o){const w=Math.floor(wpx/2),g=Math.floor(w/DEPTHS),W=g*DEPTHS,c=el('canvas','dbar');const top=o.deep?8:0,h=top+9;c.width=W;c.height=h;c.style.width=W*2+'px';c.style.height=h*2+'px';const x=c.getContext('2d');const P=(col,X,Y,A,B)=>{x.fillStyle=col;x.fillRect(X,Y,A||1,B||1)};
 for(let i=0;i<DEPTHS;i++){const X=i*g,d=i+1,key=d===1||d===10||d===20,Y=top;P('#050607',X,Y,g,9);P(key?'#8f7445':'#3a4048',X,Y+8,g-1,1);P(key?'#6b5632':'#1a1d21',X,Y,g-1,1);P('#0b0c0e',X+1,Y+1,g-3,6);
  const on=o.start&&d<=o.start,was=o.deep&&d<=o.deep;if(on){P('#b24e1e',X+1,Y+1,g-3,6);P('#e08a3e',X+1,Y+1,g-3,3);P('#ffd994',X+1,Y+1,g-3,1)}else if(was){P('#4a2c1a',X+1,Y+1,g-3,6);P('#6e3f20',X+1,Y+1,g-3,1)}
  if(o.hover===d){P('#efe6cf',X,Y,g-1,1);P('#efe6cf',X,Y+8,g-1,1)}}
 if(o.deep){const X=(o.deep-1)*g+Math.floor(g/2)-1;P('#d8b46c',X,0,1,9);P('#b03a22',X+1,1,5,4);P('#d5573a',X+1,1,5,1);P('#050607',X+5,2,1,2)}
 return c}
/* ══ the Hunt Report after a first hunt ══ */
const repW=()=>Math.min(1006,$('stage').clientWidth-14-250-14-14-16);
const LOOT=[['hearthfire/items/rat_tail','Rat Tail',38,6],['hearthfire/items/bones','Bones',29,1],['hearthfire/items/small_fang','Small Fang',7,15],['pixel/items/bronze_helm','Bronze Helm',1,60,'uncommon']];
function hrep(){const h=$('hrep');h.className=E.rep?'on':'';h.innerHTML='';if(!E.rep){return}const loot=LOOT.reduce((a,l)=>a+l[2]*l[3],0),gold=421,sup=36,net=loot+gold-sup;
 const st=$('stage'),iw=st.clientWidth;const W=repW(),invW=invOpen?($('inv').querySelector('.win')||{offsetWidth:838}).offsetWidth+(picked?paneW()+4:0):0;E.mini=invOpen&&14+W+8+invW+12+272+14>iw;
 const shelf=n=>{const s=el('div','shelf');LOOT.forEach(l=>s.appendChild(HK.slot({icon:IC(l[0]),q:l[2]>1?l[2]:null,rarity:l[4],tip:()=>HK.tipHtml({icon:IC(l[0]),name:l[1],sub:l[4]?'Uncommon':'Common'},HK.tr('Quantity',l[2])+HK.tr('Value',`<span class="gold">${fmt(l[2]*l[3])} gp</span>`))})));for(let i=LOOT.length;i<n;i++)s.appendChild(HK.slot({}));return s};
 if(E.mini){const nar=st.classList.contains('nar')&&picked;const q=el('div','qp mini');if(nar)q.style.width='158px';q.innerHTML='<div class="qh"><span>Hunt Report</span></div>';const i=el('div','in');i.append(el('div','pl','The Mill Cellar'));const s=shelf(4);if(nar)s.style.gridTemplateColumns='repeat(3,44px)';i.append(s,HK.row('Net Profit',`<span class="gold">${fmt(net)} gp</span>`),HK.row('Reached Level',5));const b=HK.btn('Open Report',{on:()=>{picked=null;inv(false)}});b.style.cssText='display:block;text-align:center;margin:8px 0 0';i.append(b);q.appendChild(i);h.appendChild(q);h.style.left='14px';h.style.top='66px';return}
 if(!SH.foreman_hobb)setTimeout(()=>E.rep&&!invOpen&&hrep(),300);const maxH=st.clientHeight-184-62-14,H=512;const w=HK.window({title:'Hunt Report',w:W,h:H,controls:['close']});w.win.classList.add('shadow');w.ctl.close.onclick=()=>{E.rep=false;refresh()};const b=w.body;
 b.appendChild(el('div','hdr',`<div><div class="kick">First Hunt Complete</div><div class="pl">The Mill Cellar</div><div class="ds">You\u2019ve outgrown this hunting ground.</div></div><div class="figs"><div class="fig"><div class="l">Time Hunted</div><div class="v">21m</div><div class="r">47 Kills</div></div><div class="fig"><div class="l">XP Gained</div><div class="v">388</div><div class="r">4 Levels</div></div><div class="fig"><div class="l">Net Profit</div><div class="v" style="color:#efd28c">${fmt(net)}<small>gp</small></div><div class="r">${fmt(Math.round(net/21*60))} gp per Hour</div></div></div>`));
 const c=el('div','cols'),L=el('div'),R=el('div');const grp=(p,t,...n)=>{const g=el('div','grp');g.append(HK.sec(t),...n);p.appendChild(g);return g};
 const lg=grp(L,'Hunt Loot',shelf(6));lg.querySelector('.sec').insertAdjacentHTML('beforeend',`<span class="tot">${fmt(loot)} gp</span>`);
 grp(L,'Net Profit',HK.row('Loot Value',fmt(loot)+' gp'),HK.row('Gold Found',fmt(gold)+' gp'),HK.row('Supplies Used','\u2212'+fmt(sup)+' gp'));
 const D=depthBar(284,{start:1,deep:1});D.style.cssText+=';display:block;image-rendering:pixelated';grp(L,'Hunting Depth',HK.row('Deepest Reached','Depth 1/20'),D);
 grp(L,'Statistics',HK.row('Damage Dealt','1,964'),HK.row('Damage Taken','212'));
 const tb=(hd,rows)=>el('table',null,'<tr>'+hd.map(x=>`<th>${x}</th>`).join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(x=>`<td>${x}</td>`).join('')+'</tr>').join(''));
 if(E.repFull)R.append(tb(['Creature','Kills','Damage Taken'],[['Giant Rat','47','212']]),tb(['Action','Damage','Share','DPS'],[['Attack','1,178','60%','0.9'],['Power Strike','786','40%','0.6']]),tb(['Skill','Before','After','XP Gained'],[['Melee','1','4','291'],['Defense','1','2','97']]),tb(['Supply','Used','Cost'],[['Cooked Shrimp','18',fmt(sup)+' gp']]));
 else{const n=el('div','next'),cv=el('canvas');cv.width=297;cv.height=68;const x=cv.getContext('2d');x.imageSmoothingEnabled=false;if(G.sewer){x.drawImage(G.sewer,760,300,297,68,0,0,297,68);[['slime',208,58],['cistern_spider',246,44],['culvert_bat',278,60]].forEach(([k,X,Y])=>{const s=SH[k];if(s){const r=s.rows['idle:w']||s.rows['idle:s'];x.drawImage(s.img,0,r.row*s.fh,s.fw,s.fh,X-s.fw/2,Y-s.fh+8,s.fw,s.fh)}})}n.appendChild(cv);
  n.appendChild(el('div','tx','<div class="k">Next Hunting Ground</div><div class="n">The Sewer</div><div class="lv">Levels 5\u201319 <span>Recommended Level 6</span></div>'));const a=el('div','go');if(SC.solo)a.append(HK.btn('Recruit 3 Heroes',{sel:true,on:()=>gone('recruit',recruit)}),HK.btn('Travel to The Sewer',{off:true}));else a.append(HK.btn('Travel to The Sewer',{sel:true,on:()=>go('sewer')}));if(SC.solo)a.lastChild.title='Recruit 3 Heroes first';n.lastChild.appendChild(a);R.appendChild(n);
  const wn=el('div','won'),he=el('div','he'),hc=el('canvas'),sh=sheets.aldric;hc.width=sh.fw;hc.height=sh.fh;const hx=hc.getContext('2d');hx.drawImage(sh.img,0,sh.rows['idle:s'].row*sh.fh,sh.fw,sh.fh,0,0,sh.fw,sh.fh);hc.style.width=sh.fw*4+'px';hc.style.height=sh.fh*4+'px';hc.style.bottom='-14px';const pd=el('img');pd.src=PX.ped2;pd.style.cssText='position:absolute;left:50%;margin-left:-66px;bottom:0;width:132px;height:45px;image-rendering:pixelated';he.append(pd,hc);
  const ac=el('div','acl');[[IC('pixel/abilities/power_strike'),1,'Reached Level 5','1<i>to</i>5'],[IC('pixel/items/practice_sword'),1,'Melee Increased','1<i>to</i>4'],[HEROI,1,'Recruits Available','3'],[IC('pixel/heads/drain_rat'),1,'Tamsin\u2019s Giant Rats','9 / 9']].forEach(([ic,p,t,v],i)=>{const r=el('div','ach',`<img src="${ic}"${p?' class="p"':''} alt=""><span>${t}</span><b>${v}</b>`);r.style.animationDelay=.15+i*.18+'s';ac.appendChild(r)});wn.append(he,ac);R.appendChild(wn)}
 c.append(L,R);b.appendChild(c);const f=el('div','foot');f.append(HK.btn('Open Inventory',{on:()=>inv(true)}),HK.btn(E.repFull?'Back to Summary':'Full Statistics',{on:()=>{E.repFull=!E.repFull;hrep()}}),el('span','gr'),HK.btn('Close',{on:()=>{E.rep=false;refresh()}}));b.appendChild(f);h.appendChild(w.win);
 const tl=E.tl?iw-14-($('tasks').offsetWidth||272)-10:iw-36;h.style.left=Math.max(14,Math.round(invOpen?14:(tl-W)/2+4))+'px';h.style.top=Math.max(70,Math.round((st.clientHeight-184-H)/2+20))+'px';if(!E.shown){E.shown=true;h.classList.add('go')}}
const rep0=report;report=function(on){if(SC.town){E.rep=on;refresh();return}rep0(on)};

/* ══ who gives way to whom ══ */
function place(){const st=$('stage'),nar=st.classList.contains('nar'),iw=st.clientWidth,ih=st.clientHeight;st.classList.toggle('town',!!SC.town);
 if(SC.town){const p=$('tparty'),c=$('tplace');const l=Math.max((iw-c.offsetWidth)/2,14+p.offsetWidth+8);c.style.left=Math.round(l)+'px';c.style.transform='none'}
 const iv=$('inv').getBoundingClientRect(),W=invOpen?($('inv').querySelector('.win')||{}).offsetWidth||0:0,right=invOpen?$('inv').offsetLeft+W+(picked&&!nar?paneW()+4:0):0;const need=iw-14-(nar?250:272)-4;
 const bz=(invOpen&&right>need)||!!E.sb;if(bz&&!st.classList.contains('busy')&&E.tl){E.tl=false;st.classList.add('busy');tasks();const k=document.querySelector('.tki');if(k)k.classList.remove('on')}st.classList.toggle('busy',bz);st.classList.toggle('tight',!SC.town&&nar&&invOpen&&!!picked);st.classList.toggle('wide',!SC.town&&nar&&invOpen);$('stats').classList.toggle('tucked',!SC.town&&invOpen&&right>iw-14-(nar?272:372));
 const noc=(E.rep&&!E.mini&&iw<2300)||(invOpen&&iw<2300)||((E.tb||E.sb)&&iw<1500);if(noc!==st.classList.contains('noc')){st.classList.toggle('noc',noc);chatBox()}
 const t=$('tasks');let top=SC.town?64:($('stats').firstChild?($('stats').classList.contains('tucked')?44:14+$('stats').offsetHeight+10):14);const zt=$('dock').querySelector('.zm'),bot=zt?zt.getBoundingClientRect().top-st.getBoundingClientRect().top-8:ih-200;t.style.top=top+'px';const l=t.querySelector('.l'),dc=t.querySelector('.dc');if(!l)return;const room=bot-top;if(dc)dc.style.display=room<190?'none':'';const rest=t.offsetHeight-l.offsetHeight;const small=room<27+44+27;t.classList.toggle('roll',small);if(!small)l.style.maxHeight=Math.max(44,room-rest)+'px';t.style.visibility=!SC.town&&room<28?'hidden':'visible'}
let lt=0;const live0=live;live=function(f){live0(f);if(++lt%8===0||f)place()};
const crest0=crest;crest=function(){crest0()};
const scene0=scene;scene=function(k){const s=SCN[k]||SCN.first;if(k==='first')s.solo=1;pmode=s.solo?'new':'own';picked=null;invOpen=false;E.rep=!!s.rep;E.repFull=false;E.shown=false;E.scene=k;E.tl=false;E.tn=0;if(s.late){const L=JSON.parse(LATE);INV.equipped=L[0];INV.bag=L[1];Object.assign(WORN,L[2]);INV.bagSize=100;UNOPENED=[]}else earlyInv(s.ten);SC=s;seedTasks();E.chat=!!s.town;feedTab='loot';if(['first','after'].includes(k))s.purse=920;if(k==='ten')s.purse=660;unread=0;$('stage').classList.toggle('town',!!s.town);
 scene0(k);HEROES.forEach(h=>{if(!s.late)h.lv=s.lv;if(s.town){h.hp[0]=h.hp[1];h.mp[0]=h.mp[1];h.xp=s.solo?4:h.xp;h.eta=22}});chat=s.chat.map(m=>m.slice());seen={};E.ct='All';E.cs='Global';if(!s.town){statsMin=!s.late;stats();party();sign()}else{view=0}crest();inv(false);board(false);refresh();chatBox();document.querySelectorAll('#bar2 [data-e]').forEach(b=>b.classList.toggle('on',b.dataset.e===k))};

/* ══ review bar ══ */
(()=>{const b=$('bar2');const g=(t,l)=>{b.appendChild(el('b',null,t));l.forEach(([n,k,fn])=>{const x=el('button',null,n);if(k)x.dataset.e=k;x.onclick=fn||(()=>scene(k));b.appendChild(x)})};
 g('Scene',[['First Hunt Report, Level 5','first'],['Town, Level 5, Party of 4','after'],['Hunting The Sewer','sewer'],['Town, Level 10, Low Gold','ten'],['Hunting Hobb\u2019s Fell','fell'],['Town, Nothing to Do','done']]);
 g('Task Board',[['New Board',null,()=>{E.board='new';refresh();if(E.tb)board(true)}],['Old Board',null,()=>{E.board='old';refresh();if(E.tb)board(true)}]]);
 g('Window Positions',[['Reset',null,()=>{localStorage.removeItem('hr-early-chat');localStorage.removeItem('hr-early-inv');CP=null;refresh();chatBox()}]]);
 const r=$('rev2');$('rev2T').onclick=()=>r.classList.toggle('shut');if(/rev=0/.test(location.hash))r.style.display='none'})();
addEventListener('hashchange',()=>{const k=location.hash.slice(1);if(SCN[k])scene(k)});
