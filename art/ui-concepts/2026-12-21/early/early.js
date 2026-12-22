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
SCN.first=Object.assign({},base,{name:'Havora',town:1,g:'town',cam:[932,440],lv:5,solo:1,mobs:[],el:21,xpg:388,xph:1108,gold:421,slain:47,sup:36,bag:{tail:38,bones:29,fang:7,helm:1},seed:[['tail',3]],purse:920,online:214,rep:1,chat:[['q','Trade','Hale','Selling Small Fangs, 15 gp each.','12:31'],['w','Global','Ysolde','LFM The Sewer, one healer.','12:33'],['w','Global','Osric','Joining. On my way.','12:34'],['y','System','','Reached Level 5.','12:36']]});
SCN.after=Object.assign({},SCN.first,{solo:0,rep:0});
SCN.sewer=Object.assign({},base,{name:'The Sewer',g:'sewer',cam:[760,430],lv:7,depth:3,el:38,xph:9200,xpg:5830,gold:640,slain:142,sup:172,bag:{tail:44,gel:51,silk:6},seed:[['tail',3],['gel',2],['silk',1]],drops:[['tail',.5,1,2],['gel',.5,1,2],['silk',.15,1,1]],rare:'spear',tk:[['cistern_spider',44],['slime',31],['culvert_bat',25]],el2:[['Physical',78],['Poison',22]],purse:1460,mobs:[['slime',46,-18],['culvert_bat',42,52],['cistern_spider',108,-54],['slime',126,24]],
 chat:[['q','Trade','Hale','Selling Small Fangs, 15 gp each.','1:02'],['w','Global','Ysolde','LFM The Sewer, one healer.','1:04'],['y','System','','Your party reached Depth 3.','1:05']]});
SCN.ten=Object.assign({},SCN.after,{lv:10,purse:660,el:252,ten:1,chat:[['q','Trade','Hale','Buying Silk Thread, 60 gp each.','4:12'],['p','Party','Rook','Back in ten minutes.','4:13'],['q','Trade','Ysolde','Selling Bronze Platebody, 700 gp.','4:15']]});
SCN.busy=Object.assign({},SCN.ten,{crowd:1,online:1284,talk:1,names:{brannoc:'Bartholomew Thorne',maela:'Seraphina Duskwater',tamsin:'Tamsin of Wickstead'},chat:SCN.ten.chat.concat([['w','Global','Marguerite Ashdown','Anyone hunting Wickstead tonight?','4:16'],['p','Party','Rook','Turnip Juice is on me.','4:16'],['c','Clan','Ingrid Stormhollow','Hall raffle closes at eight.','4:17'],['w','Global','Alaric of Millrace','The Rat King dropped two shields for us in one night.','4:17']])});
SCN.depth=Object.assign({},SCN.sewer,{lv:5,depth:2,el:6,xpg:610,gold:58,slain:19,sup:21,bag:{tail:6,gel:9},moment:1,purse:1340,chat:[['w','Global','Ysolde','LFM The Sewer, one healer.','12:44'],['y','System','','Your party reached Depth 2.','12:46']]});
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

/* what the game recommends for a ground (data/hunts.js: the Level band and the party size). Advice only: the server lets any hero enter. */
const GROUND={sewer:{n:'The Sewer',lv:[5,19],party:4},thicket:{n:'Meadowbrook Thicket',lv:[8,14],party:4}};
const band=g=>g.lv.join('\u2013');

/* ══ tasks: one list in three groups ══ */
let T={};
function seedTasks(){const c=SC;T={sell:c.town&&!c.clear&&!c.ten,equip:c.town&&!c.clear&&!c.ten,bless:c.town&&!c.clear?4:0,recruit:!!c.solo,travel:c.town&&!c.clear,want:!!c.ten&&!c.clear,paid:c.clear?3:c.ten?1:0,cached:!!c.clear,held:[],got:{},all:false};
 const H=(id,n,ground,have,need,pay,ic,x)=>Object.assign({id,n,ground,have,need,pay,ic},x||{});
 /* free: Tamsin's first task is paid without using one of the day's three (1420-tally-lesson-free.sql) */
 if(c.solo||(c.town&&!c.ten&&!c.clear))T.held=[H('rats','Giant Rats','The Mill Cellar',9,9,420,'pixel/heads/drain_rat',{good:'4 Copper Ore, 1 Silk Thread',free:1})];
 if(c===SCN.sewer)T.held=[H('king','Rat King','The Sewer',2,5,4700,'pixel/heads/rat_king',{good:'3 Silk Thread'}),H('pups','Gray Wolf Pups','Meadowbrook Thicket',0,10,1400,'pixel/heads/gray_whelp')];
 if(c===SCN.depth)T.held=[H('king','Rat King','The Sewer',0,5,4700,'pixel/heads/rat_king',{good:'3 Silk Thread'})];
 if(c.ten&&!c.clear)T.held=[H('wolves','Gray Wolves','Meadowbrook Thicket',20,20,3800,'pixel/heads/gray_wolf',{cache:'Lost Traveler\u2019s Trunk'}),H('king','Rat King','The Sewer',3,5,4700,'pixel/heads/rat_king',{good:'3 Silk Thread'}),H('spiders','Barn Spiders','Wickstead',0,35,4700,'pixel/heads/barn_spider')];
 if(c===SCN.adv)T.held=[H('buckers','Ogre Buckers','Hobb\u2019s Fell',64,150,31000,'pixel/heads/ogre_bucker'),H('boars','Camp Boars','Hobb\u2019s Fell',150,150,26000,'pixel/heads/camp_boar',{cache:'Lost Traveler\u2019s Trunk'}),H('hoods','Turncoats','Wickstead',5,12,4700,'pixel/heads/turncoat')]}
const PURSE=()=>SC.purse;
function pay(n){SC.purse+=n;E.flash=n>0;top3()}
const lootVal=()=>INV.bag.filter(b=>['rat_tail','small_fang','bones'].includes(b.id)).reduce((a,b)=>a+b.v*b.q,0);
const complete=t=>t.have>=t.need,claimable=()=>SC.town?T.held.filter(complete):[];
/* the one place a reward is paid: the task list, the report, the badge, the purse, the counter and the Inventory all read what it changes */
function claim(t){if(!T.held.includes(t)||!complete(t)||!SC.town)return;T.held=T.held.filter(q=>q!==t);T.got[t.id]=1;if(!t.free)T.paid++;if(t.cache&&E.board==='new')T.cached=true;
 if(t.id==='rats'){const o=INV.bag.find(b=>b.id==='copper_ore');if(o)o.q+=4;INV.bag.push({id:'silk_thread',n:'Silk Thread',v:55,icon:'hearthfire/items/silk_thread',q:1,kind:'material'})}pay(t.pay)}
