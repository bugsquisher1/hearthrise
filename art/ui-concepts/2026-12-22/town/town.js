/* Town windows: shared data, wood drawing and helpers. Prototype only; nothing here is loaded by the game.

   PROTOTYPE DATA. Real, read from the live code at v0.3.35: item names, stats, Levels and shop prices, seed prices, Blessing, stamina and
   Temper prices, storage chests, storage and bag sizes, bag expansion prices. STAND-INS: hero names and Levels, what each hero wears,
   gold, bag and storage contents, what grows on the farm, how far the house and its rooms are built, the town's gifts and fire, sales left today, Temper ranks held, what the shop pays for an item (its catalogue value). */
const DEED={early:['House Deed',26000],mid:['Farmstead Deed',270000],late:['Keep Deed',600000]};
const $=id=>document.getElementById(id);
const KITART='../../2026-12-21/';
const Q=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const HEROES=[{k:'aldric',n:'Aldric',role:'Melee',sheet:'heroes/outfit_berserker'},{k:'brannoc',n:'Brannoc',role:'Tank',sheet:'heroes/outfit_knight'},{k:'maela',n:'Maela',role:'Healer',sheet:'heroes/outfit_dawnward'},{k:'tamsin',n:'Tamsin',role:'Ranger',sheet:'heroes/outfit_sweeps_coat'}];
const HF=new Set(),SHEETS={},IMG={};
/* id: [name, slot, Level, Item Level, {stats}, class or weapon, shop price, value, icon] */
const D='defB',A='atkB',T='strB',R='rangeAtkB',M='magicAtkB';
const it=(id,n,slot,lv,iL,st,cls,price,v,icon)=>({id,n,slot,lv,iL,st,cls,price,v,icon});
const all4=x=>({[A]:x,[T]:x,[R]:x,[M]:x});
const hf='hearthfire/',pi='pixel/items/';
/* The pixel icons are used for gear on purpose: the painted icons of the Bronze Belt, Copper Studs, Copper Ring and Longbow show a torso,
   a shield, a cap and a wooden tube. */
const GEAR=[
 it('leather_gloves','Leather Gloves','gloves',1,0,{[D]:1,[R]:1},'leather',120,80,pi+'leather_gloves'),
 it('bronze_belt','Bronze Belt','belt',1,0,{[D]:2,[M]:-1},'plate',165,110,pi+'bronze_belt'),
 it('traveler_cape','Traveler Cape','cape',1,1,{},null,225,150,pi+'traveler_cape'),
 it('bronze_rimmed_shield','Bronze-Rimmed Shield','shield',1,0,{[D]:3},'shield',105,70,pi+'bronze_rimmed_shield'),
 it('copper_studs','Copper Studs','earrings',1,0,all4(1),null,90,60,pi+'copper_studs'),
 it('copper_ring','Copper Ring','ring',1,1,all4(1),null,180,120,pi+'copper_ring'),
 it('hunter_necklace','Hunter Necklace','necklace',1,1,all4(1),null,270,180,pi+'hunter_necklace'),
 it('fang_studs','Fang Studs','earrings',10,20,all4(2),null,195,130,pi+'fang_studs'),
 it('banded_signet','Banded Signet','ring',10,20,all4(2),null,390,260,pi+'banded_signet'),
 it('wolfbone_torc','Wolfbone Necklace','necklace',10,20,all4(3),null,390,260,pi+'wolfbone_torc'),
 it('seam_jasper_band','Seam Jasper Band','ring',30,40,all4(4),null,1500,1000,pi+'seam_jasper_band'),
 it('iron_sword','Iron Sword','weapon',10,20,{[A]:10,[T]:8},'sword',21000,200,pi+'iron_sword'),
 it('iron_warhammer','Iron Warhammer','weapon',10,20,{[A]:8,[T]:16},'hammer',21000,145,pi+'iron_warhammer'),
 it('longbow','Longbow','weapon',10,20,{[R]:11},'bow',21000,135,pi+'longbow'),
 it('oak_crossbow','Oak Crossbow','weapon',10,20,{[R]:10},'crossbow',21000,130,pi+'oak_crossbow'),
 it('oak_staff','Oak Staff','weapon',10,20,{[M]:9},'staff',21000,130,pi+'oak_staff'),
 it('banded_sword','Banded Sword','weapon',20,30,{[A]:14,[T]:11},'sword',22000,300,pi+'banded_sword'),
 it('banded_warhammer','Banded Warhammer','weapon',20,30,{[A]:10,[T]:22},'hammer',22000,330,pi+'banded_warhammer'),
 it('banded_hatchets','Banded Hatchets','weapon',20,30,{[A]:14,[T]:12},'axe',22000,300,pi+'banded_hatchets'),
 it('banded_longbow','Banded Longbow','weapon',20,30,{[R]:15},'bow',22000,315,pi+'banded_longbow'),
 it('banded_crossbow','Banded Crossbow','weapon',20,30,{[R]:14},'crossbow',22000,300,pi+'banded_crossbow'),
 it('banded_staff','Banded Staff','weapon',20,30,{[M]:12},'staff',22000,300,pi+'banded_staff'),
 it('banded_wand','Banded Wand','weapon',20,30,{[M]:14},'wand',22000,270,pi+'banded_wand'),
 it('banded_helm','Banded Helm','helmet',20,30,{[D]:10,[R]:-3,[M]:-5},'plate',15000,225,'gear/banded_helm'),
 it('banded_platebody','Banded Platebody','body',20,30,{[D]:21,[R]:-5,[M]:-11},'plate',22000,600,'gear/banded_platebody'),
 it('banded_gauntlets','Banded Gauntlets','gloves',20,30,{[D]:5,[R]:-1,[M]:-3},'plate',15000,135,'gear/banded_gauntlets'),
 it('banded_belt','Banded Belt','belt',20,30,{[D]:7,[R]:-2,[M]:-4},'plate',15000,165,'gear/banded_belt'),
 it('banded_platelegs','Banded Platelegs','pants',20,30,{[D]:15,[R]:-4,[M]:-8},'plate',15000,430,'gear/banded_platelegs'),
 it('banded_boots','Banded Boots','boots',20,30,{[D]:7,[R]:-2,[M]:-4},'plate',15000,160,'gear/banded_boots'),
 it('banded_leather_helmet','Banded Leather Hood','helmet',20,30,{[D]:6,[R]:5,[M]:-2},'leather',15000,165,'gear/banded_leather_helmet'),
 it('banded_leather_body','Banded Leather Body','body',20,30,{[D]:12,[R]:11,[M]:-3},'leather',22000,415,'gear/banded_leather_body'),
 it('banded_leather_gloves','Banded Leather Bracers','gloves',20,30,{[D]:3,[R]:3,[M]:-1},'leather',15000,120,'gear/banded_leather_gloves'),
 it('banded_leather_belt','Banded Leather Belt','belt',20,30,{[D]:4,[R]:4,[M]:-1},'leather',15000,115,'gear/banded_leather_belt'),
 it('banded_leather_pants','Banded Leather Chaps','pants',20,30,{[D]:8,[R]:8,[M]:-2},'leather',15000,300,'gear/banded_leather_pants'),
 it('banded_leather_boots','Banded Leather Boots','boots',20,30,{[D]:4,[R]:4,[M]:-1},'leather',15000,115,'gear/banded_leather_boots'),
 it('banded_robe_helmet','Banded Hat','helmet',20,30,{[D]:3,[M]:6,[A]:-3,[R]:-2},'cloth',15000,165,'gear/banded_robe_helmet'),
 it('banded_robe_body','Banded Robe Top','body',20,30,{[D]:6,[M]:13,[A]:-5,[R]:-4},'cloth',22000,415,'gear/banded_robe_body'),
 it('banded_robe_gloves','Banded Gloves','gloves',20,30,{[D]:2,[M]:3,[A]:-1,[R]:-1},'cloth',15000,100,'gear/banded_robe_gloves'),
 it('banded_robe_belt','Banded Sash','belt',20,30,{[D]:2,[M]:4,[A]:-2,[R]:-1},'cloth',15000,115,'gear/banded_robe_belt'),
 it('banded_robe_pants','Banded Robe Bottom','pants',20,30,{[D]:5,[M]:9,[A]:-4,[R]:-3},'cloth',15000,300,'gear/banded_robe_pants'),
 it('banded_robe_boots','Banded Slippers','boots',20,30,{[D]:2,[M]:4,[A]:-2,[R]:-1},'cloth',15000,115,'gear/banded_robe_boots')];