const cacheState=()=>T.cached?'Claimed':claimable().some(t=>t.cache)?'Ready to Claim':'Not Claimed';
/* the server's day ends at 00:00 UTC */
const resetIn=()=>{const m=1440-Math.floor(Date.now()/6e4)%1440;return Math.floor(m/60)+'h '+m%60+'m'};
const paidTip=()=>HK.tipHtml({name:'Rewards Claimed',sub:'Hunting Tasks'},HK.tr('Limit','3 per hero each day')+HK.tr('Resets In',resetIn())+HK.tr('Suggested Actions','Not Counted')+HK.tr('First Giant Rats Task','Not Counted'));
function recs(k){const g=GROUND[k],n=HEROES.filter(h=>!h.hid).length,lv=Math.min(...HEROES.filter(h=>!h.hid).map(h=>h.lv));return {g,n,lvOk:lv>=g.lv[0],pOk:n>=g.party}}
function taskRows(){const R=[],town=!!SC.town;const add=(gr,id,ic,pxl,t,s,b,fn,x)=>R.push(Object.assign({gr,id,ic,px:pxl,t,s,b,fn},x||{}));
 const held=T.held,here=t=>t.ground===SC.name;
 const tam=t=>{const d=complete(t),c=d&&town;add(c?'claim':'hunt','t-'+t.id,IC(t.ic),1,t.n+(c?' Defeated':''),c?fmt(t.pay)+' gp':d?'Pays When the Hunt Ends':here(t)?'':t.ground,c?'Claim':null,()=>gone('t-'+t.id,()=>claim(t)),{n:d?'Complete':t.have+' / '+t.need,p:t.have/t.need,ok:d,tip:t})};
 if(town){held.filter(complete).forEach(tam);const S=(...a)=>add('do',...a);
  if(T.recruit)S('recruit',HEROI,1,'Recruit Heroes','3 Heroes Available','Recruit',()=>gone('recruit',recruit));
  if(T.equip)S('equip',IC('pixel/items/bronze_helm'),1,'Equip an Upgrade','Bronze Helm','View',()=>{picked=INV.bag.find(b=>b.id==='bronze_helm')||null;inv(true)});
  if(T.sell)S('sell',IC('hearthfire/items/rat_tail'),0,'Sell Hunt Loot',fmt(lootVal())+' gp','Sell',()=>gone('sell',()=>{const v=lootVal();INV.bag=INV.bag.filter(b=>!['rat_tail','small_fang','bones'].includes(b.id));T.sell=false;pay(v);if(invOpen)inv(true)}));
  if(T.travel&&!T.recruit)S('go',MAPI(),1,'Recommended Hunt',SC.ten?GROUND.thicket.n:GROUND.sewer.n,'Travel',()=>go(SC.ten?'fell':'sewer'));
  if(T.bless)S('bless',IC('pixel/abilities/protective_ward'),1,'Receive a Blessing','Free Until Level 30','Bless',()=>gone('bless',()=>{T.bless=0;top3()}));
  if(T.want){const c=200*4,m=c-PURSE();S('want',IC('hearthfire/weapons/iron_sword'),0,'Buy Iron Weapons',m>0?'Need '+fmt(m)+' More gp':fmt(c)+' gp',m>0?null:'Buy',()=>gone('want',()=>{T.want=false;pay(-c)}),{no:m>0,n:''})}
  held.filter(t=>!complete(t)).forEach(tam)}
 else{held.filter(here).sort((a,b)=>complete(a)-complete(b)).forEach(tam);held.filter(t=>!here(t)).forEach(tam)}
 return R}
const going=new Set();
function gone(id,fn){const n=document.querySelectorAll(`#stage [data-t="${id}"]`);if(going.has(id))return;const done=()=>{going.delete(id);fn();refresh()};if(!n.length||!n[0].offsetParent&&!(n[1]&&n[1].offsetParent)){done();return}going.add(id);n.forEach(x=>x.classList.add('gone'));setTimeout(done,560)}
const GN={claim:'Ready to Claim',do:'Suggested Actions',hunt:'Hunting Tasks'};
function tasks(){const h=$('tasks');h.innerHTML='';h.className='qp'+(E.tl?'':' shut');const R=taskRows();
 const hd=el('div','qh',`<span>Tasks</span><span class="g"></span>${(q=>q?`<span class="one">${q.t}<b>${q.n}</b></span>`:'')(R.find(r=>r.gr==='hunt'))}`);const c=el('span','cell');c.style.backgroundImage=`url(${HP.minus})`;c.title='Minimize Tasks';c.onclick=()=>showTasks(false);hd.appendChild(c);h.appendChild(hd);
 const L=el('div','l');for(const gr of ['claim','do','hunt']){let G2=R.filter(r=>r.gr===gr);if(!G2.length&&(gr!=='hunt'||!SC.town))continue;const head=el('div','grh '+gr,`<span>${GN[gr]}</span>${gr==='claim'?`<u>${G2.length}</u>`:''}<i></i>`);
  if(gr==='hunt'){const p=el('span','pd',`Rewards Claimed <b>${T.paid} / 3</b>`);HK.hover(p,paidTip);head.appendChild(p)}L.appendChild(head);const more=gr==='do'&&G2.length>4&&!T.all?G2.length-3:0;if(more)G2=G2.slice(0,3);
  G2.forEach(r=>{const d=el('div','tk'+(r.gr==='claim'?' cl':r.ok?' ok':'')+(!SC.town&&r.tip&&r.tip.ground!==SC.name?' off':''));d.dataset.t=r.id;d.innerHTML=`<img src="${r.ic}"${r.px?' class="p"':''} alt=""><div><div class="t">${r.t}</div>${r.s?`<div class="s${r.no?' no':''}">${r.s}</div>`:''}</div>`;
   if(r.b){const q=el('span','qb'+(r.gr==='claim'?' cb':''),r.b);q.onclick=r.fn;d.appendChild(q)}else d.appendChild(el('span','n',r.n||''));if(r.p!=null&&!r.b)d.appendChild(el('div','pg',`<i style="width:${Math.min(100,r.p*100)}%"></i>`));
   if(r.tip)HK.hover(d,()=>HK.tipHtml({icon:r.ic,px:true,name:r.tip.n,sub:r.tip.ground},HK.tr('Defeated',r.tip.have+' / '+r.tip.need)+HK.tr('Pays',`<span class="gold">${fmt(r.tip.pay)} gp</span>`)+(r.tip.good?HK.tr('Also Pays',r.tip.good):'')+(r.tip.cache&&E.board==='new'?HK.tr('Daily Cache',r.tip.cache):'')));L.appendChild(d)});
  if(more){const m=el('div','mr',`Show ${more} More`);m.onclick=()=>{T.all=true;tasks();place()};L.appendChild(m)}
  if(gr==='hunt'&&!G2.length)L.appendChild(el('div','empty',T.paid>=3?'Daily Limit Reached':'No Hunting Tasks Held'))}
 h.appendChild(L);
 const f=el('div','tks'),o=el('span','lk','Task Board');o.onclick=()=>board(!E.tb);if(SC.town||E.board==='new')f.appendChild(o);const cs=cacheState();if(E.board==='new'&&SC.lv>=10)f.appendChild(el('span','dc',`Daily Cache: <b class="${cs==='Ready to Claim'?'rdy':''}">${cs}</b>`));if(f.firstChild)h.appendChild(f)}
/* the list lives behind one icon in the top bar; its badge counts rewards ready to claim, nothing else */
const TASKI=px(16,16,r=>{r(2,1,12,15,K);r(3,2,10,13,'#d8c49a');r(3,2,10,1,'#f3e8c8');r(12,3,1,12,'#a8906a');r(3,14,10,1,'#a8906a');r(5,0,6,3,K);r(6,0,4,2,'#c9953f');r(6,0,4,1,'#ffd994');
 for(const y of [5,10]){r(8,y+1,4,1,'#5e4a2c');r(8,y+3,3,1,'#8a744c')}r(3,6,1,2,'#2f7a2c');r(4,7,1,2,'#2f7a2c');r(5,6,1,2,'#2f7a2c');r(6,5,1,2,'#2f7a2c');r(4,11,3,3,'#5e4a2c');r(5,12,1,1,'#f3e8c8')});
const readyN=()=>claimable().length;
function showTasks(on){E.tl=on;top3();tasks();hrep();place()}
function taskIcon(){const R=taskRows(),n=readyN(),todo=R.filter(r=>r.gr==='do').length,cur=!SC.town&&R.find(r=>r.p!=null&&r.tip.ground===SC.name);const d=el('div','tb tki'+(E.tl?' on':''),`<img src="${TASKI}" alt="Tasks">${n?`<u>${n}</u>`:''}${cur?`<i class="${cur.ok?'ok':''}"><s style="width:${Math.min(100,cur.p*100)}%"></s></i>`:''}`);
 if(n>(E.tn||0))d.classList.add('new');E.tn=n;d.onclick=()=>{const t=$('tasks');showTasks(!E.tl||t.offsetParent===null)};
 HK.hover(d,()=>HK.tipHtml({name:'Tasks'},(SC.town?HK.tr('Ready to Claim',n,n?'gold':'')+HK.tr('Suggested Actions',todo):'')+HK.tr('Hunting Tasks',T.held.filter(t=>!SC.town||!complete(t)).length)+(cur?HK.rule+HK.tr(cur.t,cur.ok?'<span class="pos">Complete</span>':cur.n):'')));return d}
/* Tamsin's board, a window you open */
function board(on){E.tb=on;const h=$('tally2');h.style.display=on?'block':'none';if(!on)return;h.innerHTML='';const nw=E.board==='new';
 const all=[['wolves','Gray Wolves','Meadowbrook Thicket, Levels 8\u201314',20,3800,''].concat(nw?['Lost Traveler\u2019s Trunk']:[]),['king','Rat King','The Sewer, Levels '+band(GROUND.sewer),5,4700,'3 Silk Thread'],['briar','Briarcoat Wolves','Meadowbrook Thicket, Levels 8\u201314',12,5600,'']].concat(nw?[['spiders','Barn Spiders','Wickstead, Levels 13\u201322',35,4700,'']]:[]);
 const w=HK.window({title:'Task Board',w:600,h:150+all.length*54+(nw?0:0),controls:['close']});w.win.classList.add('shadow');w.ctl.close.onclick=()=>board(false);
 w.body.appendChild(el('div','day',`<span class="pd">Rewards Claimed <b>${T.paid} / 3</b></span>${nw?`<span>Daily Cache: <b>${cacheState()}</b></span>`:''}<span>Tasks Held <b>${T.held.length} / 3</b></span>`));HK.hover(w.body.querySelector('.pd'),paidTip);
 all.forEach(([id,n,g,need,p,good,ca])=>{const has=T.held.find(t=>t.id===id),full=T.held.length>=3;const r=el('div','bd',`<div><b>${n} \u00d7${need}</b>${g}</div><div><span class="gold">${fmt(p)} gp</span>${good?'<br>'+good:''}${ca?`<br><span class="ca">${ca}</span>`:''}</div>`);
  const can=!has&&!full&&(SC.town||nw);const b=HK.btn(has?has.have+' / '+has.need:'Take',{off:!can,on:can?()=>{T.held.push({id,n,ground:g.split(',')[0],have:0,need,pay:p,good,cache:ca,ic:{wolves:'pixel/heads/gray_wolf',king:'pixel/heads/rat_king',briar:'pixel/heads/briarcoat_wolf',spiders:'pixel/heads/barn_spider'}[id]});refresh();board(true)}:null});if(!has&&full)b.title='3 Tasks Held';r.appendChild(b);w.body.appendChild(r)});
 h.appendChild(w.win)}

/* ══ the top bar in town ══ */
function top3(){const P=$('tparty');P.innerHTML='';P.className='bar';const nar=$('stage').classList.contains('nar');
 HEROES.forEach((h,i)=>{if(h.hid)return;const on=i===view,d=el('div','pc'+(on?' on':''));const po=el('div','po');po.style.backgroundImage=`url(${on?PX.s2Eq[0]:PX.s2[0]})`;po.append(bust(sheets[h.k]),el('b',null,h.lv));d.appendChild(po);const r=el('div');r.innerHTML=`<div class="nm">${h.n}</div><div class="stm"><i style="background-image:url(${HP.pip.stam})"></i>${span(h.stam)}</div>`;
  d.appendChild(r);HK.hover(d,()=>HK.tipHtml({name:h.n,sub:'Level '+h.lv+' '+h.role},HK.tr('Activity','Idle')+HK.tr('Location','Havora, Great Hearth')+(on?HK.tr('Selected','Yes'):'')+HK.rule+HK.tr('Stamina',span(h.stam)+' of 10h')+HK.tr('Health',vit(h.hp))+HK.tr('Mana',vit(h.mp))+HK.tr('XP to Level '+(h.lv+1),100-Math.floor(h.xp)+'%')));
  d.onclick=()=>{view=i;crest();top3();if(invOpen)inv(true);live(true)};P.appendChild(d)});
 if(SC.solo){for(let i=0;i<3;i++){const d=el('div','pc open ready');const po=el('div','po');po.style.backgroundImage=`url(${PX.s2[0]})`;d.appendChild(po);d.title='Recruit Heroes';d.onclick=()=>gone('recruit',recruit);P.appendChild(d)}}
 const C=$('tplace');C.innerHTML='';C.className='bar';C.appendChild(el('div','loc',`<img src="${CREST}" alt="">HAVORA`));[['Town',TOWN,1],['Home',HOME,0]].forEach(([n,ic,on])=>{const b=el('div','tb'+(on?' on':''),`<img src="${ic}" alt="">${n}`);C.appendChild(b)});
 const R=$('tright');R.innerHTML='';const b=el('div','bar');b.appendChild(taskIcon());
 b.appendChild(el('div','tb',`<img src="${HEROI}" alt="">Heroes`));const g=el('div','gold1'+(E.flash?' flash':''),`<img src="${COIN()}" style="image-rendering:pixelated" alt="">${fmt(PURSE())}`);g.title='Gold';b.appendChild(g);R.appendChild(b);E.flash=false;place()}
function recruit(){SC.solo=0;T.recruit=false;pmode='own';const v=view;HEROES=heroes(false);applyParty();BY={};HEROES.forEach(h=>BY[h.k]=h);HEROES.forEach(h=>{h.lv=SC.lv;h.sk=SC.lv===5?4:0;h.hp[0]=h.hp[1];h.mp[0]=h.mp[1];h.xp=0});view=0;E.lit=performance.now();stand();crest();refresh()}
function go(k){if(k==='sewer'&&['first','after'].includes(E.scene)){k='depth';SCN.depth.purse=SC.purse}E.rep=false;inv(false);board(false);scene(k)}
function refresh(){top3();tasks();hrep();if(invOpen)inv(true);place()}