const G=Object.fromEntries(GEAR.map(g=>[g.id,g]));
const STATS=[['Defense',D],['Attack',A],['Strength',T],['Ranged Attack',R],['Magic Attack',M]];
const SLOTN={helmet:'Helmet',cape:'Cape',body:'Body',belt:'Belt',pants:'Legs',boots:'Boots',necklace:'Necklace',earrings:'Earrings',gloves:'Gloves',ring:'Ring',weapon:'Main Hand',shield:'Off Hand'};
const CLSN={plate:'Plate',leather:'Leather',cloth:'Cloth',sword:'Sword',hammer:'Two-Handed Hammer',axe:'Two-Handed Axes',bow:'Bow',crossbow:'Crossbow',staff:'Staff',wand:'Wand',shield:'Shield'};
const typeOf=g=>g.slot==='weapon'?CLSN[g.cls]:g.slot==='shield'?'Shield':(g.cls?CLSN[g.cls]+' ':'')+(g.slot==='body'?'Body Armor':SLOTN[g.slot]);
/* The live wear rule (src/shell/item-lore.js needOf, src/data/gear-tiers.js LEVEL_REQ, read at v0.3.35): every piece here asks for the
   hero's Level and nothing else. No armor or weapon is locked to a role. A weapon decides the role (src/data/hunt-roles.js), and a shield
   can't go on beside a two-handed weapon. */
const ROLEOF={sword:'Melee',hammer:'Melee',axe:'Melee',bow:'Ranger',crossbow:'Ranger',staff:'Healer',wand:'Mage'},TWOH=['hammer','axe','bow','staff'];
const wcls=w=>w?w.cls||(/Staff/.test(w.n)?'staff':/Bow/.test(w.n)?'bow':/Crossbow/.test(w.n)?'crossbow':'sword'):null;
const canWear=(g,h)=>h.lv>=g.lv;
/* how much each number counts for a role: a stand-in for the live upgrade pick (src/core/upgrade-pick.js) */
const KEYW={Melee:{[A]:2,[T]:1,[D]:1},Tank:{[D]:2,[T]:1,[A]:1},Healer:{[M]:2,[D]:1},Ranger:{[R]:2,[D]:1}};
const worn=(id,n,slot,iL,st,icon,x)=>Object.assign({id,n,slot,iL,st,icon},x||{});
const W1={sword:worn('ps','Practice Sword','weapon',0,{[A]:3,[T]:2},pi+'bronze_sword'),mace:worn('pm','Practice Sword','weapon',0,{[A]:3,[T]:2},pi+'bronze_sword'),staff:worn('pst','Practice Staff','weapon',0,{[M]:3},pi+'oak_staff'),bow:worn('pb','Practice Bow','weapon',0,{[R]:3},pi+'longbow')};
const steel=(slot,n,st,icon,iL)=>worn('s_'+slot,n,slot,iL||40,st,icon,{rarity:'rare'});
/* what each hero wears, per scenario (stand-ins) */
const WORN={
 early:{aldric:{weapon:W1.sword,gloves:G.leather_gloves&&{...G.leather_gloves}},brannoc:{weapon:W1.mace,belt:{...G.bronze_belt}},maela:{weapon:W1.staff},tamsin:{weapon:W1.bow,gloves:{...G.leather_gloves}}},
 mid:{aldric:{weapon:{...G.iron_sword},gloves:{...G.leather_gloves},belt:{...G.bronze_belt},cape:{...G.traveler_cape},earrings:{...G.copper_studs},ring:{...G.banded_signet},necklace:{...G.hunter_necklace}},
  brannoc:{weapon:{...G.iron_sword},belt:{...G.bronze_belt},shield:{...G.bronze_rimmed_shield},cape:{...G.traveler_cape},earrings:{...G.copper_studs},ring:{...G.copper_ring},necklace:{...G.wolfbone_torc}},
  maela:{weapon:{...G.oak_staff},cape:{...G.traveler_cape},earrings:{...G.fang_studs},ring:{...G.copper_ring},necklace:{...G.hunter_necklace}},
  tamsin:{weapon:{...G.longbow},gloves:{...G.leather_gloves},cape:{...G.traveler_cape},earrings:{...G.copper_studs},ring:{...G.copper_ring},necklace:{...G.hunter_necklace}}}};
const S_={helmet:steel('helmet','Steel Helm',{[D]:14,[R]:-4,[M]:-7},hf+'armour/steel_helm'),body:steel('body','Steel Platebody',{[D]:30,[R]:-7,[M]:-15},hf+'armour/steel_platebody'),gloves:steel('gloves','Steel Gauntlets',{[D]:8,[R]:-2,[M]:-4},hf+'armour/steel_gauntlets'),belt:steel('belt','Steel Belt',{[D]:10,[R]:-2,[M]:-5},hf+'armour/steel_belt'),pants:steel('pants','Steel Platelegs',{[D]:21,[R]:-5,[M]:-10},hf+'armour/steel_platelegs'),boots:steel('boots','Steel Boots',{[D]:10,[R]:-2,[M]:-5},hf+'armour/steel_boots'),
 necklace:steel('necklace','Spidersilk Choker',{[A]:5,[T]:5,[R]:5,[M]:5},hf+'items/spidersilk_choker'),earrings:steel('earrings','Spider-Eye Studs',{[A]:3,[T]:3,[R]:3,[M]:3},hf+'items/spidereye_studs'),weapon:steel('weapon','Steel Sword',{[A]:18,[T]:15},hf+'weapons/steel_sword'),ring:{...G.seam_jasper_band},cape:worn('hc','Houndskin Cloak','cape',20,{},hf+'items/houndskin_cloak',{rarity:'uncommon'})};
const setOf=(pre,rows)=>Object.fromEntries(rows.map(r=>[r[0],steel(r[0],r[1],r[2],r[3]||hf+'armour/'+pre+'_'+{helmet:'helmet',body:'body',pants:'pants',boots:'boots',gloves:'gloves',belt:'belt'}[r[0]])]));
const JEW={necklace:S_.necklace,earrings:S_.earrings,ring:S_.ring,cape:S_.cape};
WORN.late={aldric:S_,brannoc:{...S_,shield:worn('coppercap','Coppercap Shield','shield',40,{[D]:8},pi+'coppercap_shield',{rarity:'rare'})},
 maela:{...setOf('scholar',[['helmet','Scholar Hat',{[D]:4,[M]:9}],['body','Scholar Robe Top',{[D]:9,[M]:18}],['pants','Scholar Robe Bottom',{[D]:6,[M]:13}],['boots','Scholar Slippers',{[D]:3,[M]:6}],['gloves','Scholar Gloves',{[D]:2,[M]:5}],['belt','Scholar Sash',{[D]:3,[M]:6}],['weapon','Willow Staff',{[M]:15},hf+'weapons/willow_staff']]),...JEW},
 tamsin:{...setOf('boarhide',[['helmet','Boarhide Hood',{[D]:8,[R]:7}],['body','Boarhide Body',{[D]:16,[R]:15}],['pants','Boarhide Chaps',{[D]:11,[R]:10}],['boots','Boarhide Boots',{[D]:5,[R]:5}],['gloves','Boarhide Bracers',{[D]:4,[R]:4}],['belt','Boarhide Belt',{[D]:5,[R]:5}],['weapon','Willow Longbow',{[R]:19},hf+'weapons/willow_longbow']]),...JEW}};
/* bag and storage goods: id: [name, value, kind, icon, {rarity, heals, gear id}] */
const GOODS={willow_log:['Willow Log',14,'material',hf+'items/willow_log'],cooked_shrimp:['Cooked Shrimp',2,'supply',hf+'food/cooked_shrimp',{heals:96}],shrimp:['Raw Shrimp',5,'material',pi+'shrimp'],turnip_seed:['Turnip Seed',5,'seed',pi+'turnip_seed'],carrot_seed:['Carrot Seed',10,'seed',pi+'carrot_seed'],wheat_seed:['Wheat Seed',15,'seed',pi+'wheat_seed'],
 bronze_arrows:['Bronze Arrows',0,'supply',hf+'weapons/bronze_arrows'],coarse_whetstone:['Coarse Whetstone',0,'supply',pi+'coarse_whetstone'],iron_whetstone:['Iron Whetstone',3,'supply',hf+'items/iron_whetstone'],turnip:['Turnip',20,'material',pi+'turnip',{heals:24}],carrot:['Carrot',35,'material',pi+'carrot',{heals:36}],wheat:['Wheat',50,'material',pi+'wheat'],
 normal_log:['Normal Log',8,'material',pi+'normal_log'],oak_log:['Oak Log',10,'material',pi+'oak_log'],normal_plank:['Normal Plank',18,'material',pi+'normal_plank'],oak_plank:['Oak Plank',30,'material',pi+'oak_plank'],copper_ore:['Copper Ore',5,'material',pi+'copper_ore'],iron_ore:['Iron Ore',10,'material',pi+'iron_ore'],coal:['Coal',10,'material',hf+'items/coal'],bronze_bar:['Bronze Bar',25,'material',hf+'items/bronze_bar'],iron_bar:['Iron Bar',30,'material',pi+'iron_bar'],steel_bar:['Steel Bar',125,'material',pi+'steel_bar'],
 wolf_pelt:['Wolf Pelt',35,'material',hf+'items/wolf_pelt'],silk_thread:['Silk Thread',55,'material',hf+'items/silk_thread'],bones:['Bones',1,'material',hf+'items/bones'],big_bones:['Big Bones',3,'material',hf+'items/big_bones'],spider_eye:['Spider Eye',220,'rare',hf+'items/spider_eye'],ruby:['Ruby',400,'rare',hf+'items/ruby'],cooked_lobster:['Cooked Lobster',10,'supply',hf+'food/cooked_lobster',{heals:300}],cooked_trout:['Cooked Trout',5,'supply',pi+'cooked_trout',{heals:168}],temper_salts:['Tempering Salts',35,'material',pi+'temper_salts'],fine_temper_salts:['Fine Tempering Salts',75,'material',pi+'fine_temper_salts'],
 turnip_juice:['Turnip Juice',4,'supply',pi+'turnip_juice']};