/* ══ the quiet Hunt Analyzer: same numbers, no window frame ══ */
const stats0=stats;stats=function(){const W0=HK.window;HK.window=o=>{const win=el('div','qp qa'),h=el('div','qh',`<span>${o.title}</span><span class="g"></span>`),m=el('span','cell');m.style.backgroundImage=`url(${statsMin?HP.plus:HP.minus})`;h.appendChild(m);const body=el('div','body');win.append(h,body);return {win,body,ctl:{minimize:m},pad:0}};try{stats0()}finally{HK.window=W0}
 document.querySelectorAll('#stats .foot .pbtn').forEach(b=>{if(b.textContent==='Hunt Prep')b.title='Hunt Prep (P)'})};
sizeStats=function(){};

/* ══ chat: the see-through box ══ */
const CH=['All','Global','Trade','Party','Clan','System'],CC={Global:'w',Trade:'q',Party:'p',Clan:'c',System:'y'},SAYS=['Global','Trade','Party','Clan'];
const store=(k,d)=>{try{return Object.assign(d,JSON.parse(localStorage.getItem(k)))}catch(e){return d}},keepS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let seen={},CP=null,back=0,blocked=new Set();try{CP=JSON.parse(localStorage.getItem('hr-early-chat'))}catch(e){}
const CO=store('hr-early-chatset',{op:66,time:true});
/* example time runs on from the scene's last line */
let t0c=0,tb0=0;const setClock=()=>{const l=[...chat].reverse().find(m=>m[4]),q=(l?l[4]:'4:00').split(':');tb0=+q[0]*60+ +q[1]+1;t0c=Date.now()};const clock2=()=>{const m=tb0+Math.floor((Date.now()-t0c)/6e4);return (Math.floor(m/60)-1)%12+1+':'+String(m%60).padStart(2,'0')};
const lineIn=k=>chat.filter(m=>(k==='All'||m[1]===k)&&!blocked.has(m[2]));
const newIn=k=>k===E.ct||E.ct==='All'||k==='All'?0:Math.max(0,lineIn(k).length-(seen[k]||0));
const readAll=()=>{for(const k of CH)if(k===E.ct||E.ct==='All')seen[k]=lineIn(k).length;if(E.ct!=='All')seen.All=chat.length};
const mineN=n=>HEROES.some(h=>h.n===n);
function chatBox(focus){const c=$('chat'),pl=$('chatp');const tot=chat.length-(seen.All||0);const hidden=E.chat&&$('stage').classList.contains('noc');const on=E.chat&&!hidden;pl.className='qp'+(on?'':' on');pl.innerHTML=`Chat${tot>0?`<u>${tot}</u>`:''}<kbd>Enter</kbd>`;pl.onclick=()=>openChat();if(!on){c.className='qp';if(unread!==tot){unread=tot;feedT();dock()}return}
 if(unread){unread=0;feedT();dock()}const keep=$('say')?$('say').value:'',had=document.activeElement===$('say');const cw=(CP||chatHome()).w,wide=cw>=470;const newN={};CH.forEach(k=>newN[k]=newIn(k));readAll();seen.All=chat.length;
 c.className='qp on'+(CO.time?'':' notime');c.style.setProperty('--qa',CO.op/100);c.style.setProperty('--qh',Math.min(.96,CO.op/100+.14));c.innerHTML='';const tb=el('div','tabs2');CH.forEach(k=>{const n=newN[k],t=el('span','ct '+(CC[k]||'')+(k===E.ct?' on':'')+(n?' un':''),k+(n?wide?`<u>${n>99?'99+':n}</u>`:'<u class="d"></u>':''));if(n)t.title=n+' Unread';t.onclick=()=>{E.ct=k;back=0;if(SAYS.includes(k))E.cs=k;chatBox(1)};tb.appendChild(t)});
 tb.appendChild(el('span','fl'));const st=el('span','qx');st.innerHTML='<i class="cog"></i>';st.title='Chat Settings';st.onclick=e=>{e.stopPropagation();chatSet(!$('cset'))};tb.appendChild(st);const big=isBig(),m=el('span','qx mx');m.innerHTML=big?'<i class="sm"></i>':'<i></i>';m.title=big?'Smaller Chat':'Larger Chat';m.onclick=()=>{if(big)CP=null;else CP=chatBig();saveChat();chatBox()};tb.appendChild(m);const x=el('span','qx','\u00d7');x.title='Close';x.onclick=()=>{E.chat=false;chatBox()};tb.appendChild(x);c.appendChild(tb);
 /* the newest line always sits on the input field; older lines stack upward */
 const ms=el('div','msgs'),L=lineIn(E.ct);ms.appendChild(el('div','top'));L.forEach(m=>{m[4]=m[4]||clock2();const d=el('div','ln'+(m[0]==='y'?' y':''));d.innerHTML=`<span class="t">${m[4]}</span>${E.ct==='All'&&m[1]!=='System'?`<span class="${m[0]}">[${m[1]}]</span> `:''}`;if(m[2]){const b=el('b',m[0]+(mineN(m[2])?'':' nm'));b.textContent=m[2];if(!mineN(m[2]))b.onclick=e=>{e.stopPropagation();playerMenu(m[2],e.clientX,e.clientY)};d.append(b,': ')}d.insertAdjacentHTML('beforeend',m[3]);ms.appendChild(d)});if(!L.length)ms.appendChild(el('div','ln none',`No ${E.ct==='All'?'':E.ct+' '}messages yet.`));c.appendChild(ms);
 const jump=el('div','jump','Newest Messages');jump.onclick=()=>{back=0;ms.scrollTop=1e6;jump.classList.remove('on')};c.appendChild(jump);ms.onscroll=()=>{if(c._drag)return;back=Math.max(0,ms.scrollHeight-ms.clientHeight-ms.scrollTop);if(back<4)back=0;jump.classList.toggle('on',back>40)};
 const sy=el('div','say'),to=E.cs[0]==='@'?E.cs.slice(1):null;const b=el('span','ch '+(to?'h':CC[E.cs]),to||E.cs);b.title='Change Channel';b.onclick=()=>{E.cs=SAYS[(SAYS.indexOf(E.cs)+1)%4];chatBox(1)};const i=el('input');i.id='say';i.placeholder=`Send a message to ${to||E.cs}\u2026`;i.value=keep;i.spellcheck=false;i.maxLength=240;
 i.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')i.blur();if(e.key==='Enter'){const v=i.value.trim();if(!v){i.blur();return}back=0;const s=v.replace(/</g,'&lt;');chat.push(to?['h','To '+to,HEROES[view].n,s,clock2()]:[CC[E.cs],E.cs,HEROES[view].n,s,clock2()]);i.value='';if(to)E.ct='All';chatBox(1)}};sy.append(b,i);c.append(sy,el('i','grip'));
 ['n','s','e','w','ne','nw','se','sw'].forEach(g=>{const n=el('i','gr '+g);n.onmousedown=e=>dragChat(e,g);c.appendChild(n)});tb.onmousedown=e=>{if(!e.target.closest('.ct,.qx'))dragChat(e,'move')};placeChat();toBack();if(focus||had)i.focus()}
/* what is being read stays put while the box changes size: the distance from the newest line is kept */
const toBack=()=>{const m=$('chat').querySelector('.msgs');if(m)m.scrollTop=m.scrollHeight-m.clientHeight-back};
function chatSet(on){const o=$('cset');if(o)o.remove();if(!on)return;const d=el('div','qp pm');d.id='cset';d.innerHTML=`<div class="qh"><span>Chat Settings</span></div><label>Background Opacity <b>${CO.op}%</b><input type="range" min="20" max="95" step="5" value="${CO.op}"></label><label class="ck">Timestamps<span class="sw1${CO.time?' on':''}"></span></label>`;
 d.querySelector('input').oninput=e=>{CO.op=+e.target.value;d.querySelector('b').textContent=CO.op+'%';keepS('hr-early-chatset',CO);const c=$('chat');c.style.setProperty('--qa',CO.op/100);c.style.setProperty('--qh',Math.min(.96,CO.op/100+.14))};
 d.querySelector('.sw1').onclick=e=>{CO.time=!CO.time;keepS('hr-early-chatset',CO);e.target.classList.toggle('on',CO.time);$('chat').classList.toggle('notime',!CO.time);toBack()};$('stage').appendChild(d);const r=$('chat');d.style.left=Math.min($('stage').clientWidth-d.offsetWidth-8,r.offsetLeft+r.offsetWidth+6)+'px';d.style.top=Math.max(8,r.offsetTop)+'px'}
/* a player's name, in chat or in the world: the actions the game already has (src/social) */
function playerMenu(n,X,Y){shutMenu();const f=FOLK.find(q=>q.n===n),d=el('div','qp pm');d.id='pmenu';d.innerHTML=`<div class="qh"><span>${n}</span>${f?`<small>Level ${f.lv}</small>`:''}</div>`;const say=t=>{chat.push(['y','System','',t,clock2()]);chatBox()};
 [['Whisper',()=>{E.cs='@'+n;E.chat=true;chatBox(1)}],['Invite to Party',()=>say(`Invite sent to ${n}.`)],['Add Friend',()=>say(`Friend request sent to ${n}.`)],['Inspect',()=>say(f?`${n}: Level ${f.lv}.`:`${n} is offline.`)],['Block',()=>{blocked.add(n);say(`${n} is blocked.`)},1],['Report',()=>say('Report sent.')]].forEach(([t,fn,sep])=>{const o=el('div','o'+(sep?' sep':''),t);o.onclick=e=>{e.stopPropagation();shutMenu();fn()};d.appendChild(o)});
 $('stage').appendChild(d);const s=$('stage').getBoundingClientRect();d.style.left=Math.min(s.width-d.offsetWidth-6,X-s.left+4)+'px';d.style.top=Math.max(6,Math.min(s.height-d.offsetHeight-6,Y-s.top-8))+'px'}
const shutMenu=()=>{const p=$('pmenu');if(p)p.remove()};
addEventListener('mousedown',e=>{if(!e.target.closest('#pmenu'))shutMenu();if(!e.target.closest('#cset,.qx'))chatSet(false)});
/* a busy channel, for the busy town: a new line every few seconds */
const TALK=[['w','Global','Persephone Vale','Meadowbrook Thicket is quiet tonight.'],['q','Trade','Tobin','Selling Bronze Platelegs, 130 gp.'],['p','Party','Rook','Ready when you are.'],['q','Trade','Marguerite Ashdown','Buying Copper Ore, 14 gp each.'],['w','Global','Corvin','Which hall is raising a raffle?'],['c','Clan','Ingrid Stormhollow','Two seats left for the Rat King.'],['w','Global','Bartholomew Ironwood','A longer line, to show how a message wraps to a second row and still sits right above the input field.']];let tk=0;
setInterval(()=>{if(!SC||!SC.talk||E.mute)return;const m=TALK[tk++%TALK.length].slice();m[4]=clock2();chat.push(m);chatBox()},4200);
function openChat(){E.chat=true;if($('stage').classList.contains('noc')){inv(false);board(false);if(E.rep){E.rep=false;hrep()}}place();chatBox(1)}
/* the small box is the starting size on every screen. It stands clear of the action bar: above it at 1366, beside it on a wide screen */
function chatHome(){const st=$('stage'),H=st.clientHeight,w=380,h=196,cr=$('crest').firstChild,side=cr&&cr.getBoundingClientRect().left-st.getBoundingClientRect().left>14+w+8,low=side?14:(cr?cr.offsetHeight:128)+22;const by=SC.town?low:Math.max(side?0:0,$('feed').offsetHeight+28,side?0:low);return {x:14,y:H-by-h,w,h}}
const saveChat=()=>{try{CP?localStorage.setItem('hr-early-chat',JSON.stringify(CP)):localStorage.removeItem('hr-early-chat')}catch(e){}};
const chatBig=()=>{const h=chatHome(),st=$('stage'),w=Math.round(Math.max(520,Math.min(720,st.clientWidth*.4))),H=Math.round(Math.max(330,st.clientHeight*.5)),cr=$('crest').firstChild,b=Math.min(h.y+h.h,cr&&14+w+8>cr.getBoundingClientRect().left-st.getBoundingClientRect().left?st.clientHeight-cr.offsetHeight-22:1e4);return {x:14,y:Math.max(10,b-H),w,h:Math.min(H,b-10)}};
const isBig=()=>!!CP&&CP.w>=500&&CP.h>=320;
function placeChat(){const p=CP||chatHome(),c=$('chat'),st=$('stage');const w=Math.min(p.w,st.clientWidth),h=Math.min(p.h,st.clientHeight);c.style.width=w+'px';c.style.height=h+'px';c.style.left=Math.max(0,Math.min(st.clientWidth-w,p.x))+'px';c.style.top=Math.max(0,Math.min(st.clientHeight-h,p.y))+'px'}
function dragChat(e,g){e.preventDefault();const c=$('chat'),o={x:c.offsetLeft,y:c.offsetTop,w:c.offsetWidth,h:c.offsetHeight},sx=e.clientX,sy=e.clientY;c._drag=true;
 const mv=v=>{const dx=v.clientX-sx,dy=v.clientY-sy,p=Object.assign({},o);if(g==='move'){p.x+=dx;p.y+=dy}else{if(g.includes('e'))p.w=Math.max(320,o.w+dx);if(g.includes('s'))p.h=Math.max(130,o.h+dy);if(g.includes('w')){p.w=Math.max(320,o.w-dx);p.x=o.x+o.w-p.w}if(g.includes('n')){p.h=Math.max(130,o.h-dy);p.y=o.y+o.h-p.h}}if(g!=='move'){const st=$('stage'),W=st.clientWidth,H=st.clientHeight;if(p.x<0){p.w+=p.x;p.x=0}if(p.y<0){p.h+=p.y;p.y=0}p.w=Math.min(p.w,W-p.x);p.h=Math.min(p.h,H-p.y)}CP=p;placeChat();toBack()};
 const up=()=>{removeEventListener('mousemove',mv);removeEventListener('mouseup',up);c.classList.remove('drag');c._drag=false;saveChat();chatBox()};c.classList.add('drag');addEventListener('mousemove',mv);addEventListener('mouseup',up)}