const good=(id,q,x)=>{const g=GOODS[id];return Object.assign({id,n:g[0],v:g[1],kind:g[2],icon:g[3],q},g[4]||{},x||{})};
const piece=(id,x)=>Object.assign({},G[id],{q:1,kind:'gear'},x||{});
const rare=(id,n,v,slot,lv,iL,st,cls,icon,traits)=>({id,n,v,slot,lv,iL,st,cls,icon,traits,q:1,kind:'gear',rarity:'rare'});
const R1=()=>rare('r_boar','Boarhide Body',1050,'body',30,40,{[D]:16,[R]:15,[M]:-4},'leather',hf+'armour/boarhide_body',[['Tarred Through','Reduces damage taken by 2.5% while an enemy is casting a spell.']]);
const R2=()=>rare('r_signet','Oathbound Signet',900,'ring',32,40,{[A]:4,[T]:6},null,hf+'items/banded_signet',[['Lookout\u2019s Promise','Deals 2.5% more damage while your tank is below 50% health.']]);
const SEED=[['turnip','Turnip Seed',8,1,4],['carrot','Carrot Seed',15,11,6],['wheat','Wheat Seed',23,11,8],['potato','Potato Seed',30,11,10],['tomato','Tomato Seed',45,21,8],['pumpkin','Pumpkin Seed',75,31,14],['goldenroot','Goldenroot Seed',135,41,16],['emberfruit','Emberfruit Seed',240,51,18],['moonbloom','Moonbloom Seed',420,61,22]].map(s=>({id:s[0]+'_seed',n:s[1],price:s[2],farm:s[3],grow:s[4],seed:true,icon:pi+s[0]+'_seed'}));
/* prices that follow Level: Blessing (1 hour of pay, free below 30), stamina (first and second 2 hours), all from the live formula */
const SCEN={
 early:{label:'First Days',lv:[7,7,6,7],gold:5200,farm:3,bless:0,stam:[52976,79464],hours:[9.6,9.6,8.2,9.6],bagCap:100,storeCap:100,grow:[20,3000],chests:0,home:0,garden:0,cellar:0,works:0,dummy:[],soil:1,blessed:[1,1,0,0],temper:null,rareLeft:10,goodsLeft:26000,
  bag:()=>[good('cooked_shrimp',150),good('shrimp',292),good('turnip_seed',8),good('bronze_arrows',50),good('coarse_whetstone',10),good('normal_log',34),good('copper_ore',21),good('bones',18),good('turnip',12),piece('leather_gloves'),piece('copper_ring')],
  store:()=>[good('normal_log',120),good('copper_ore',64),good('turnip',40),good('cooked_shrimp',85),good('normal_plank',16),piece('bronze_belt')]},
 mid:{label:'Level 28',lv:[28,29,27,28],gold:12420,farm:24,bless:0,stam:[57612,86418],hours:[4.1,4.1,6.8,9.2],bagCap:120,storeCap:120,grow:[20,4000],chests:1,home:1,garden:1,cellar:0,works:0,dummy:[],soil:3,blessed:[1,1,1,0],temper:null,rareLeft:7,goodsLeft:26000,
  bag:()=>[R1(),piece('iron_sword',{locked:true}),piece('copper_studs'),piece('copper_ring'),good('cooked_lobster',24),good('cooked_shrimp',40),good('iron_whetstone',310),good('coal',63),good('bronze_bar',12),good('wolf_pelt',9),good('silk_thread',14),good('spider_eye',5),good('bones',18),good('big_bones',6),good('ruby',1),good('oak_log',44),good('carrot_seed',6),good('iron_ore',30)],
  store:null},
 late:{label:'Level 64',lv:[64,65,63,64],gold:412300,farm:61,bless:16629,stam:[66516,99774],hours:[1.5,1.5,1.5,1.5],bagCap:180,storeCap:200,grow:[20,9100],chests:3,home:3,garden:3,cellar:2,works:4,dummy:['Melee','Defense'],soil:5,blessed:[1,0,0,1],temper:{weapon:1,body:1,helmet:'u',shield:0},salts:9,rareLeft:4,goodsLeft:18500,
  bag:()=>[R1(),R2(),piece('seam_jasper_band'),good('cooked_lobster',214),good('iron_whetstone',620),good('coal',163),good('steel_bar',42),good('silk_thread',84),good('spider_eye',15),good('ruby',6),good('big_bones',60),good('fine_temper_salts',9),good('oak_plank',75),good('wheat',38)],store:null}};
SCEN.mid.store=()=>[good('normal_log',420),good('oak_log',260),good('normal_plank',96),good('oak_plank',38),good('copper_ore',310),good('iron_ore',188),good('coal',240),good('bronze_bar',55),good('iron_bar',47),good('wolf_pelt',62),good('silk_thread',30),good('bones',510),good('turnip',120),good('carrot',64),good('wheat',22),good('shrimp',480),good('cooked_shrimp',300),good('cooked_trout',90),good('turnip_juice',140),good('wheat_seed',18),good('turnip_seed',40),good('temper_salts',3),R2(),piece('oak_staff'),piece('oak_crossbow'),piece('fang_studs'),piece('banded_signet'),piece('iron_warhammer')];
SCEN.late.store=()=>SCEN.mid.store().concat([good('steel_bar',210),good('willow_log',64),good('ruby',11),good('big_bones',300),good('cooked_lobster',640),piece('banded_sword'),piece('banded_helm'),piece('banded_leather_body'),piece('banded_robe_body')]);
let scen='early',win='shop',ST={};
const SC=()=>SCEN[scen],heroes=()=>HEROES.map((h,i)=>Object.assign({},h,{lv:SC().lv[i],i}));
/* live copies per scenario, so buying, selling and moving change something */
function fresh(){const s=SC();ST={gold:s.gold,worn:JSON.parse(JSON.stringify(WORN[scen])),bag:s.bag(),store:s.store(),bagCap:s.bagCap,grow:s.grow.slice(),blessed:s.blessed.slice(),hours:s.hours.slice(),bought:[0,0,0,0],daily:[0,0,0,0],temper:s.temper?JSON.parse(JSON.stringify(s.temper)):null,salts:s.salts||0,seeds:{},rareLeft:s.rareLeft,chests:s.chests,storeCap:s.storeCap,home:s.home,garden:s.garden,cellar:s.cellar,works:s.works,worksToday:0,dummy:s.dummy.slice(),soil:s.soil};ST.plots=seedField();sortChests()}
/* example contents: the review stages keep supplies, seeds and gear in chests of their own */
function sortChests(){const n=ST.chests;ST.names=n>2?{1:'Supplies',3:'Spare Gear'}:{};ST.store.forEach(b=>{b.ch=b.rarity||b.slot?(n>2?3:0):b.kind==='supply'&&n>0?1:(b.kind==='seed'||b.seed||/seed/.test(b.id))&&n>1?2:0})}
/* the field when the page opens (stand-in): crop, hours grown, water left in hours, who planted it, harvests left on a vine */
const PLOTS={early:[['turnip',4,0,0],['turnip',1.6,1.2,2]],mid:[['carrot',6,0,0],['tomato',5.2,0,3,4],['wheat',2.5,1.5,1],['carrot',6,0,2],null],
 late:[['moonbloom',22,0,2],['moonbloom',9,1.1,2],['emberfruit',18,0,0,2],['emberfruit',11,0,3,4],['goldenroot',16,0,1],['goldenroot',4,.4,1],['pumpkin',13,0,0],['tomato',8,0,3,1],['wheat',3,0,2],null,null]};