const feed0=feed;function feedT(){feed0();const t=[...document.querySelectorAll('#feed .tab')].find(x=>x.textContent.startsWith('Chat'));if(t)t.onclick=()=>{E.chat?(E.chat=false,chatBox()):openChat()}}feed=function(){if(feedTab==='chat'){feedTab='loot';openChat()}feedT();if(E.chat&&!$('chat')._drag)chatBox()};

/* ══ menu block: zoom sits on it, at the left end of the online line ══ */
const dock0=dock;dock=function(){dock0();const on=$('dock').querySelector('.on');if(on)on.innerHTML=on.innerHTML.replace(/ Online$/,' Players Online');const z=el('div','zm');[['minus','Zoom Out'],['plus','Zoom In']].forEach(([k,t])=>{const c=el('span','cell');c.style.backgroundImage=`url(${HP[k]})`;c.title=t;z.appendChild(c)});z.style.bottom=($('dock').querySelector('.dkp').offsetHeight+3+(SC.event&&$('stage').classList.contains('nar')?20:0))+'px';$('dock').appendChild(z)};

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
/* Depth is introduced here, in The Sewer, at the first advance: the Hunting Depth prototype's own notice, copied unchanged. +4% is The Sewer's Depth 2 */
function moment(on){let m=$('moment');if(m)m.remove();if(!on)return;m=el('div','shadow');m.id='moment';m.appendChild(el('div','mt','Depth 2/20 Reached'));const b=depthBar(400,{start:2,deep:2});b.style.margin='0 auto 8px';m.append(b,HK.row('XP per Kill','+4%'),el('p',null,'Your party advances to greater Depths as it defeats monsters comfortably. Monsters become stronger, and rewards increase.'));const mb=el('div','mb');mb.append(HK.btn('View Hunting Depth',{on:()=>moment(false)}),HK.btn('Close',{on:()=>moment(false)}));m.appendChild(mb);$('hud').appendChild(m)}
/* ══ the Hunt Report after a first hunt ══ */
const repW=()=>Math.min(1006,$('stage').clientWidth-14-250-14-14-16);
const LOOT=[['hearthfire/items/rat_tail','Rat Tail',38,6],['hearthfire/items/bones','Bones',29,1],['hearthfire/items/small_fang','Small Fang',7,15],['pixel/items/bronze_helm','Bronze Helm',1,60,'uncommon']];
/* the party stage: the first hero in the level-up light, the three to come as dark shapes that fill with color once recruited */
const STAGE=[['aldric','',52],['brannoc','Tank',142],['maela','Healer',206],['tamsin','Ranger',270]];
function partyStage(){const Z=2,W=328,H=112,c=el('canvas','pst');c.width=W/Z;c.height=H/Z;const x=c.getContext('2d'),w=W/Z,h=H/Z,gy=h-9;const P=(col,X,Y,A,B)=>{x.fillStyle=col;x.fillRect(Math.round(X),Math.round(Y),A,B)};const tmp=el('canvas');tmp.width=tmp.height=64;const tc=tmp.getContext('2d',{willReadFrequently:true});let tk=-1;
 const fr=(k,f,mode)=>{const s=sheets[k],r=s.rows['idle:s'];tc.globalCompositeOperation='source-over';tc.clearRect(0,0,64,64);tc.drawImage(s.img,(f%r.n)*s.fw,r.row*s.fh,s.fw,s.fh,0,0,64,64);if(mode){tc.globalCompositeOperation='source-in';tc.fillStyle=mode;tc.fillRect(0,0,64,64)}return tmp};
 const draw=now=>{if(!c.isConnected&&tk>=0)return;requestAnimationFrame(draw);const k=Math.floor(now/110);if(k===tk||!sheets.aldric)return;tk=k;const t=calm?0:now/1000,own=!SC.solo,lit=own?(now-(E.lit||0))/1000:-1;x.clearRect(0,0,w,h);
  /* light: square steps of gold rising behind the hero, brightest at the feet */
  const hx=STAGE[0][2]/Z;for(let i=0;i<9;i++){const d=Math.abs(i-4),top=2+d*d*1.5+(calm?0:Math.sin(t*1.3+i*1.9)*2.5),a=[.62,.5,.34,.2,.09][d];for(let y=Math.round(top);y<gy;y+=2){const u=(y-top)/(gy-top);x.globalAlpha=a*(.35+.65*Math.floor(u*5)/4);P('#ffc64e',hx-18+i*4,y,4,2)}}x.globalAlpha=1;
  if(!calm)for(let i=0;i<9;i++){const u=(t*.24+i*.37)%1,X=hx-17+((i*13)%35)+Math.sin(t+i)*1.5;x.globalAlpha=u<.8?.85:.85*(1-(u-.8)*5);P(i%3?'#ffd994':'#fff3d6',X,gy-3-u*52,1,1)}x.globalAlpha=1;
  P('#050607',2,gy,w-4,5);P('#4b525a',3,gy+1,w-6,1);P('#2c3137',3,gy+2,w-6,2);for(let i=30;i<w-4;i+=33)P('#171a1d',i,gy+1,1,3);P('#8f7445',hx-19,gy+1,38,1);P('#e6c986',hx-12,gy+1,24,1);
  STAGE.forEach(([k,,X],i)=>{const px=X/Z-32,py=gy+2-58,on=!i||own&&(calm||lit>i*.32);const f=calm?0:Math.floor(t*(3.8+i*.4)+i*1.7);if(!on){for(const [a,b] of [[-1,0],[1,0],[0,-1]])x.drawImage(fr(k,f,'#8f7445'),px+a,py+b);x.drawImage(fr(k,f,'#20242a'),px,py);return}
   if(i&&!calm&&lit<i*.32+.35){x.drawImage(fr(k,f,'#ffe2a6'),px,py);return}x.drawImage(fr(k,f),px,py)})};
 requestAnimationFrame(draw);const d=el('div','stg2');d.appendChild(c);STAGE.forEach(([k,role,X])=>{const h=HEROES.find(q=>q.k===k),l=el('span',(SC.solo&&role?'':'on'),SC.solo&&role?role:h?h.n:'');l.style.left=X+'px';d.appendChild(l)});return d}
let ask=0;
function travelBtn(k){const {g,n}=recs(k),sure=ask>Date.now();const b=HK.btn(SC.solo&&sure?'Travel With 1 Hero':'Travel to '+g.n,{sel:!SC.solo,on:()=>{if(SC.solo&&ask<Date.now()){ask=Date.now()+5000;hrep();setTimeout(()=>E.rep&&hrep(),5050);return}ask=0;go(k)}});return b}
function hrep(){const h=$('hrep');h.className=E.rep?'on':'';if(!E.rep){h.innerHTML='';return}h.innerHTML='';const loot=LOOT.reduce((a,l)=>a+l[2]*l[3],0),gold=421,sup=36,net=loot+gold-sup;
 const st=$('stage'),iw=st.clientWidth;const W=repW(),invW=invOpen?($('inv').querySelector('.win')||{offsetWidth:838}).offsetWidth+(picked?paneW()+4:0):0;E.mini=invOpen&&14+W+8+invW+12+272+14>iw;
 const shelf=n=>{const s=el('div','shelf');LOOT.forEach(l=>s.appendChild(HK.slot({icon:IC(l[0]),q:l[2]>1?l[2]:null,rarity:l[4],tip:()=>HK.tipHtml({icon:IC(l[0]),name:l[1],sub:l[4]?'Uncommon':'Common'},HK.tr('Quantity',l[2])+HK.tr('Value',`<span class="gold">${fmt(l[2]*l[3])} gp</span>`))})));for(let i=LOOT.length;i<n;i++)s.appendChild(HK.slot({}));return s};
 if(E.mini){const nar=st.classList.contains('nar')&&picked;const q=el('div','qp mini');if(nar)q.style.width='158px';q.innerHTML='<div class="qh"><span>Hunt Report</span></div>';const i=el('div','in');i.append(el('div','pl','The Mill Cellar'));const s=shelf(4);if(nar)s.style.gridTemplateColumns='repeat(3,44px)';i.append(s,HK.row('Net Profit',`<span class="gold">${fmt(net)} gp</span>`),HK.row('Hero Level','1 \u2192 5'));const b=HK.btn('Open Report',{on:()=>{picked=null;inv(false)}});b.style.cssText='display:block;text-align:center;margin:8px 0 0';i.append(b);q.appendChild(i);h.appendChild(q);h.style.left='14px';h.style.top='66px';return}
 if(!SH.foreman_hobb)setTimeout(()=>E.rep&&!invOpen&&hrep(),300);const H=550;const w=HK.window({title:'Hunt Report',w:W,h:H,controls:['close']});w.win.classList.add('shadow');w.ctl.close.onclick=()=>{E.rep=false;refresh()};const b=w.body;
 b.appendChild(el('div','hdr',`<div><div class="kick">First Hunt Complete</div><div class="pl">The Mill Cellar</div><div class="ds">You\u2019re ready for a greater challenge.</div></div><div class="figs"><div class="fig"><div class="l">Time Hunted</div><div class="v">21m</div><div class="r">47 Kills</div></div><div class="fig"><div class="l">XP Gained</div><div class="v">388</div><div class="r">4 Levels Gained</div></div><div class="fig"><div class="l">Net Profit</div><div class="v" style="color:#efd28c">${fmt(net)}<small>gp</small></div><div class="r">${fmt(Math.round(net/21*60))} gp/h</div></div></div>`));
 const c=el('div','cols'),L=el('div'),R=el('div');const grp=(p,t,...n)=>{const g=el('div','grp');g.append(HK.sec(t),...n);p.appendChild(g);return g};
 const lg=grp(L,'Hunt Loot',shelf(6));lg.querySelector('.sec').insertAdjacentHTML('beforeend',`<span class="tot">${fmt(loot)} gp</span>`);
 grp(L,'Net Profit',HK.row('Loot Value',fmt(loot)+' gp'),HK.row('Gold Found',fmt(gold)+' gp'),HK.row('Supplies Used','\u2212'+fmt(sup)+' gp'));
 /* the task this hunt finished: same colors, same button and same claim as the Tasks list */
 const rt=T.held.find(t=>t.id==='rats'),tkc=el('div','tkc'+(rt?' cl':' got'));tkc.dataset.t='t-rats';tkc.innerHTML=`<img src="${IC('pixel/heads/drain_rat')}" alt=""><div><div class="t">Giant Rats Defeated</div><div class="s">420 gp, 4 Copper Ore, 1 Silk Thread</div></div>`;
 if(rt){const q=el('span','qb cb','Claim');q.onclick=()=>gone('t-rats',()=>claim(rt));tkc.appendChild(q)}else tkc.appendChild(el('span','n','Claimed'));const day=HK.row('Rewards Claimed Today',`${T.paid} / 3`);HK.hover(day,paidTip);
 grp(L,'Hunting Task',tkc,day,el('div','ex','Each hero can claim 3 hunting task rewards a day. This first task does not count.'));
 grp(L,'Statistics',HK.row('Damage Dealt','1,964'),HK.row('Damage Taken','212'));
 const tb=(hd,rows)=>el('table',null,'<tr>'+hd.map(x=>`<th>${x}</th>`).join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(x=>`<td>${x}</td>`).join('')+'</tr>').join(''));
 if(E.repFull)R.append(tb(['Creature','Kills','Damage Taken'],[['Giant Rat','47','212']]),tb(['Action','Damage','Share','DPS'],[['Attack','1,178','60%','0.9'],['Power Strike','786','40%','0.6']]),tb(['Skill','Before','After','XP Gained'],[['Melee','1','4','291'],['Defense','1','2','97']]),tb(['Supply','Used','Cost'],[['Cooked Shrimp','18',fmt(sup)+' gp']]));
 else{const n=el('div','next'),cv=el('canvas');cv.width=297;cv.height=74;const x=cv.getContext('2d');x.imageSmoothingEnabled=false;if(G.sewer){x.drawImage(G.sewer,760,298,297,74,0,0,297,74);[['slime',208,62],['cistern_spider',246,46],['culvert_bat',278,64]].forEach(([k,X,Y])=>{const s=SH[k];if(s){const r=s.rows['idle:w']||s.rows['idle:s'];x.drawImage(s.img,0,r.row*s.fh,s.fw,s.fh,X-s.fw/2,Y-s.fh+8,s.fw,s.fh)}})}n.appendChild(cv);
  const q=recs('sewer'),tx=el('div','tx',`<div class="k">Recommended Hunt</div><div class="n">${q.g.n}</div>`),a=el('div','go');a.appendChild(travelBtn('sewer'));tx.appendChild(a);
  const ok=(v,o)=>`<span class="${o?'met':'amb'}">${v}</span>`,rq=el('div','rq');rq.append(HK.row('Recommended Level',ok(band(q.g),q.lvOk)),HK.row('Recommended Party',ok(q.n+' / '+q.g.party+' Heroes',q.pOk)));tx.appendChild(rq);if(SC.solo)tx.appendChild(el('div','fr1'+(ask>Date.now()?' ask':''),ask>Date.now()?'Press again to travel with 1 hero.':'Recommended, not required.'));n.appendChild(tx);R.appendChild(n);
  const aw=el('div','await'+(SC.solo?'':' full')),tt=el('div','tt');aw.dataset.t='recruit';aw.append(partyStage(),tt);if(SC.solo){tt.innerHTML=`<div class="h">Your Party Awaits</div><p>You\u2019ve reached Level 5 and can now recruit three more heroes. Assemble your party and prepare for ${q.g.n}.</p>`;tt.appendChild(HK.btn('Recruit Heroes',{sel:true,on:()=>gone('recruit',recruit)}))}
  else{tt.innerHTML='<div class="h">Your Party Is Ready</div>';HEROES.forEach(o=>tt.appendChild(HK.row(o.n,'Level '+o.lv+' '+o.role)))}R.appendChild(aw);
  const ac=el('div','acl');[[IC('pixel/abilities/power_strike'),'Hero Level','1<i>\u2192</i>5'],[IC('pixel/items/practice_sword'),'Melee Skill','1<i>\u2192</i>4'],[HEROI,SC.solo?'Heroes Available':'Heroes Recruited','3'],[IC('pixel/heads/drain_rat'),'Giant Rats Defeated','9 / 9']].forEach(([ic,t,v],i)=>{const r=el('div','ach',`<img src="${ic}" class="p" alt=""><div><span>${t}</span><b>${v}</b></div>`);r.style.animationDelay=.15+i*.18+'s';ac.appendChild(r)});R.appendChild(ac)}
 c.append(L,R);b.appendChild(c);const f=el('div','foot');f.append(HK.btn('Open Inventory',{on:()=>inv(true)}),HK.btn(E.repFull?'Back to Summary':'View Statistics',{on:()=>{E.repFull=!E.repFull;hrep()}}),el('span','gr'),HK.btn('Close',{on:()=>{E.rep=false;refresh()}}));b.appendChild(f);h.appendChild(w.win);
 const tl=E.tl?iw-14-($('tasks').offsetWidth||272)-10:iw-36;h.style.left=Math.max(14,Math.round(invOpen?14:(tl-W)/2+4))+'px';h.style.top=Math.max(72,Math.round((st.clientHeight-184-H)/2+10))+'px';if(!E.shown){E.shown=true;h.classList.add('go')}}