const seedField=()=>PLOTS[scen].map(p=>p&&({crop:p[0],g:p[1],w:p[2],by:p[3],left:p[4]}));
/* one place for what the account owns, so Farm, House and Storage agree */
const heldAll=id=>['bag','store'].reduce((a,k)=>a+ST[k].filter(b=>b.id===id).reduce((x,b)=>x+b.q,0),0);
function takeAll(id,n){for(const k of ['bag','store'])for(const b of ST[k].filter(x=>x.id===id)){const t=Math.min(n,b.q);b.q-=t;n-=t}for(const k of ['bag','store'])ST[k]=ST[k].filter(b=>b.q>0)}
const gp=n=>`<span class="gold">${fmt(n)} gp</span>`;
/* the Banded armor icons ship on main but not yet on the art branch, so copies stand in gear/ */
const IC=p=>p.startsWith('gear/')?p+'.png':ROOT+'assets/icons-bundle/'+p+'.png';
const isPx=p=>!p.startsWith('hearthfire/');
const pic=(p,s)=>`<img src="${IC(p)}" class="${isPx(p)?'p':''}"${s?` style="width:${s}px;height:${s}px"`:''} alt="">`;
function score(g,h){return Object.entries(KEYW[h.role]).reduce((a,[f,w])=>a+w*((g&&g.st&&g.st[f])||0),0)}
/* the role a hero would play with this piece on, or null when it stays */
function roleWith(g,h){if(g.slot==='weapon'){let r=ROLEOF[wcls(g)];if(r==='Melee'&&ST.worn[h.k].shield&&g.cls==='sword')r='Tank';if(h.role==='Tank'&&g.cls==='sword')r='Tank';return r===h.role?null:r}
 if(g.slot==='shield')return h.role==='Melee'&&wcls(ST.worn[h.k].weapon)==='sword'?'Tank':null;return null}
function fits(g){const rows=heroes().map(h=>{const w=ST.worn[h.k][g.slot]||null,mh=ST.worn[h.k].weapon;if(!canWear(g,h))return {h,w,v:'no',why:`Requires Level ${g.lv}`};
  if(w&&w.id===g.id)return {h,w,v:'worn',why:'Wearing it now'};
  if(g.slot==='shield'&&TWOH.includes(wcls(mh)))return {h,w,v:'no',why:mh.n+' uses both hands'};
  const r=roleWith(g,h);if(r)return {h,w,v:'role',why:`${h.role} becomes ${r}`};
  const d=score(g,h)-score(w,h)+((g.traits||[]).length-(w&&w.traits||[]).length)*.5;return {h,w,d,v:d>0?'up':d<0?'down':'side'}});
 for(const r of rows)if(r.v==='up'&&Object.keys(KEYW[r.h.role]).some(f=>((g.st||{})[f]||0)<((r.w&&r.w.st||{})[f]||0)))r.v='side';
 /* one hero is recommended only when the gain is clearly the largest, and the reason is the number that made it so */
 const ups=rows.filter(r=>r.v==='up').sort((a,b)=>b.d-a.d),best=ups[0];if(best&&ups.length>1&&best.d>ups[1].d){best.v='best';best.say=reason(g,best,ups)}return rows}
function reason(g,b,ups){if(!b.w&&ups.slice(1).every(r=>r.w))return `Fills an empty ${SLOTN[g.slot]} slot.`;
 const gain=(r,f)=>((g.st||{})[f]||0)-((r.w&&r.w.st||{})[f]||0),k=KEYW[b.h.role],f=Object.keys(k).filter(f=>gain(b,f)>0).sort((x,y)=>k[y]*gain(b,y)-k[x]*gain(b,x))[0];if(!f)return '';const n=STATS.find(s=>s[1]===f)[0];
 if(ups.slice(1).every(r=>gain(r,f)<gain(b,f)))return `Largest ${n} gain in the party.`;return k[f]>1?`${n} is a ${b.h.role}\u2019s main stat.`:''}
const VPX={},VW={best:['Recommended','up'],up:['Upgrade','up'],side:['Trade-off','side'],worn:['Equipped','side'],down:['Downgrade','down'],role:['Different Build','side'],no:['Cannot Equip','no']};
const chip=v=>`<span class="vd ${VW[v][1]}${v==='best'?' best':''}"><i style="background-image:url(${VPX[VW[v][1]]})"></i>${VW[v][0]}</span>`;
const wants=g=>g.slot&&fits(g).some(r=>r.v==='up'||r.v==='best');
const statRows=g=>g.st?STATS.filter(s=>g.st[s[1]]).map(([n,f])=>[n,(g.st[f]>0?'+':'\u2212')+Math.abs(g.st[f])]):[];
/* what changes on that hero: the numbers their role uses first, three at most, then Traits lost (the piece's own Traits stand above the list) */
function diff(g,r){const k=KEYW[r.h.role],p=STATS.map(([n,f])=>[n,((g.st||{})[f]||0)-((r.w&&r.w.st||{})[f]||0),k[f]||0]).filter(a=>a[1]).sort((a,b)=>b[2]-a[2]||Math.abs(b[1])-Math.abs(a[1])).slice(0,3).map(([n,v])=>`<span class="${v>0?'pos':'neg'}">${n} ${v>0?'+':'\u2212'}${Math.abs(v)}</span>`);
 const a=(g.traits||[]).map(t=>t[0]),b=(r.w&&r.w.traits||[]).map(t=>t[0]);b.filter(x=>!a.includes(x)).forEach(x=>p.push(`<span class="neg">Lost: ${x}</span>`));return p}