const rep0=report;report=function(on){if(SC.town){E.rep=on;refresh();return}rep0(on)};

/* ══ who gives way to whom ══ */
function place(){const st=$('stage'),nar=st.classList.contains('nar'),iw=st.clientWidth,ih=st.clientHeight;st.classList.toggle('town',!!SC.town);st.classList.toggle('rep',E.rep&&!E.mini);
 if(SC.town){const p=$('tparty'),c=$('tplace');const l=Math.max((iw-c.offsetWidth)/2,14+p.offsetWidth+8);c.style.left=Math.round(l)+'px';c.style.transform='none'}
 const iv=$('inv').getBoundingClientRect(),W=invOpen?($('inv').querySelector('.win')||{}).offsetWidth||0:0,right=invOpen?$('inv').offsetLeft+W+(picked&&!nar?paneW()+4:0):0;const need=iw-14-(nar?250:272)-4;
 const bz=(invOpen&&right>need)||!!E.sb;if(bz&&!st.classList.contains('busy')&&E.tl){E.tl=false;st.classList.add('busy');tasks();const k=document.querySelector('.tki');if(k)k.classList.remove('on')}st.classList.toggle('busy',bz);st.classList.toggle('tight',!SC.town&&nar&&invOpen&&!!picked);st.classList.toggle('wide',!SC.town&&nar&&invOpen);$('stats').classList.toggle('tucked',!SC.town&&invOpen&&right>iw-14-(nar?272:372));
 const noc=(E.rep&&!E.mini&&iw<2300)||(invOpen&&iw<2300)||((E.tb||E.sb)&&iw<1500);if(noc!==st.classList.contains('noc')){st.classList.toggle('noc',noc);chatBox()}
 const t=$('tasks');let top=SC.town?64:($('stats').firstChild?($('stats').classList.contains('tucked')?44:14+$('stats').offsetHeight+10):14);const zt=$('dock').querySelector('.zm'),bot=zt?zt.getBoundingClientRect().top-st.getBoundingClientRect().top-8:ih-200;t.style.top=top+'px';const l=t.querySelector('.l'),dc=t.querySelector('.dc');if(!l)return;const room=bot-top;if(dc)dc.style.display=room<190?'none':'';const rest=t.offsetHeight-l.offsetHeight;const small=room<27+44+27;t.classList.toggle('roll',small);if(!small)l.style.maxHeight=Math.max(44,room-rest)+'px';t.style.visibility=!SC.town&&room<28?'hidden':'visible'}
/* nobody fights in town */
const castTick0=castTick;castTick=function(h,dt){if(!SC.town)castTick0(h,dt)};
let lt=0;const live0=live;live=function(f){live0(f);if(++lt%8===0||f)place()};
const crest0=crest;crest=function(){crest0()};
const scene0=scene;scene=function(k){const s=SCN[k]||SCN.first;if(k==='first')s.solo=1;pmode=s.solo?'new':'own';picked=null;invOpen=false;E.rep=!!s.rep;E.repFull=false;E.shown=false;E.scene=k;E.tl=false;E.tn=0;if(s.late){const L=JSON.parse(LATE);INV.equipped=L[0];INV.bag=L[1];Object.assign(WORN,L[2]);INV.bagSize=100;UNOPENED=[]}else earlyInv(s.ten);SC=s;seedTasks();E.chat=!!s.town;feedTab='loot';if(['first','after'].includes(k))s.purse=920;if(k==='ten'||k==='busy')s.purse=660;unread=0;$('stage').classList.toggle('town',!!s.town);
 moment(false);blocked.clear();shutMenu();chatSet(false);back=0;ask=0;scene0(k);if(s.names)HEROES.forEach(h=>h.n=s.names[h.k]||h.n);HEROES.forEach(h=>{if(!s.late)h.lv=s.lv;h.sk=s.lv===5?4:0;if(s.town){h.hp[0]=h.hp[1];h.mp[0]=h.mp[1];h.xp=s.solo?4:h.xp;h.eta=22}});chat=s.chat.map(m=>m.slice());setClock();fx=[];seen={};E.ct='All';E.cs='Global';if(!s.town){statsMin=!s.late;stats();party();sign()}else{view=0;party();sign()}stand();crest();inv(false);board(false);refresh();chatBox();if(s.moment)setTimeout(()=>SC===s&&moment(true),1600);document.querySelectorAll('#bar2 [data-e]').forEach(b=>b.classList.toggle('on',b.dataset.e===k))};

/* ══ review bar ══ */
(()=>{const b=$('bar2');const g=(t,l)=>{b.appendChild(el('b',null,t));l.forEach(([n,k,fn])=>{const x=el('button',null,n);if(k)x.dataset.e=k;x.onclick=fn||(()=>scene(k));b.appendChild(x)})};
 g('Scene',[['First Hunt Report, Level 5','first'],['Town, Level 5, Party of 4','after'],['The Sewer, First Depth Advance','depth'],['Hunting The Sewer','sewer'],['Town, Level 10, Low Gold','ten'],['Hunting Hobb\u2019s Fell','fell'],['Busy Town, Long Names','busy'],['Town, Nothing to Do','done']]);
 g('Task Board',[['New Board',null,()=>{E.board='new';refresh();if(E.tb)board(true)}],['Old Board',null,()=>{E.board='old';refresh();if(E.tb)board(true)}]]);
 g('Window Positions',[['Reset',null,()=>{localStorage.removeItem('hr-early-chat');localStorage.removeItem('hr-early-inv');localStorage.removeItem('hr-early-chatset');CO.op=66;CO.time=true;CP=null;refresh();chatBox()}]]);
 const r=$('rev2');$('rev2T').onclick=()=>r.classList.toggle('shut');if(/rev=0/.test(location.hash))r.style.display='none'})();
addEventListener('hashchange',()=>{const k=location.hash.slice(1);if(SCN[k])scene(k)});