function fitBlock(g){const f=el('div','fit');for(const r of fits(g)){const d=r.why?[]:diff(g,r);f.innerHTML+=`<div class="fr"><span class="hn">${r.h.n}</span><span class="wn">${r.why||(r.w?r.w.n:'Empty Slot')}</span>${chip(r.v)}${r.why?'':`<span class="df">${d.join('')||'No difference'}</span>`}${r.say?`<span class="rs">${r.say}</span>`:''}</div>`}return f}
/* an item's numbers, two to a row */
function statGrid(rows){const g=el('div','sg');rows.forEach(r=>g.appendChild(HK.row(r[0],r[1])));return g}
const RARC=g=>g.rarity?`var(--rar-${g.rarity})`:'var(--ink)';
function tipOf(g,extra){const col=RARC(g),kind={supply:'Supply',material:'Material',seed:'Seed',rare:'Valuable'}[g.kind]||(g.seed?'Seed':'');
 const s=statRows(g).map(([a,b])=>HK.tr(a,b)).join('');
 return HK.tipHtml({icon:IC(g.icon),px:isPx(g.icon),name:g.n,color:col,gem:g.rarity?col:'#7d776c',sub:(g.rarity?`<b style="color:${col}">Rare</b>&nbsp;`:'')+(g.slot?typeOf(g)+(g.iL?' \u00b7 Item Level '+g.iL:''):kind)},
  (s?s+HK.rule:'')+(g.traits?g.traits.map(t=>HK.trait(t[0],t[1],g.rarity)).join('')+HK.rule:'')+(g.heals?HK.tr('Restores Health',g.heals):'')+(g.lv>1?HK.tr('Required Level',g.lv,'sub'):'')+(g.farm?HK.tr('Farming Level',g.farm,'sub'):'')+(g.q>1?HK.tr('Quantity',fmt(g.q),'sub'):'')+(extra||''))}
/* faces cut from the world sprites */
function cut(sh,w,h,top,dir){const r=sh.rows['idle:'+(dir||'s')]||sh.rows['idle:s'],c=el('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(sh.img,Math.round(sh.fw/2-w/2),r.row*sh.fh+top,w,h,0,0,w,h);return c}
const topOf=sh=>{if(sh.top!=null)return sh.top;const r=sh.rows['idle:s'],c=el('canvas');c.width=sh.fw;c.height=sh.fh;const x=c.getContext('2d');x.drawImage(sh.img,0,r.row*sh.fh,sh.fw,sh.fh,0,0,sh.fw,sh.fh);const d=x.getImageData(0,0,sh.fw,sh.fh).data;let n=0;for(let y=0;y<sh.fh;y++){n=0;for(let X=sh.fw*.3|0;X<sh.fw*.7;X++)if(d[(y*sh.fw+X)*4+3]>40)n++;if(n>4){sh.top=y;return y}}return sh.top=10};
function face(h,size){const p=el('div','pface');p.style.width=p.style.height=size+'px';const sh=SHEETS[h.sheet];if(!sh)return p;const n=Math.floor((size-8)/2);const c=cut(sh,n,n,topOf(sh)-2);c.style.cssText=`left:4px;top:4px;width:${n*2}px;height:${n*2}px`;p.appendChild(c);return p}
function whoBar(cur,on){const w=el('div','who');heroes().forEach(h=>{const b=el('div','w'+(h.i===cur?' on':''));b.append(face(h,44),el('span',null,h.n));b.onclick=()=>on(h.i);w.appendChild(b)});return w}
/* ── wood ── */
const WD={k:'#050607',d0:'#17100b',d1:'#1d140e',d2:'#241810',b0:'#2e1d12',b1:'#442b1a',b2:'#5a3a23',b3:'#714b2d',b4:'#8a6039'};
function rn(s){let r=s;return()=>{r=(r*16807)%2147483647;return r/2147483647}}
function pxCanvas(w,h,fn){const c=el('canvas','pxc');c.width=w;c.height=h;c.style.width=w*2+'px';c.style.height=h*2+'px';const x=c.getContext('2d');x.imageSmoothingEnabled=false;fn((X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)},x);return c}
function wood(){const v=(k,u)=>document.documentElement.style.setProperty(k,`url(${u})`);
 v('--back',px(128,64,r=>{const n=rn(41);r(0,0,128,64,WD.d1);for(let y=0;y<64;y+=16){r(0,y,128,1,'#0c0806');r(0,y+1,128,1,WD.d2);for(let i=0;i<14;i++)r(n()*120|0,y+3+(n()*12|0),4+(n()*14|0),1,n()<.5?WD.d0:WD.d2);const j=(20+n()*90)|0;r(j,y+1,1,15,'#0c0806');r(j+2,y+4,1,1,'#2f2116');r(j-2,y+12,1,1,'#2f2116')}}));
 const board=(a,b,c,d)=>px(64,11,r=>{const n=rn(97);r(0,0,64,11,b);r(0,0,64,1,d);r(0,1,64,1,c);r(0,9,64,1,a);r(0,10,64,1,WD.k);for(let i=0;i<16;i++)r(n()*60|0,2+(n()*7|0),3+(n()*8|0),1,n()<.6?a:c)});
 v('--board',board('#35210f','#472d1a','#543722','#7a5433'));v('--board-h',board('#40280f','#583920','#684628','#94693f'));v('--board-on',board('#40280f','#5f3e22','#70492a','#b98a4e'));
 const sign=(fr,t,b,hi,lo,m)=>px(12,12,r=>{r(0,0,12,12,WD.k);r(1,1,10,10,fr);r(1,1,10,1,t);r(2,2,8,8,b);r(2,2,8,1,hi);r(2,9,8,1,lo);r(5,5,2,1,m)});
 v('--sign',sign('#5e4a2c','#8f7445','#3a2416','#4a2f1c','#2a190f','#3a2416'));v('--sign-h',sign('#8f7445','#d8b46c','#472d1b','#5b3b24','#321f12','#472d1b'));v('--sign-on',sign('#8f7445','#d8b46c','#543520','#6b4629','#3a2416','#543520'));
 v('--chain',px(2,6,r=>{r(0,0,2,6,'#050607');r(0,0,1,2,'#8f7445');r(1,3,1,2,'#6b5632')}));
 v('--tag',px(10,10,r=>{r(1,0,8,10,WD.k);r(0,1,10,8,WD.k);r(1,1,8,8,'#cdb88d');r(1,1,8,1,'#e2d0a6');r(1,8,8,1,'#a28c62')}));
 v('--drop',px(7,8,r=>{r(3,0,1,1,WD.k);r(2,1,3,1,WD.k);r(1,2,5,2,WD.k);r(0,4,7,3,WD.k);r(1,7,5,1,WD.k);r(3,1,1,1,'#a9d3e8');r(2,2,3,2,'#6fa3c4');r(1,4,5,2,'#5a8db0');r(2,6,3,1,'#44708f');r(2,4,1,1,'#cfe8f2')}));
 v('--quill',px(8,8,r=>{r(5,0,3,1,'#050607');r(4,1,4,1,'#e8dfc6');r(3,2,4,1,'#cbbf9d');r(2,3,4,1,'#e8dfc6');r(2,4,3,1,'#a8996f');r(1,5,2,1,'#cbbf9d');r(1,6,1,1,'#8a6a3a');r(0,7,1,1,'#8a6a3a')}));
 v('--lock',px(5,6,r=>{r(0,0,5,6,WD.k);r(1,0,3,1,'#b59658');r(1,1,1,1,'#b59658');r(3,1,1,1,'#b59658');r(0,2,5,4,'#8f7445');r(0,2,5,1,'#d8b46c');r(2,3,1,2,WD.k)}));
 VPX.up=px(7,7,r=>{r(3,0,1,1,'#c3d4b0');r(2,1,3,1,'#8fa87a');r(1,2,5,1,'#8fa87a');r(0,3,7,1,'#8fa87a');r(2,4,3,3,'#8fa87a')});VPX.down=px(7,7,r=>{r(2,0,3,3,'#b8776a');r(0,3,7,1,'#b8776a');r(1,4,5,1,'#b8776a');r(2,5,3,1,'#b8776a');r(3,6,1,1,'#d9a79b')});VPX.side=px(7,7,r=>{r(1,2,5,1,'#d8b46c');r(1,4,5,1,'#b59658')});VPX.no=px(7,7,r=>r(1,3,5,1,'#8f8676'))}
/* the striped awning of the General Store, seen from below its edge */
function awning(w){const n=rn(7);return pxCanvas(w,18,(r,x)=>{for(let i=0;i*10<w;i++){const red=i%2===0,X=i*10,a=red?['#6e2a20','#84352a','#561f18']:['#a8956c','#bdaa80','#83724f'];r(X,0,10,13,a[0]);r(X,0,10,2,a[2]);r(X,6,10,3,a[1]);r(X+1,13,8,2,a[0]);r(X+2,15,6,1,a[2]);r(X,12,1,1,WD.k);r(X+9,12,1,1,WD.k);r(X,13,1,2,WD.k);r(X+9,13,1,2,WD.k);r(X+1,15,1,1,WD.k);r(X+8,15,1,1,WD.k);r(X+2,16,6,1,WD.k);for(let k=0;k<3;k++)r(X+(n()*9|0),2+(n()*9|0),1,2,a[2])}
  const g=x.createLinearGradient(0,0,0,18);g.addColorStop(0,'rgba(5,5,7,.72)');g.addColorStop(.6,'rgba(5,5,7,.18)');g.addColorStop(1,'rgba(5,5,7,0)');x.globalCompositeOperation='source-atop';x.fillStyle=g;x.fillRect(0,0,w,18)})}
/* the counter: dark shop behind, a lantern-lit back wall, a thick counter board in front */
function counterTop(w,h,o){o=o||{};return pxCanvas(w,h,(r,x)=>{const n=rn(23);r(0,0,w,h,WD.k);r(1,1,w-2,h-2,WD.d1);for(let y=1;y<h-13;y+=12){r(1,y,w-2,1,'#0c0806');for(let i=0;i<9;i++)r(1+(n()*(w-20)|0),y+2+(n()*9|0),4+(n()*14|0),1,n()<.5?WD.d0:WD.d2)}
  const g=x.createRadialGradient(w/2,h-14,4,w/2,h-14,w*.42);g.addColorStop(0,'rgba(240,160,74,.26)');g.addColorStop(.5,'rgba(200,102,46,.09)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(1,1,w-2,h-2);
  const y=h-15;r(1,y,w-2,14,'#472d1a');r(1,y,w-2,1,'#94693f');r(1,y+1,w-2,4,'#5f3e24');r(1,y+5,w-2,1,'#2e1d12');for(let i=0;i<26;i++)r(1+(n()*(w-18)|0),y+(n()<.4?2+(n()*3|0):7+(n()*6|0)),4+(n()*12|0),1,n()<.5?'#3a2416':'#543520');r(1,h-2,w-2,1,'#2a190f');
  for(const X of [6,w-9]){r(X,y+7,3,3,WD.k);r(X,y+7,2,2,'#8f7445')}
  if(o.cloth){const c=w/2-26;r(c,y-1,52,2,'#6b2a22');r(c,y+1,52,5,'#571f19');r(c,y+6,52,6,'#4a1a15');r(c,y+11,52,1,'#8f7445');for(let i=0;i<52;i+=4)r(c+i+1,y+12,2,1,'#6b5632')}})}
const spriteBig=(sh,dir,sc)=>{const c=cut(sh,sh.fw,sh.fh,0,dir);c.style.width=sh.fw*sc+'px';c.style.height=sh.fh*sc+'px';c.className='pxc';return c};
function prop(im,sc,fr){const w=fr||im.width,c=el('canvas','pxc');c.width=w;c.height=im.height;c.getContext('2d').drawImage(im,0,0,w,im.height,0,0,w,im.height);c.style.width=w*sc+'px';c.style.height=im.height*sc+'px';return c}
/* ── the square behind the window ── */
function world(){const c=$('world'),s=$('stage');c.width=s.clientWidth;c.height=s.clientHeight;const x=c.getContext('2d');x.imageSmoothingEnabled=false;const w=c.width,h=c.height;x.fillStyle='#0b0a0c';x.fillRect(0,0,w,h);
 const g=IMG.setts;if(g){const N=192,gx=32,gy=32;for(let Y=0;Y<h;Y+=N*2)for(let X=0;X<w;X+=N*2)x.drawImage(g,gx,gy,N,N,X,Y,N*2,N*2)}
 const put=(im,X,Y)=>im&&x.drawImage(im,Math.round(X),Math.round(Y),im.width*2,im.height*2);
 put(IMG.store,-300,h*.5-430);put(IMG.depot,w-420,h*.5-430);put(IMG.stall,40,h-150);put(IMG.crates,w-160,h-130);
 x.fillStyle='rgba(6,5,7,.6)';x.fillRect(0,0,w,h)}
/* the day turns at midnight UTC; players see it on their own clock */
const resetAt=()=>{const d=new Date();d.setUTCHours(24,0,0,0);return d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})};
/* a small question over a window: rows, then two buttons */
/* the Character screen's stone niche (approved 2026-12-22), copied from 2026-12-21/hud/index.html at 95a135562 */
function nrng(seed){let t=seed>>>0;return()=>{t=(t*1103515245+12345)&0x7fffffff;return t/0x7fffffff}}
function brick(c,w,h,arch,rim,cold){const r=nrng(411);const in_=(x,y)=>{const cx=w/2,iw=w/2-rim;const dx=Math.abs(x+.5-cx);if(dx>iw)return false;if(y>=arch)return true;const q=dx/iw;return (arch-y)<=(arch-rim)*Math.sqrt(1-q*q)};
 const out=(x,y)=>{const cx=w/2,dx=Math.abs(x+.5-cx)/(w/2);if(y>=arch)return true;return (arch-y)<=arch*Math.sqrt(Math.max(0,1-dx*dx))};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!out(x,y))continue;if(in_(x,y)){c.fillStyle='#0b0a0b';c.fillRect(x,y,1,1);continue}
  let col;if(y>=arch){const row=Math.floor((h-1-y)/5),j=(h-1-y)%5===4,v=(x+(row%2)*3)%7===0;col=j||v?'#0a0b0d':['#33363a','#2b2e32','#3a3c3e'][(row*3+Math.floor((x+(row%2)*3)/7)*5)%3]}
  else{const a=Math.atan2(arch-y,x+.5-w/2),k=Math.floor(a/Math.PI*15);const e=Math.abs(a/Math.PI*15-k);col=e<.13?'#0a0b0d':['#383b3e','#2d3034','#414345'][k%3]}
  if(r()<.07)col='#24262a';const edge=!out(x,y-1)||!out(x-1,y);if(edge)col='#565a5c';if(!out(x+1,y))col='#1b1d20';c.fillStyle=col;c.fillRect(x,y,1,1);if(in_(x,y+1)||in_(x+1,y)||in_(x-1,y)){c.fillStyle=cold?'rgba(0,0,0,.35)':'rgba(224,122,48,.28)';c.fillRect(x,y,1,1)}}
 return in_}
function stoneNiche(){if(PX.nicheC){const d=el('canvas');d.width=PX.nicheC.width;d.height=PX.nicheC.height;d.getContext('2d').drawImage(PX.nicheC,0,0);return d}const nw=70,nh=118,c=el('canvas');c.width=nw;c.height=nh;const x=c.getContext('2d'),in_=brick(x,nw,nh,34,6,true);
 for(let y=8;y<nh;y++)for(let q=6;q<nw-6;q++){if(!in_(q,y))continue;const row=Math.floor(y/9),j=y%9===0||(q+(row%2)*8)%16===0;x.fillStyle=j?'#08090a':(row*5+Math.floor((q+(row%2)*8)/16)*3)%4===0?'#15181b':'#111315';x.fillRect(q,y,1,1)}
 [[84,.05],[89,.06],[94,.08],[99,.1]].forEach(([y,a])=>{x.fillStyle=`rgba(224,122,48,${a})`;x.fillRect(6,y,nw-12,nh-y)});PX.nicheC=c;return stoneNiche()}
function ask(host,title,rows,yes,on){const pad=HK.A.FC*2+6;const v=el('div','ask');const w=HK.window({title,w:380,h:pad*2+rows.reduce((n,r)=>n+(Array.isArray(r)?21:r.length>44?48:28),0)+52,controls:['close']});w.ctl.close.onclick=()=>v.remove();rows.forEach(r=>w.body.appendChild(Array.isArray(r)?HK.row(r[0],r[1]):el('div','askq',r)));const a=el('div','acts');a.append(HK.btn('Cancel',{on:()=>v.remove()}),HK.btn(yes,{sel:true,on:()=>{v.remove();on()}}));w.body.appendChild(a);v.appendChild(w.win);v.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40';host.querySelectorAll('.ask').forEach(x=>x.remove());host.appendChild(v)}
const WINDOWS={};
function build(){$('tip')&&($('tip').style.display='none');const hud=$('hud');hud.innerHTML='';WINDOWS[win].build(hud);sync()}
function sync(){document.querySelectorAll('#bar button').forEach(b=>{const [k,v]=b.dataset.s.split(':');b.classList.toggle('on',(k==='win'?win:k==='scen'?scen:k==='size'?size:k==='tab'?(WINDOWS[win].tab||''):WINDOWS[win][k]+'')===v)});document.querySelectorAll('#bar [data-for]').forEach(n=>n.style.display=n.dataset.for===win?'':'none')}
let size='fit';
function sizeTo(z){size=z;const s=$('stage');if(z==='fit'){s.style.width='100vw';s.style.height='100vh';document.body.classList.remove('fix')}else{const [w,h]=z.split('x');s.style.width=w+'px';s.style.height=h+'px';document.body.classList.add('fix')}s.classList.toggle('nar',s.clientWidth<=1500);s.classList.toggle('short',s.clientHeight<=820);world();build()}
