/* Made by make.py from report/index.html (the approved Hunt Report) and returns-data.js. Do not edit. */
const RET=(()=>{const SEAL=window.SEAL2||SEAL2;const $=id=>document.getElementById(id==='stage'||id==='tip'?id:'rr-'+id), IC=p=>(window.PACK||{})['r/assets/icons-bundle/'+p+'.png']||ROOT+'assets/icons-bundle/'+p+'.png';
const span=m=>m<60?m+'m':Math.floor(m/60)+'h'+(Math.round(m%60)?' '+Math.round(m%60)+'m':''), sgn=v=>(v>0?'+':'\u2212')+Math.abs(v);
const LAB={atkB:'Melee Accuracy',strB:'Melee Damage',rangeAtkB:'Ranged Accuracy',rangeStrB:'Ranged Damage',magicAtkB:'Magic Accuracy',magicStrB:'Magic Damage',defB:'Armor'};
const jew=v=>({atkB:v,strB:v,rangeAtkB:v,rangeStrB:v,magicAtkB:v,magicStrB:v});
const P=(ic,n,ty,s,il,rq,v)=>({ic,n,ty,s,il,rq,v});
const IT={
 warlord:P('pixel/items/warlords_torc','Warlord\u2019s Necklace','Necklace',jew(7),60,52,3000),
 choker:P('pixel/items/spidersilk_choker','Spidersilk Choker','Necklace',jew(5),40,34,1000),
 mshield:P('pixel/items/mithril_faced_shield','Mithril-Faced Shield','Shield',{defB:11},60,50,1100),
 cshield:P('pixel/items/coppercap_shield','Coppercap Shield','Shield',{defB:8},40,30,600),
 mbook:P('pixel/items/maple_spellbook','Maplebound Spellbook','Spellbook',{defB:8,magicAtkB:9,magicStrB:12},60,50,1200),
 cairn:P('pixel/items/cairn_belt','Cairn Belt','Belt',{defB:17,rangeAtkB:-4,magicAtkB:-8},60,50,0),
 mbelt:P('pixel/items/mithril_belt','Mithril Belt','Belt',{defB:17,rangeAtkB:-4,magicAtkB:-8},60,50,1200),
 sbelt:P('pixel/items/snakeskin_belt','Snakeskin Belt','Belt',{defB:9,rangeAtkB:8,magicAtkB:-3},60,50,840),
 mboots:P('pixel/items/mithril_boots','Mithril Boots','Boots',{defB:17,rangeAtkB:-4,magicAtkB:-8},60,50,1200),
 sboots:P('pixel/items/steel_boots','Steel Boots','Boots',{defB:10,rangeAtkB:-2,magicAtkB:-5},40,30,400),
 mhelm:P('pixel/items/mithril_helm','Mithril Helm','Helmet',{defB:25,rangeAtkB:-6,magicAtkB:-12},60,50,1800),
 mhelmF:P('pixel/items/mithril_helm_fitted','Fitted Mithril Helm','Helmet',{defB:21,atkB:4,rangeAtkB:-6,magicAtkB:-12},60,50,1800),
 mplate:P('pixel/items/mithril_platebody','Mithril Platebody','Body',{defB:51,rangeAtkB:-13,magicAtkB:-25},60,50,4000),
 sbody:P('pixel/items/snakeskin_body','Snakeskin Body','Body',{defB:28,rangeAtkB:25,magicAtkB:-8},60,50,3150),
 sbodyF:P('pixel/items/snakeskin_body_fitted','Fitted Snakeskin Body','Body',{defB:20,rangeAtkB:33,magicAtkB:-8},60,50,3150),
 shood:P('pixel/items/snakeskin_helmet','Snakeskin Hood','Helmet',{defB:14,rangeAtkB:12,magicAtkB:-4},60,50,1260),
 hatch:P('pixel/items/mithril_hatchets','Mithril Hatchets','Paired Axes',{atkB:27,strB:24},60,50,1500),
 hatchH:P('pixel/items/mithril_hatchets_heavy','Heavy Mithril Hatchets','Paired Axes',{atkB:21,strB:30},60,50,1500),
 mbow:P('pixel/items/maple_bow','Maple Bow','Bow',{rangeAtkB:29,rangeStrB:23},60,50,1575),
 lboots:P('pixel/items/leather_boots','Leather Boots','Boots',{defB:1,rangeAtkB:1},0,1,35),
 bboots:P('pixel/items/bronze_boots','Bronze Boots','Boots',{defB:2,magicAtkB:-1},0,1,50),
 aboots:P('pixel/items/apprentice_boots','Apprentice Slippers','Boots',{defB:1,magicAtkB:1},0,1,35),
 lgloves:P('pixel/items/leather_gloves','Leather Gloves','Gloves',{defB:1,rangeAtkB:1},0,1,80),
 lglovesF:P('pixel/items/leather_gloves_fitted','Fitted Leather Gloves','Gloves',{rangeAtkB:2},0,1,80),
 bhelm:P('pixel/items/bronze_helm','Bronze Helm','Helmet',{defB:3,rangeAtkB:-1,magicAtkB:-1},0,1,70),
 lhood:P('pixel/items/leather_helmet','Leather Hood','Helmet',{defB:1,rangeAtkB:1},0,1,50),
};

/* Traits: name, what it does, and when it counts (a gain that only counts sometimes is never called an Upgrade over a lost number) */
const TR={cairn:['Cairn Belt','Grants a shield worth 25% of maximum health when a hit leaves the hero below 30% health. 60s cooldown.','Below 30% health'],early:['Early Start II','Deals 2.5% more damage while your target is above 70% health.','Target above 70% health'],bailey:['Bailey Stand II','Reduces damage taken from bosses by 2.5%.','Against bosses'],dunn:['Dunn\u2019s Warning II','Increases healing and shields by 2.5% while an enemy is casting a spell.','While an enemy is casting'],ledge:['Ledge Footing I','Deals 1.5% more damage while no party member is below 90% health.','No party member below 90% health'],ash:['Ash Walker I','Reduces damage taken by 1.5% while your target winds up an attack.','While the target winds up']};
const RAR={rare:{n:'Rare',ink:'#1a4469',c:'var(--rar-rare)',k:'rare'},very_rare:{n:'Very Rare',ink:'#4e2a78',c:'var(--rar-epic)',k:'epic'},signature:{n:'Signature',ink:'#7a1e15',c:'var(--rar-unique)',k:'unique'}};
const HERO={aldric:{n:'Aldric',sheet:'outfit_berserker',role:'Melee DPS',keys:['atkB','strB','defB']},brannoc:{n:'Brannoc',sheet:'outfit_knight',role:'Tank',keys:['defB','atkB','strB']},
 maela:{n:'Maela',sheet:'outfit_dawnward',role:'Healer',keys:['magicAtkB','magicStrB','defB']},tamsin:{n:'Tamsin',sheet:'outfit_sweeps_coat',role:'Ranged DPS',keys:['rangeAtkB','rangeStrB','defB']}};
/* a seal: item, Traits, rarity, who found it, where, Depth, hunt ('' this one), and per hero: worn piece, its Trait; b: the best fit */
const S1={it:'warlord',tr:['early'],r:'rare',by:'Aldric',at:'Hobb\u2019s Fell',dp:16,b:'aldric',h:{aldric:['choker'],brannoc:['choker'],maela:['warlord','dunn'],tamsin:['warlord']}},
 S2={it:'mshield',tr:['bailey','ash'],r:'very_rare',by:'Tamsin',at:'Hobb\u2019s Fell',dp:14,b:'brannoc',h:{aldric:['hatch'],brannoc:['cshield'],maela:['mbook'],tamsin:['mbow']}},
 S3={it:'mhelmF',tr:['ledge'],r:'rare',by:'Brannoc',at:'Hobb\u2019s Fell',dp:12,b:'aldric',h:{aldric:['mhelm'],brannoc:['mhelm'],maela:['shood'],tamsin:['shood']}},
 S4={it:'sbodyF',tr:['early'],r:'rare',by:'Maela',at:'Bellstone Cut',dp:9,old:1,b:'tamsin',h:{aldric:['mplate'],brannoc:['mplate'],maela:['sbody'],tamsin:['sbody','ledge']}},
 S5={it:'hatchH',tr:['early','ledge'],r:'very_rare',by:'Aldric',at:'Bellstone Cut',dp:11,old:1,b:'aldric',h:{aldric:['hatch'],brannoc:['mshield'],maela:['mbook'],tamsin:['mbow']}},
 S6={it:'cairn',tr:['cairn'],r:'signature',by:'Brannoc',at:'Muster Barrows',dp:19,old:1,b:'brannoc',h:{aldric:['mbelt'],brannoc:['mbelt'],maela:['sbelt'],tamsin:['sbelt']}},
 S7={it:'sbodyF',tr:['early','ledge'],r:'very_rare',by:'Tamsin',at:'Hobb\u2019s Fell',dp:15,b:'tamsin',h:{aldric:['mplate'],brannoc:['mplate'],maela:['sbody'],tamsin:['sbody','dunn','ash']}},
 MANY=[S4,S1,S3,S4,S3,S1,S4,S3,S1,S5,S2,S7,S5,S6].map((x,i)=>Object.assign({},x,{old:i%7<3||i===13?0:1,by:['Aldric','Maela','Brannoc','Tamsin'][i%4]})),
 E1={it:'lboots',tr:['ledge'],r:'rare',by:'Tamsin',at:'Meadowbrook Thicket',dp:3,b:'tamsin',h:{aldric:['bboots'],brannoc:['bboots'],maela:['aboots'],tamsin:['lboots']}};
/* a hero's hunt: Levels [from, to, progress now], skills raised, damage, healing, damage taken; d: a death */
const H=(k,lv,sk,dmg,heal,take,o)=>Object.assign({k,lv,sk,dmg,heal,take},o||{});
const LATE=[H('aldric',[63,65,.39],[['Melee',66,69],['Defense',58,59]],4800800,0,198900),H('brannoc',[63,65,.27],[['Defense',67,70],['Melee',60,61]],1658600,0,3803100),H('maela',[63,65,.36],[['Magic',68,71]],609000,4003900,73900),H('tamsin',[64,65,.45],[['Ranged',69,72]],4506100,0,156100)];
const LLOOT=[['mboots',1,['up',0,'sboots']],['hatchH',1,['side',0,'hatch']],['mhelmF',1,['side',1,'mhelm']],['mhelm',3,1],['sbody',3,1],['shood',4,1],['hatch',5,1],['mbow',4,1]];
/* what is worth a line: a hunt without any shows no section */
const HL=[['Personal Best','2,418,000 XP/h'],['New Depth Record','Depth 16'],['Ogre Hurler Mastery','Slayer'],['First Kill','Hobb']];
const late=o=>Object.assign({name:'Hobb\u2019s Fell',g:'late',cam:[900,640],el:460,xp:18538000,kills:4490,gold:81240,sup:20214,depth:16,end:'Party Returned',stam:140,purse:58848,party:LATE,loot:LLOOT,seals:[],hl:HL},o);
const EARLY=[H('aldric',[5,8,.35],[['Melee',7,11]],84800,0,1220),H('brannoc',[5,7,.93],[['Defense',6,10],['Melee',4,6]],36000,0,60200),H('maela',[5,8,.1],[['Magic',6,11]],0,58700,0),H('tamsin',[5,8,.52],[['Ranged',7,12]],72400,0,470)];
const ELOOT=[['lglovesF',1,['side',3,'lgloves']],['bhelm',3,1],['lhood',2,1],['aboots',2,1],['bboots',3,1]];
const EX=[
 ['four','Four Heroes',{name:'Meadowbrook Thicket',g:'early',cam:[780,530],el:150,xp:277000,kills:845,gold:6120,sup:679,depth:3,end:'Party Returned',stam:450,purse:6932,party:EARLY,loot:ELOOT,seals:[E1],hl:[['New Ground','Meadowbrook Thicket'],['New Depth Record','Depth 3']]}],
 ['solo','One Hero',{name:'Mill Cellar',g:'early',cam:[420,300],el:14,xp:3086,kills:62,gold:810,sup:6,depth:2,end:'Level Limit Reached',stam:586,purse:1210,party:[H('aldric',[1,5,.04],[['Melee',1,4],['Defense',1,2]],9240,0,610)],loot:[['bhelm',1,['up',0,null]],['lgloves',1,['up',0,null]]],seals:[]}],
 ['none','No Seals',late({hl:[]})],
 ['many','Fourteen Seals',late({seals:MANY})],
 ['mixed','Five Seals',late({seals:[S4,S5,S1,S2,S3]})],
 ['auto','Auto Open',late({seals:[S1,S2,S3],auto:1})],
 ['long','Long Hunt',late({el:718,xp:28934000,kills:7012,gold:126800,sup:31560,stam:0,purse:104230,depth:18,end:'Out of Stamina',seals:[S1,S2],party:[H('aldric',[62,65,.71],[['Melee',65,69],['Defense',57,59]],7493000,0,310400),H('brannoc',[62,65,.58],[['Defense',66,70],['Melee',59,61]],2588700,0,5935800),H('maela',[62,65,.66],[['Magic',67,72]],950500,6249200,115300),H('tamsin',[63,65,.8],[['Ranged',68,73]],7033100,0,243700)]})],
 ['death','Two Deaths',late({hl:[['New Depth Record','Depth 17']],el:291,xp:9870000,kills:2812,gold:50900,sup:12780,stam:309,purse:41200,depth:17,end:'Party Retreated',seals:[S2],party:[
  H('aldric',[63,64,.22],[['Melee',66,67]],2901300,0,188200,{d:{by:'Hobb',at:17,xp:1222515,bl:1,lost:.24}}),H('brannoc',[63,64,.61],[['Defense',67,69]],1049200,0,2405900),H('maela',[63,64,.7],[['Magic',68,70]],385300,2532800,96700),H('tamsin',[64,64,.12],[],2850600,0,164500,{d:{by:'Ogre Hurler',at:17,xp:2519000,bl:0,lost:.43}})]})],
 ['live','During a Hunt',late({live:1,hl:[['New Depth Record','Depth 13']],el:204,xp:8221000,kills:1991,gold:36010,sup:8960,stam:396,purse:31800,depth:13,seals:[Object.assign({},S1,{dp:12})]})],
 ['back','Coming Back',late({live:1,hl:HL.slice(1,3),back:1,el:455,away:432,xp:18336000,kills:4441,gold:80300,sup:19990,stam:145,purse:57900,seals:[S1,S3],party:LATE.slice(0,3).concat([H('tamsin',[64,64,.12],[],0,0,0,{job:['Fletching',41,43,'Maple Bow',36,'Finished']})])})]];
/* PROTOTYPE DATA for the Welcome Back examples, put inside the approved Hunt Report's own script by make.py.
   Items, Traits: src/data/items.js, gear-steps.js. XP lost: core/action-rules.js levelDeathLoss at Level 17 (694,838 total XP), 6%. */
Object.assign(IT,{
 ihelm:P('pixel/items/iron_helm','Iron Helm','Helmet',{defB:7,rangeAtkB:-2,magicAtkB:-4},20,10,150),
 iboots:P('pixel/items/iron_boots','Iron Boots','Boots',{defB:5,rangeAtkB:-1,magicAtkB:-2},20,10,105),
 ibelt:P('pixel/items/iron_belt','Iron Belt','Belt',{defB:5,rangeAtkB:-1,magicAtkB:-2},20,10,110),
 shelm:P('pixel/items/studded_helmet','Studded Leather Hood','Helmet',{defB:4,rangeAtkB:4,magicAtkB:-1},20,10,110),
 stboots:P('pixel/items/studded_boots','Studded Leather Boots','Boots',{defB:3,rangeAtkB:2,magicAtkB:-1},20,10,75),
 ahat:P('pixel/items/adept_helmet','Adept Hat','Helmet',{defB:2,atkB:-2,rangeAtkB:-1,magicAtkB:4,magicStrB:1},20,10,110),
 adboots:P('pixel/items/adept_boots','Adept Slippers','Boots',{defB:1,atkB:-1,rangeAtkB:-1,magicAtkB:3,magicStrB:1},20,10,75)});
TR.last=['Last Light I','Deals 1.5% more damage while the party\u2019s healer is below 50% mana.','Healer below 50% mana'];
const R1={it:'iboots',tr:['last'],r:'rare',by:'Aldric',at:'Mosslight Glade',dp:6,b:'aldric',h:{aldric:['bboots'],brannoc:['iboots'],maela:['adboots'],tamsin:['stboots']}};
const MLOOT=[['ihelm',1,['up',0,'bhelm']],['ibelt',2,1],['shelm',1,['up',3,'lhood']],['ahat',1,1],['stboots',2,1]];
EX.push(['return','Still Hunting',{name:'Mosslight Glade',live:1,back:1,el:270,away:235,xp:601200,kills:1986,gold:33100,sup:6480,stam:330,depth:7,end:'',purse:0,seals:[R1],loot:MLOOT,hl:[],
  tasks:[['Rat King','4,700 gp']],party:[H('aldric',[16,17,.58],[['Melee',16,18],['Defense',12,13]],312400,0,14900),H('brannoc',[16,17,.55],[['Defense',17,19],['Melee',13,14]],118200,0,241600),H('maela',[16,17,.52],[['Magic',16,18]],40300,228800,6100),H('tamsin',[16,17,.61],[['Ranged',16,18]],287900,0,8200)]}],
 ['ended','Hunt Ended',{name:'Mosslight Glade',back:1,el:462,away:600,xp:1027000,kills:3394,gold:56600,sup:11080,stam:0,depth:5,end:'Out of Stamina',purse:0,seals:[],loot:MLOOT,hl:[],
  tasks:[['Rat King','4,700 gp']],party:[H('aldric',[16,18,.22],[['Melee',16,19],['Defense',12,14]],534000,0,25500),H('brannoc',[16,17,.04],[['Defense',17,19],['Melee',13,14]],98100,0,203400,{d:{by:'Walking Vine',at:6,xp:41690,bl:0,lost:.36,risk:['Bold','Steady']}}),H('maela',[16,18,.18],[['Magic',16,19]],68900,391100,10400),H('tamsin',[16,18,.27],[['Ranged',16,19]],492100,0,14000)]}]);
const VD={up:['Upgrade','up'],side:['Trade-off','side'],cond:['Trade-off','side'],down:['Downgrade','down'],no:['Cannot Equip','no'],role:['Different Build','side'],same:['Same Item','no']};
const O={ex:'four',size:'fit',tab:'gear',view:'seal'};
let SC,RS=[],cur=null,sel=0,sold=false,pick=0,stored={},auto=false,SHE={},lastEx='';

const HR={},PIC={};
function build(){
 const arrow=(c,hi,up)=>px(7,7,r=>{const f=(x,y,w,h,k)=>r(x,up?y:6-y,w,h,k);f(3,0,1,1,hi);f(2,1,3,1,c);f(1,2,5,1,c);f(0,3,7,1,c);f(2,4,3,1,c);f(2,5,3,1,c)});
 HR.up=arrow('#8fa87a','#c3d4b0',true);HR.down=arrow('#b8776a','#d9a79b',false);
 HR.side=px(7,7,r=>{r(1,0,1,5,'#e6c986');r(0,1,3,1,'#e6c986');r(5,2,1,5,'#b59658');r(4,5,3,1,'#b59658')});
 HR.no=px(7,7,r=>r(1,3,5,1,'#8f8676'));
 HR.coin=px(7,7,r=>{r(1,0,5,7,'#050607');r(0,1,7,5,'#050607');r(1,1,5,5,'#b59658');r(2,1,3,1,'#f0d48a');r(1,2,1,2,'#f0d48a');r(3,2,1,3,'#5e4a2c');r(2,5,3,1,'#6b5632')});
 HR.skull=px(9,9,r=>{r(1,0,7,7,'#050607');r(0,1,9,5,'#050607');r(2,6,5,3,'#050607');r(2,1,5,1,'#efe6cf');r(1,2,7,3,'#d8cdb4');r(1,2,1,2,'#efe6cf');r(2,5,5,1,'#b8ab90');r(3,6,3,2,'#b8ab90');r(2,3,2,2,'#0b0a0c');r(5,3,2,2,'#0b0a0c');r(4,5,1,1,'#0b0a0c');r(4,7,1,1,'#0b0a0c')});
 for(const k in RAR)HR['s_'+k]=SEAL.icon(k)}

const PW=330,PH=98;let OPEN,EMB=[],SP=[],an=null;
const hash=(x,y,s)=>{let h=(x*374761393+y*668265263+s*1442695041)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296};
const vn=(x,y,s,q)=>{x/=s;y/=s;const X=Math.floor(x),Y=Math.floor(y),f=t=>t*t*(3-2*t),u=f(x-X),v=f(y-Y);return(hash(X,Y,q)*(1-u)+hash(X+1,Y,q)*u)*(1-v)+(hash(X,Y+1,q)*(1-u)+hash(X+1,Y+1,q)*u)*v};
/* the same aged paper as the Hunts chart (copied from hunts/index.html, paper) */
function paper(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#cdb88d';x.fillRect(0,0,w,h);
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let i=0;i<w*h/26;i++){const X=Math.floor(rnd()*w),Y=Math.floor(rnd()*h),k=rnd();x.fillStyle=k<.55?'#c4ae82':k<.85?'#d5c296':'#b9a378';x.fillRect(X,Y,1+(k>.97?2:1),1)}
 const edge=(X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)};
 for(let i=0;i<4;i++){const col=['#8e7651','#a8906a','#bba57b','#c5b084'][i];edge(i,i,w-2*i,1,col);edge(i,h-1-i,w-2*i,1,col);edge(i,i,1,h-2*i,col);edge(w-1-i,i,1,h-2*i,col)}
 for(let i=0;i<w*h/900;i++){const X=Math.floor(rnd()*w),Y=Math.floor(rnd()*h);x.fillStyle='rgba(120,90,50,.18)';x.fillRect(X,Y,2,1)}
 return c}
function sheetArt(){const c=el('canvas');c.width=PW;c.height=PH;const x=c.getContext('2d');EMB=[];x.drawImage(paper(PW,PH),0,0);
 const burn=[[12,86,15],[322,84,13],[325,24,6],[205,95,5]]; // where the fire has been at it
 const depth=(X,Y)=>{const ex=Math.min(X-9,PW-10-X)+(vn(Y,3,5,X<PW/2?1:2)-.5)*5+(hash(Y,X<PW/2?0:1,9)-.5)*1.2;let d=ex;for(const [bx,by,br] of burn)d=Math.min(d,Math.hypot((X-bx),(Y-by)*1.15)-br+(vn(X,Y,4,4)-.5)*5);return d};
 for(let Y=0;Y<PH;Y++)for(let X=0;X<PW;X++){const d=depth(X,Y);if(d<0){x.clearRect(X,Y,1,1);continue}let k;
  if(d<1){k='#140b07';if(X<44||X>286||Y>86){if(hash(X,Y,5)<.42)EMB.push([X,Y,hash(X,Y,6)*6|0])}}
  else if(d<2.2)k='#2c180d';else if(d<3.6)k='#573619';else if(d<5)k='#8e7651';
  else if(d<6.5&&hash(X,Y,13)<.5)k='#8e7651';else if(Y%31===0&&hash(X>>1,Y,14)<.8)k='#b9a378';else continue;
  x.fillStyle=k;x.fillRect(X,Y,1,1)}
 // ink: the hearth arch the find rests in
 const I=(X,Y,col)=>{if(depth(X,Y)<4)return;x.fillStyle=col||'#6b543a';x.fillRect(X,Y,1,1)},cx=53,cy=47;
 for(let a=0;a<=180;a+=1.2){const t=a*Math.PI/180;for(const [R,q] of [[31,.96],[25,.9]])if(hash(a*10|0,R,3)<q)I(Math.round(cx-Math.cos(t)*R),Math.round(cy-Math.sin(t)*R*.98))}
 for(let i=0;i<=9;i++){const t=i/9*Math.PI;for(let R=26;R<31;R++)I(Math.round(cx-Math.cos(t)*R),Math.round(cy-Math.sin(t)*R*.98))}
 for(const s of [-1,1])for(let Y=cy;Y<cy+30;Y++){I(cx+s*31,Y);I(cx+s*25,Y);if((Y-cy)%8===7)for(let R=26;R<31;R++)I(cx+s*R,Y)}
 for(let X=-35;X<=35;X++){I(cx+X,cy+30);if(X%2)I(cx+X,cy+32,'#8e7651')}
 for(let Y=cy-22;Y<cy+30;Y++)for(let X=-24;X<=24;X++){if(Y<cy&&Math.hypot(X,(Y-cy)/.98)>24)continue;if((X+Y)%4===0&&hash(X+99,Y,8)<.16+(Y>cy+18?.4:0))I(cx+X,Y,'#a8906a')}
 return c}
function roll(x,Y,h,w,lit){const X=Math.round((PW-w)/2),C=['#3a2a1c','#8e7651','#d5c296','#d5c296','#cdb88d','#b9a378','#8e7651','#3a2a1c'];for(let i=0;i<h;i++){const k=C[Math.min(7,Math.floor(i/h*8))];x.fillStyle=k;x.fillRect(X+(i===0||i===h-1?1:0),Y+i,w-(i===0||i===h-1?2:0),1)}
 for(let i=0;i<w;i+=1)if(hash(i,Y%3,21)<.09){x.fillStyle='rgba(120,90,50,.4)';x.fillRect(X+i,Y+1+(hash(i,1,22)*(h-2)|0),2,1)}
 for(const s of [0,1]){const ex=s?X+w-2:X;x.fillStyle='#3a2a1c';x.fillRect(ex,Y+1,2,h-2);x.fillStyle='#b9a378';x.fillRect(ex+(s?0:1),Y+3,1,Math.max(1,h-6))}
 x.fillStyle='rgba(5,6,7,.35)';x.fillRect(X+2,Y+h,w-4,2)}

const FIRE4=['#55200f','#b24e1e','#e08a3e','#ffd994','#e08a3e','#b24e1e'];
const sealed=()=>RS.filter(r=>!r.open), front=()=>sealed()[0]||null;
/* the seals waiting, one stack a rarity: at most three scrolls lie on each other, slightly out of line, and the count says the rest */
const KINDS=['rare','very_rare','signature'], CY=51, SR=17;
const kinds=()=>KINDS.filter(k=>sealed().some(r=>r.r===k)), ofKind=k=>sealed().filter(r=>r.r===k);
const spots=n=>n>2?[[57,94],[165,94],[273,94]]:n>1?[[86,138],[244,138]]:[[165,198]];
let LAY=[];
function lay(){const K=kinds(),P=spots(K.length);LAY=K.map((k,i)=>({k,cx:P[i][0],w:P[i][1],n:ofKind(k).length}));return LAY}
function stack(x,s,less,dim){const n=Math.min(3,s.n-(less||0));for(let i=n-1;i>=0;i--){const o=less?i+1:i;SEAL.scroll(x,s.cx+[0,-6,7][Math.min(2,o)],CY-[0,9,17][Math.min(2,o)],s.w,34,{rarity:s.k,seal:o===0,dim:Math.min(.78,(dim||0)+[0,.16,.32][Math.min(2,o)])||0})}}
/* TIMES (s): the wax cracks, breaks, the straps fall, the sheet unrolls, the item lands. A press during it goes straight to the end */
const T={crack:.62,burst:.64,roll:.92,open:.62,ink:1.42,end:2.1};
let ALLQ=null;
/* the rarity on the sheet: a ribbon bound round each roller, and the hearth's arch inked for it. Rare: a blue keystone. Very Rare: every other stone violet, silver between. Signature: gilt stones and a lit hearth */
function band(x,y,h,w,k){const P=SEAL.PAL[k],E=k==='signature'?SEAL.GILT:k==='very_rare'?SEAL.SILVER:P,X=Math.round((PW-w)/2);for(const X0 of [X+12,X+w-17])for(let i=0;i<h;i++){const q=i/(h-1),c=q<.12||q>.88?0:q<.4?3:q<.65?2:1;x.fillStyle=P[c];x.fillRect(X0,y+i,5,1);if(k!=='rare'&&c){x.fillStyle=E[Math.min(4,c+1)];x.fillRect(X0,y+i,1,1);x.fillRect(X0+4,y+i,1,1)}}}
function ornament(c,k){const x=c.getContext('2d'),P=SEAL.PAL[k],cx=53,cy=47,on=(X,Y,col,a)=>{const d=x.getImageData(X,Y,1,1).data;if(d[3]<255||d[0]<120)return;x.globalAlpha=a;x.fillStyle=col;x.fillRect(X,Y,1,1);x.globalAlpha=1};
 for(let Y=cy-31;Y<=cy;Y++)for(let X=cx-31;X<=cx+31;X++){const dx=X-cx,dy=(cy-Y)/.98,R=Math.hypot(dx,dy);if(R<26||R>30.4)continue;const s=Math.min(8,Math.floor(Math.atan2(dy,dx)/Math.PI*9)),h=hash(X,Y,61);
  if(s===4)on(X,Y,P[h<.3?3:2],.8);else if(k==='very_rare')on(X,Y,s%2?SEAL.SILVER[3]:P[3],s%2?.4:.5);else if(k==='signature')on(X,Y,SEAL.GILT[h<.25?4:h>.8?2:3],s%2?.75:.5)}
 if(k==='signature')for(const s of [-1,1])for(let Y=cy;Y<cy+30;Y++)for(let R=26;R<31;R++)on(cx+s*R,Y,SEAL.GILT[hash(R,Y,62)<.25?4:3],((Y-cy)>>3)%2?.75:.5);
 if(k==='very_rare')for(const s of [-1,1])for(let Y=cy;Y<cy+30;Y++)for(let R=26;R<31;R++)on(cx+s*R,Y,((Y-cy)>>3)%2?SEAL.SILVER[3]:P[3],((Y-cy)>>3)%2?.4:.5);
 if(k==='signature')for(let Y=cy-20;Y<cy+29;Y++)for(let X=cx-23;X<=cx+23;X++){const d=Math.hypot((X-cx)/24,(Y-cy-26)/44);if(d<1&&(X+Y)%2===0&&hash(X,Y,63)<(1-d)*.8)on(X,Y,'#e08a3e',.5)}
 return c}
const SHEET={};const sheetOf=k=>SHEET[k]||(SHEET[k]=(()=>{EMB=[];const c=ornament(sheetArt(),k);return{c,e:EMB}})());
function parch(){const cv=$('pc');if(!cv)return;const x=cv.getContext('2d');x.clearRect(0,0,PW,PH);const now=performance.now(),r0=an?an.r:cur;if(!r0)return;
 const t=an?(now-an.t0)/1000:r0.open?99:0,cy=CY,f=Math.floor(now/140),put=(X,Y,w,h,k)=>{x.fillStyle=k;x.fillRect(X,Y,w,h)};
 if(!an&&!r0.open){for(const s of LAY)stack(x,s,0,s.k===r0.r?0:.42);return}
 const u=Math.max(0,Math.min(1,(t-T.roll)/T.open)),e=u>=1?1:Math.min(1,Math.round((1-Math.pow(1-u,3))*28)/28),SH=sheetOf(r0.r);
 /* the chosen scroll comes to the middle, the rest fade behind it */
 const g0=an?Math.min(1,t/.24):1,go=g0*g0*(3-2*g0),X0=an?Math.round(an.cx+(165-an.cx)*go):165,W0=an?Math.round((an.w+(198-an.w)*go)/2)*2:198;
 if(an&&t<T.roll+.1){x.globalAlpha=Math.max(0,1-Math.max(0,t-.1)*2.2);for(const s of an.lay)stack(x,s,s.k===r0.r?1:0,.42);x.globalAlpha=1}
 if(e>0){const top=Math.round((cy-15)*(1-e))+1,bot=Math.round(cy+15+(PH-9-cy-15)*e),w=Math.round(198+(PW-22-198)*Math.min(1,e*1.7)),sx=e<1?Math.max(0,Math.round((PW-w)/2)+2):0,sw=PW-sx*2;
  x.drawImage(SH.c,sx,top+4,sw,bot-top-2,sx,top+4,sw,bot-top-2);
  if(e<1){const g=x.createLinearGradient(0,bot-14,0,bot);g.addColorStop(0,'rgba(58,30,12,0)');g.addColorStop(1,'rgba(58,30,12,.45)');x.fillStyle=g;x.fillRect(sx+6,bot-14,sw-12,12)}
  for(const [X,Y,p] of SH.e)if(Y>top+4&&Y<bot&&X>=sx&&X<sx+sw){const k=(f+p*2+X)%(t<2.6?6:9);if(k<6)put(X,Y,1,1,FIRE4[(k+p)%6])}
  const fat=Math.round(8+(1-e)*9);roll(x,top-Math.round((fat-8)/2),fat,w);roll(x,bot-2-Math.round((fat-8)/2),fat,w);band(x,top-Math.round((fat-8)/2),fat,w,r0.r);band(x,bot-2-Math.round((fat-8)/2),fat,w,r0.r)}
 else{const sh=t>.24&&t<T.crack?Math.round(Math.sin(t*70)*Math.min(1,t*4)):0;SEAL.scroll(x,X0+sh,cy,W0,34,{straps:t<T.burst});
  if(t<T.burst){SEAL.draw(x,X0+sh,cy,SR,r0.r);if(t>.2)SEAL.cracks(x,X0+sh,cy,SR,r0.r,9,Math.min(1,(t-.2)/(T.crack-.2)))}}
 if(an&&t>=T.burst&&t<1.9){const d=t-T.burst,fall=Math.round(d*d*150+d*14);if(cy-17+fall<PH+10){const S=SEAL.straps(198);for(const i of [0,1])SEAL.strap(x,Math.round(66+S[i]+(i?1:-1)*d*16),cy-17,i,fall)}
  const pc=an.pc||(an.pc=SEAL.shards(SR,r0.r,9)),q=d+.03;for(const p of pc){const X=165+p.x+p.vx*q,Y=cy+p.y+p.vy*q+q*q*165;if(Y<PH+20)x.drawImage(p.c,Math.round(X),Math.round(Y))}
  const C=SEAL.PAL[r0.r];for(const q of SP){if(d>q[2])continue;put(Math.round(165+q[0]*d*90),Math.round(cy+q[1]*d*70+d*d*80),q[3],q[3],q[4]?FIRE4[2]:C[3+(q[3]>1?0:1)])}}
 if(an&&!an.shown&&t>=T.ink)reveal(true);if(an&&t>T.end)an=null}
function reveal(go){an.shown=true;an.r.open=true;$('sheet').className='';tools();if(O.tab!=='gear')O.tab='gear';pickSel();ink(go);side();heroes();if(ALLQ)allNext(250)}
function skip(){if(!an)return;const was=an.shown;if(ALLQ){clearTimeout(ALLQ.t);ALLQ.list.forEach(r=>r.open=true);ALLQ.list=[]}if(!was)reveal(false);else ink(false);an=null;ALLQ=null;side();tools();parch()}
function breakSeal(){if(an){skip();return}const r=cur&&!cur.open?cur:front();if(!r)return;cur=r;$('sheet').className='breaking';$('sheet').querySelectorAll('.brk,.stk').forEach(n=>n.remove());
 if(matchMedia('(prefers-reduced-motion:reduce)').matches){r.open=true;pickSel();draw2();return}
 SP=Array.from({length:34},()=>{const a=Math.random()*6.28,v=.35+Math.random();return[Math.cos(a)*v,Math.sin(a)*v-.6,.25+Math.random()*.55,Math.random()<.3?2:1,Math.random()<.22]});const s=LAY.find(q=>q.k===r.r)||{cx:165,w:198};an={t0:performance.now(),r,cx:s.cx,w:s.w,lay:LAY}}
/* every seal, or every seal of one rarity: the front one unrolls, the rest give way one after another on the shelf */
function breakAll(k){const f=cur&&!cur.open?cur:front(),L=sealed().filter(r=>!k||r.r===k).sort((a,b)=>(b===f)-(a===f));if(!L.length)return;cur=L[0];ALLQ={list:L.slice(1),t:0};breakSeal()}
function allNext(ms){if(!ALLQ)return;const r=ALLQ.list.shift();if(!r){ALLQ=null;return}ALLQ.t=setTimeout(()=>{r.open=true;side(r.id);allNext(190)},ms)}
function ink(go){const r=cur,h=$('ink');if(!r||!r.open){h.className='';return}const it=IT[r.it],R=RAR[r.r],s=it.s,jw=s.strB&&s.magicStrB,rows=jw?[['All Accuracy','+'+s.atkB],['All Damage','+'+s.strB]]:Object.keys(s).map(k=>[LAB[k],sgn(s[k])]);
 h.style.setProperty('--ri',R.ink);h.innerHTML=`<div class="it"></div><div class="nm"><div class="ty">${R.n} ${it.ty==='Body'?'Body Armor':it.ty}</div><div class="n"${it.n.length>19?' style="font-size:18px"':''}>${it.n}</div><div class="trs">${r.tr.map(k=>`<div class="tr">${r.r==='signature'?'':`<b>${TR[k][0]}</b>`}<span>${TR[k][1]}</span></div>`).join('')}</div></div>
  <div class="st">${rows.map(a=>`<div><span>${a[0]}</span><b>${a[1]}</b></div>`).join('')}<div><span>Item Level</span><b>${it.il||5}</b></div><div><span>Required Level</span><b>${it.rq}</b></div><div class="g"><span>Found By</span><b>${r.by}</b></div>${rows.length<3?`<div><span>Depth</span><b>${r.dp}</b></div>`:''}</div>`;
 h.firstChild.appendChild(PIC[r.it]);h.className='on'+(go?' go':'')}

/* one long hearthstone at the heroes' own scale: a 55 px slot a hero, coals lit under the chosen one */
function ledge(){const c=$('ledge');if(!c)return;const n=SC.party.length,W=n*55;if(c.width!==W)c.width=W;const x=c.getContext('2d');x.clearRect(0,0,W,14);const r=(X,Y,w,h,k)=>{x.fillStyle=k;x.fillRect(X,Y,w,h)};
 for(let X=2;X<W-2;X++){const j=hash(X>>2,0,31)<.25?1:0;r(X,1+j,1,1,'#050607');r(X,2+j,1,5-j,'#41464b');r(X,2+j,1,1,hash(X,1,32)<.3?'#4c5257':'#5a6064');for(let Y=3;Y<7;Y++){const q=hash(X,Y,33);if(q<.12)r(X,Y,1,1,'#383c40');else if(q>.93)r(X,Y,1,1,'#50555a')}
  r(X,7,1,1,'#050607');r(X,8,1,4,'#25282c');r(X,8,1,1,'#30343a');if(hash(X,9,34)<.14)r(X,9,1,1,'#1b1e21');r(X,12,1,1,'#050607')}
 for(let i=1;i<n;i++){r(i*55,2,1,5,'#1e2022');r(i*55,8,1,4,'#101214')}
 [[24,4],[25,5],[26,5],[27,6],[140,3],[141,4],[141,5],[196,5],[197,4]].forEach(([X,Y])=>X<W-3&&r(X,Y,1,1,'#1e2022'));
 SC.party.forEach((h,i)=>{const cx=27+i*55;r(cx-9,4,19,2,'#1d2023');r(cx-6,6,13,1,'#2a2d30');r(cx-17,9,35,2,'#050607');if(i===sel){const f=Math.floor(performance.now()/420);for(let X=-16;X<17;X++){const q=hash(X,2,41),b=Math.abs(X)/17;if(q<b*.7)continue;const k=(hash(X,f>>1,42)*3|0);r(cx+X,10,1,1,'#7c2c14');r(cx+X,9,1,1,['#b24e1e','#e08a3e','#f6b45a'][k]);if(q>.8&&b<.7)r(cx+X,8,1,1,k?'#ffd994':'#e08a3e')}}})}
function heroAnim(){const f=Math.floor(performance.now()/260);document.querySelectorAll('canvas.h').forEach((c,i)=>{const h=SC.party[i],sh=SHE[h.k],x=c.getContext('2d');x.clearRect(0,0,64,53);let R=sh.rows['idle:s'],n=h.d?0:(f+i)%R.n;if(h.act){const a=sh.rows['attack:s'],k=Math.floor((performance.now()-h.act)/95);if(a&&k<a.n){R=a;n=k}else h.act=0}
  x.drawImage(sh.img,n*sh.fw,R.row*sh.fh+9,64,53,0,0,64,53)})}

/* ══ the comparison: only from numbers and Traits on the screen ══ */
function deltas(it,worn,k){return HERO[k].keys.map(q=>[LAB[q],(it.s[q]||0)-(worn?worn.s[q]||0:0)]).filter(a=>a[1])}
/* the game's own rules only: a hero's Level, and what a weapon does to its role and its off hand. Any hero wears any armor */
const ROLEOF={'Paired Axes':'Berserker','Bow':'Ranger'},NOW={aldric:'Berserker',brannoc:'Knight',maela:'Healer',tamsin:'Ranger'};
function blocked(it,k){const h=SC.party.find(p=>p.k===k);if(h&&h.lv[1]<it.rq)return{v:'no',why:'Requires Level '+it.rq+' \u00b7 has '+h.lv[1]};
 if(ROLEOF[it.ty]&&ROLEOF[it.ty]!==NOW[k])return{v:'role',why:NOW[k]+' becomes '+ROLEOF[it.ty]};
 if(it.ty==='Shield'&&(k==='aldric'||k==='tamsin'))return{v:'down',why:'Unequips '+(k==='aldric'?'Mithril Hatchets':'Maple Bow')};return null}
function verdict(r,k){const it=IT[r.it],[wk,wt]=r.h[k],worn=IT[wk],no=blocked(it,k);if(no)return Object.assign({d:[]},no);
 const d=deltas(it,worn,k),up=d.filter(a=>a[1]>0),dn=d.filter(a=>a[1]<0);
 if(!dn.length&&!wt)return{v:'up',why:'',d};if(up.length&&(dn.length||wt))return{v:'side',why:'',d};
 /* a small loss for a conditional Trait depends on the hunt; two losses, or a quarter of the worn piece's number, is a downgrade */
 const bad=dn.length>1||dn.some(a=>{const k2=Object.keys(LAB).find(q=>LAB[q]===a[0]);return worn&&-a[1]>=.5*Math.abs(worn.s[k2]||1)});if(!up.length&&(dn.length||wt))return{v:bad?'down':'cond',why:bad?'':TR[r.tr[0]][2],d};
 return{v:'cond',why:TR[r.tr[0]][2],d}}
const dRow=(l,v)=>HK.row(l,`<span class="${v>0?'pos':'neg'}">${sgn(v)}</span>`);
const trRow=(k,w,c,rc)=>{const n=HK.row(`<span class="t" style="--rc:${rc}">${k==='cairn'?'Signature Effect':TR[k][0]}</span>`,`<span class="${c}">${w}</span>`);HK.hover(n,()=>HK.tipHtml({name:TR[k][0],color:rc},`<div style="max-width:240px;white-space:normal">${TR[k][1]}</div>`));return n};
function pieceTip(it,o){o=o||{};const R=o.tr&&RAR[o.r||'rare'],col=R?R.c:'var(--ink)';let b=it.s?Object.keys(it.s).map(k=>HK.tr(LAB[k],sgn(it.s[k]))).join(''):'';
 if(R)b+=HK.rule+o.tr.map(k=>`<div style="max-width:240px;white-space:normal;margin-bottom:6px"><b style="display:block;font:700 15px/18px 'Alegreya Sans SC',sans-serif;letter-spacing:.03em;color:${col}">${TR[k][0]}</b>${TR[k][1]}</div>`).join('');
 if(o.who!=null&&SC.party[o.who]){const k=SC.party[o.who].k,w=IT[o.worn]||null;b+=HK.rule+`<div class="cmp">${HERO[k].n} \u00b7 Compared to ${w?w.n:'Empty'}</div>`+deltas(it,w,k).map(a=>HK.tr(a[0],sgn(a[1]),a[1]>0?'pos':'neg')).join('')}
 b+=HK.rule+HK.tr('Required Level',it.rq,'sub');if(o.q>1)b+=HK.tr('Quantity',fmt(o.q),'sub');if(!R)b+=HK.tr('Value',`<span class="gold">${fmt(it.v*(o.q||1))} gp</span>`,'sub');
 return HK.tipHtml({icon:IC(it.ic),px:true,name:it.n,color:col,gem:R?R.c:null,sub:R?`${R.n} ${it.ty==='Body'?'Body Armor':it.ty}`:it.ty+(it.il?` \u00b7 Item Level ${it.il}`:'')},b)}
const lvUp=h=>h.lv[1]>h.lv[0];
function xpBar(h){const b=HK.bar('xp',h.lv[2]);if(h.d){const l=el('u','lost');l.style.left=h.lv[2]*100+"%";l.style.width=Math.min(1-h.lv[2],h.d.lost)*96+'%';b.appendChild(l)}HK.hover(b,()=>HK.tipHtml({name:'XP to Level '+(h.lv[1]+1)},HK.tr('Progress',Math.round(h.lv[2]*100)+'%')+(h.d?HK.tr('XP Lost','\u2212'+fmt(h.d.xp)+' XP','neg'):'')));return b}
/* THE RESULTS: each hero's own accomplishment first. A tank is not measured by damage */
function results(h,i){const d=el('div','res'),R=HERO[h.k],tot=q=>SC.party.reduce((a,p)=>a+p[q],0),many=SC.party.length>1,pct=q=>many?Math.round(h[q]/tot(q)*100)+'% of party':'';
 d.append(el('div','lv1',`<span>Level</span><b class="${lvUp(h)?'up':''}">${lvUp(h)?h.lv[0]+' \u2192 '+h.lv[1]:h.lv[1]}</b>`),xpBar(h));
 const lead=(l,v,s)=>d.appendChild(el('div','lead',`<div class="l">${l}</div><div class="v"><span>${v}</span><em>${s||''}</em></div>`));
 if(h.job){const [sk,a,b,it,n,st]=h.job;lead('Work',it+' \u00d7'+n,'');d.append(HK.row(sk,a+' \u2192 '+b),HK.row('Status',st));return d}
 const q=R.role==='Tank'?'take':R.role==='Healer'?'heal':'dmg';lead({take:'Damage Taken',heal:'Healing Done',dmg:'Damage Dealt'}[q],fmt(h[q]),pct(q));
 const R3=h.sk.slice(0,2).map(([s,a,b])=>HK.row(s,a+' \u2192 '+b));if(h.d)R3.push(HK.row('XP Lost',`<span class="neg">\u2212${fmt(h.d.xp)}</span>`));
 R3.push(q==='heal'?HK.row('HPS',fmt(Math.round(h.heal/SC.el/60))):HK.row('DPS',fmt(Math.round(h.dmg/SC.el/60))));if(R3.length<3)R3.push(q==='dmg'?HK.row('Damage Taken',fmt(h.take)):HK.row('Damage Dealt',fmt(h.dmg)));
 d.append(...R3.slice(0,3));HK.hover(d,()=>HK.tipHtml({name:HERO[h.k].n,sub:R.role},[['Damage Dealt',h.dmg],['Healing Done',h.heal],['Damage Taken',h.take]].map(a=>HK.tr(a[0],a[1]?fmt(a[1]):'\u2013')).join('')+HK.tr('DPS',fmt(Math.round(h.dmg/SC.el/60)))+HK.tr('HPS',fmt(Math.round(h.heal/SC.el/60)))+h.sk.map(a=>HK.tr(a[0],a[1]+' \u2192 '+a[2],'sub')).join('')));return d}
/* the comparison, in one order everywhere: numbers, Traits gained, Traits lost. It shows as many lines as the window has room for; past that the last line opens the rest */
const LINES=()=>$('stage').clientHeight>=860?8:5;
function gear(h,i){const r=cur,it=IT[r.it],R=RAR[r.r],[wk,...wt]=r.h[h.k],on=r.on===h.k,worn=on?it:IT[wk],V=verdict(r,h.k),d=el('div','cp');
 const w=el('div','wn');w.append(HK.slot({icon:IC(worn.ic),px:true,eq:true,rarity:on?R.k:wt.length>1?'epic':wt.length?'rare':null,tip:()=>pieceTip(worn,on?{tr:r.tr,r:r.r}:wt.length?{tr:wt,r:wt.length>1?'very_rare':'rare'}:{})}),el('div',null,`<small>Equipped</small>${worn.n}`));d.appendChild(w);if(on)return d;
 const X=VD[V.v],best=r.b===h.k&&V.v==='up';d.appendChild(el('div','vd '+(X[1]==='up'?'pos':X[1]==='down'?'neg':''),`<i style="background-image:url(${HR[X[1]]})"></i>${best?'Recommended':V.lab||X[0]}`+(V.why?`<small>${V.why}</small>`:'')));
 const sig=r.r==='signature',L=V.v==='no'||V.v==='role'?[]:V.d.map(a=>()=>dRow(...a)).concat(r.tr.map(k=>()=>trRow(k,'New','pos',R.c)),wt.map(k=>()=>trRow(k,'Lost','neg',wt.length>1?'var(--rar-epic)':'var(--rar-rare)')));
 const rows=el('div','rows'),max=LINES()-(V.why?1:0),n=L.length>max?max-1:L.length;L.slice(0,n).forEach(f=>rows.appendChild(f()));
 if(n<L.length){const m=el('div','more',`${L.length-n} More`);HK.hover(m,()=>{const q=k=>`<b style="font:700 14px/18px 'Alegreya Sans SC',sans-serif;letter-spacing:.03em">${TR[k][0]}</b>`;return HK.tipHtml({name:it.n,color:R.c,sub:HERO[h.k].n+' \u00b7 Compared to '+worn.n},V.d.map(a=>HK.tr(a[0],sgn(a[1]),a[1]>0?'pos':'neg')).join('')+HK.rule+r.tr.map(k=>HK.tr(q(k),'New','pos')).join('')+wt.map(k=>HK.tr(q(k),'Lost','neg')).join(''))});rows.appendChild(m)}
 d.appendChild(rows);return d}
function heroes(){const t=$('tip');if(t)t.style.display='none';const co=$('co'),n=SC.party.length,x0=(660-n*165)/2,cmp=cur&&cur.open&&O.tab==='gear',big=!cur;co.querySelectorAll('.hc,.vt').forEach(e=>e.remove());
 co.style.top=cur?'190px':'0';const z=!big?3:n===1?5:4,ht=53*z,up=6*z,off=big?18:0;
 if(cur&&cur.open){const tb=el('div','vt');for(const [k,l] of [['gear','Equipment'],['res','Hunt Results']]){const s=el('span',O.tab===k?'on':'',l);s.onclick=()=>{O.tab=k;heroes()};tb.appendChild(s)}co.appendChild(tb)}
 const L=$('ledge');L.style.left=x0+'px';L.style.width=n*165+'px';L.style.top=(22+off+3+ht-up-24)+'px';
 SC.party.forEach((h,i)=>{const c=el('div','hc'+(i===sel?' sel':'')+(h.d?' dead':''));c.style.left=x0+i*165+'px';
  c.appendChild(el('div','who',(h.d?`<i style="background-image:url(${HR.skull})"></i>`:'')+HERO[h.k].n));const cv=el('canvas','h');cv.width=64;cv.height=53;cv.style.cssText=`width:${64*z}px;height:${ht}px;left:${82-32*z}px;top:${off+3-up}px`;c.appendChild(cv);
  const d=el('div','dn');d.style.top=(off+3+ht-up+17)+'px';d.style.height=cmp?(LINES()>5?214:158)+'px':'auto';
  if(cmp)d.append(gear(h,i));else d.appendChild(results(h,i));c.appendChild(d);
  c.onclick=()=>{if(sel!==i){sel=i;heroes();tools()}};co.appendChild(c)});heroAnim();ledge()}

/* ══ left column ══ */
const spareSum=()=>SC.loot.filter(l=>l[2]===1&&!stored[l[0]]).reduce((a,l)=>a+IT[l[0]].v*l[1],0), lootSum=()=>SC.loot.reduce((a,l)=>a+IT[l[0]].v*l[1],0);
/* what still lies in the inventory from this hunt */
const kept=()=>SC.loot.filter(l=>!(sold&&l[2]===1&&!stored[l[0]])&&(SC.live||!stored[l[0]]));
/* Deposit: in town it goes now; on a hunt the hero is away from Storage, so the piece is marked and goes at the return (the loot plan's Deposit) */
function deposit(ids){ids.forEach(i=>stored[i]=!(SC.live&&ids.length===1&&stored[i]));side();foot()}
function side(pop){const L=$('left');L.innerHTML='';const grp=t=>{const g=el('div','grp');g.appendChild(HK.sec(t));L.appendChild(g);return g};
 if(RS.length){const g=grp('Seals'),s=el('div','shelf seals'),W=sealed();
  const a=el('span','auto',`<i style="background-image:url(${auto?HK.PX.chkOn:HK.PX.chk})"></i>Auto-open Seals`);HK.hover(a,()=>HK.tipHtml({name:'Auto-open Seals'},'<div style="max-width:220px;white-space:normal">Opens each seal as soon as it is found. Opened items stay here.</div>'));a.onclick=()=>{auto=!auto;if(auto&&sealed().length)breakAll();side()};g.firstChild.appendChild(a);
  for(const k of kinds()){const Q=ofKind(k),old=Q.filter(r=>r.old).length,b=HK.slot({icon:HR['s_'+k],px:true,q:Q.length>1?Q.length:null,tip:()=>HK.tipHtml({name:(k==='rare'?'':RAR[k].n+' ')+(k==='rare'?'Rare Seal':'Seal')+' \u00d7'+Q.length,color:RAR[k].c},HK.tr('Found This Hunt',Q.length-old)+HK.tr('From Earlier Hunts',old)+HK.rule+'<div style="max-width:220px;white-space:normal">Contains '+(k==='signature'?'a Signature':'a '+RAR[k].n)+' item. Takes no inventory space.<br>Auto-open: '+(auto?'On':'Off')+'</div>')});if(cur&&!cur.open&&cur.r===k)b.classList.add('on');b.onclick=()=>{if(an)return;cur=Q[0];pickSel();draw2()};s.appendChild(b)}
  for(const r of RS.filter(r=>r.open&&!r.dep)){const b=HK.slot({icon:IC(IT[r.it].ic),px:true,rarity:RAR[r.r].k,tip:()=>pieceTip(IT[r.it],{tr:r.tr,r:r.r})});if(cur===r)b.classList.add('on');if(pop===r.id)b.classList.add('pop');b.onclick=()=>{if(an)return;cur=r;O.tab='gear';pickSel();draw2()};s.appendChild(b)}
  while(s.children.length<6)s.appendChild(HK.slot({}));g.appendChild(s);
  const old=RS.filter(r=>r.old).length;g.appendChild(HK.row('Found This Hunt',RS.length-old));if(old)g.appendChild(HK.row('From Earlier Hunts',old))}
 const D=SC.party.filter(h=>h.d);if(D.length){const g=grp(D.length>1?'Deaths':'Death');D.forEach(h=>{const b=el('div','dth');b.append(el('div','who',`<i style="background-image:url(${HR.skull})"></i>${HERO[h.k].n} was slain by ${h.d.by}.`),HK.row('XP Lost',`<span class="neg">\u2212${fmt(h.d.xp)}</span>`),HK.row('Blessing',h.d.bl?'Consumed \u00b7 50% Less XP Lost':'None'));if(h.d.risk)b.append(HK.row('Risk',h.d.risk.join(' \u2192 ')));g.appendChild(b)})}
 const K=kept(),g=grp('Loot Kept');g.firstChild.appendChild(el('span','tot',K.length?'Sells for '+fmt(K.reduce((a,l)=>a+IT[l[0]].v*l[1],0))+' gp':''));const s=el('div','shelf loot');s.id='rr-loot';pick=Math.max(0,Math.min(pick,K.length-1));
 K.forEach((l,i)=>{const sp=l[2]===1,it=IT[l[0]],f=Array.isArray(l[2])?l[2]:null,b=HK.slot({icon:IC(it.ic),px:true,q:l[1]>1?l[1]:null,tip:()=>pieceTip(it,{q:l[1],who:f?f[1]:null,worn:f?f[2]:null})});if(sp&&!stored[l[0]])b.classList.add('spare');if(stored[l[0]])b.classList.add('dep');if(f||sp){const m=el('i','mk');m.style.backgroundImage=`url(${f?HR[f[0]]:HR.coin})`;b.appendChild(m)}if(i===pick)b.classList.add('on');b.onclick=()=>{pick=i;side()};s.appendChild(b)});
 while(s.children.length<12)s.appendChild(HK.slot({}));g.appendChild(s);
 if(K.length){const l=K[pick],it=IT[l[0]],on=stored[l[0]],a=el('div','act');a.append(el('span','nm',it.n+(l[1]>1?' \u00d7'+l[1]:'')),HK.btn(on?'Cancel Deposit':'Deposit',{on:()=>deposit([l[0]])}));HK.hover(a.lastChild,()=>HK.tipHtml({name:on?'Cancel Deposit':'Deposit'},`<div style="max-width:210px;white-space:normal">${on?'Keeps this item in the inventory.':SC.live?'Moves to Storage when the party returns to town.':'Moves '+(l[1]>1?'all '+l[1]:'it')+' to Storage.'}</div>`));g.appendChild(a)}
 {const m=grp('Net Profit');m.firstChild.appendChild(el('span','tot',fmt(SC.gold+lootSum()-SC.sup)+' gp'));m.append(HK.row('Gold Collected','+'+fmt(SC.gold)+' gp'),HK.row('Loot Value','+'+fmt(lootSum())+' gp'),HK.row('Supply Cost','\u2212'+fmt(SC.sup)+' gp'))}
 if(SC.tasks){const h=grp('Tasks Completed');SC.tasks.forEach(a=>h.appendChild(HK.row(a[0],`<span class="gold">+${a[1]}</span>`)))}
 if(SC.hl&&SC.hl.length){const h=grp('Hunt Highlights');SC.hl.slice(0,D.length?1:4).forEach(a=>h.appendChild(HK.row(a[0],`<span class="hl">${a[1]}</span>`)))}}
function head(){const h=$('hdr'),k=SC.back?'Welcome Back':SC.live?'Hunting Now':'Hunt Complete',hrs=SC.el/60,net=SC.gold+lootSum()-SC.sup,ups=SC.party.reduce((a,p)=>a+p.lv[1]-p.lv[0],0);
 h.innerHTML=`<div><div class="kick${SC.live?' live':''}">${k}${SC.back?` \u00b7 Away ${span(SC.away)}`:''}</div><div class="pl">${SC.name}</div><div class="ds">${SC.back&&SC.live?'Still Hunting':SC.live?'Depth '+SC.depth:SC.end}${SC.live&&!SC.back?'':` \u00b7 Depth ${SC.depth}`}</div></div><div class="figs"></div>`;
 const F=h.lastChild,fig=(l,v,r,tip)=>{const e=el('div','fig',`<div class="l">${l}</div><div class="v">${v}</div><div class="r">${r}</div>`);if(tip)HK.hover(e,tip);F.appendChild(e)};
 fig('Duration',span(SC.el),ups?`${ups} ${SC.party.length>1?'Party ':''}Level${ups>1?'s':''} Gained`:'&nbsp;');{const lost=SC.party.reduce((a,p)=>a+(p.d?p.d.xp:0),0);fig(lost?'Net XP Gained':'XP Gained',fmt(SC.xp-lost),fmt(Math.round((SC.xp-lost)/hrs))+' XP/h',()=>HK.tipHtml({name:lost?'Net XP Gained':'XP Gained'},HK.tr('XP Earned',fmt(SC.xp))+(lost?HK.tr('XP Lost','\u2212'+fmt(lost),'neg')+HK.rule+HK.tr('Net XP Gained',fmt(SC.xp-lost)):'')))}
 fig('Net Profit',fmt(net)+'<small>gp</small>',fmt(Math.round(net/hrs))+' gp/h',()=>HK.tipHtml({name:'Net Profit'},HK.tr('Gold Collected','+'+fmt(SC.gold)+' gp')+HK.tr('Loot Value','+'+fmt(lootSum())+' gp')+HK.tr('Supply Cost','\u2212'+fmt(SC.sup)+' gp')+HK.rule+HK.tr('Rares and Seals','Not Included','sub')));fig('Kills',fmt(SC.kills),fmt(Math.round(SC.kills/hrs))+' kills/h')}
function foot(){const f=$('foot'),out=SC.stam<=0,sum=spareSum();f.innerHTML='';f.append(el('span','fact'+(out?' warn':''),`Stamina Remaining<b>${out?'0m':span(SC.stam)}</b>`),el('span','gr'));
 if(sum&&!SC.live){const b=HK.btn(sold?'Spare Gear Sold':`Sell Spare Gear for ${fmt(sum)} gp`,{off:!!sold,on:()=>{if(sold)return;sold=sum;side();foot()}});HK.hover(b,()=>HK.tipHtml({name:'Sell Spare Gear'},SC.loot.filter(l=>l[2]===1&&!stored[l[0]]).map(l=>HK.tr(IT[l[0]].n+(l[1]>1?' \u00d7'+l[1]:''),fmt(IT[l[0]].v*l[1])+' gp')).join('')+HK.rule+HK.tr('Rares and Seals','Never Sold','sub')));b.addEventListener('mouseenter',()=>$('loot').classList.add('sale'));b.addEventListener('mouseleave',()=>$('loot').classList.remove('sale'));f.append(b)}
 if(SC.live)f.append(HK.btn('Leave Hunt',{on:()=>leave('Returning to Havora')}),HK.btn('Continue Hunting',{sel:true,on:()=>leave('Hunting \u00b7 '+SC.name)}));else f.append(HK.btn('Return to Town',{sel:out,on:()=>leave('Havora')}),HK.btn('Hunt Again',{sel:!out,off:out,on:()=>out||leave('Hunting \u00b7 '+SC.name)}))}
function leave(t){skip();$('report').style.display=$('veil').style.display='none';if(window.onReturn)onReturn(t)}
/* under the scroll: the seal's presses; under an opened Rare: put it on the lit hero, or in Storage */
function tools(){const s=$('sheet'),r=cur;if(!s)return;s.querySelectorAll('.brk,.stk').forEach(n=>n.remove());if(!r||an&&!an.shown)return;const b=el('div','brk');
 if(!r.open){const K=lay(),n=ofKind(r.r).length;b.appendChild(HK.btn('Break Seal',{sel:true,on:breakSeal}));if(K.length>1&&n>1)b.appendChild(HK.btn(`Open All ${RAR[r.r].n} (${n})`,{on:()=>breakAll(r.r)}));if(sealed().length>1)b.appendChild(HK.btn(`Open All (${sealed().length})`,{on:()=>breakAll()}));
  for(const q of K){const t=el('div','stk'+(q.k===r.r?' on':''),`<span style="color:${RAR[q.k].c}">${RAR[q.k].n}</span>${q.n>1?`<b>\u00d7${q.n}</b>`:''}`);t.style.left=(q.cx-54)*2+'px';s.appendChild(t)}}
 else{const h=SC.party[sel],V=verdict(r,h.k),name=HERO[h.k].n;if(r.on)b.appendChild(HK.btn('Equipped on '+HERO[r.on].n,{off:true}));else{if(V.v!=='no')b.appendChild(HK.btn('Equip on '+name,{sel:true,on:()=>{r.on=h.k;h.act=performance.now();$('tip').style.display='none';side();heroes();tools()}}));
   const d=HK.btn('Deposit',{on:()=>{r.dep=true;$('tip').style.display='none';cur=front()||RS.find(q=>q.open&&!q.dep)||null;pickSel();cur?draw2():draw3()}});HK.hover(d,()=>HK.tipHtml({name:'Deposit'},'<div style="max-width:210px;white-space:normal">Moves this item to Storage. Any hero can withdraw it.</div>'));b.appendChild(d)}
  b.classList.add('op');if(sealed().length){const n=el('div','brk nx');n.appendChild(HK.btn('Next Seal',{on:()=>{cur=front();pickSel();draw2()}}));s.appendChild(n)}}
 s.appendChild(b)}
const draw3=()=>{$('sheet').style.display='none';side();heroes()};
function draw2(){const s=$('sheet'),r=cur;s.className=r&&!r.open?'sealed':'';s.style.display=r?'block':'none';lay();tools();
 $('pc').onclick=e=>{if(an){skip();return}if(!cur||cur.open)return;const X=(e.offsetX)/2,q=LAY.slice().sort((a,b)=>Math.abs(a.cx-X)-Math.abs(b.cx-X))[0];if(q&&q.k!==cur.r){cur=ofKind(q.k)[0];side();draw2()}else breakSeal()};ink(false);side();heroes();parch()}
const pickSel=()=>{if(cur)sel=Math.max(0,SC.party.findIndex(h=>h.k===cur.b))};
function draw(){clearTimeout(ALLQ&&ALLQ.t);ALLQ=null;an=null;pick=0;stored={};const host=$('report');host.innerHTML='';host.style.display=$('veil').style.display='block';$('done').style.display='none';SC=EX.find(e=>e[0]===O.ex)[2];SC.party.forEach(h=>h.act=0);sold=false;sel=0;auto=!!SC.auto;
 if(O.ex!==lastEx){lastEx=O.ex;O.tab='gear'}RS=SC.seals.map((r,i)=>Object.assign({},r,{id:i+1,dep:false,open:auto||O.view==='open',on:null}));cur=front()||RS[0]||null;pickSel();
 const pad=HK.A.FC*S+6,w=HK.window({title:'Hunt Report',w:970+pad*2,h:Math.min((cur?(LINES()>5?720:664):SC.party.length>1?566:606)+pad*2,$('stage').clientHeight-26),controls:['close']});w.ctl.close.onclick=()=>leave(SC.name);
 w.body.innerHTML='<div class="hdr" id="rr-hdr"></div><div class="cols"><div class="left" id="rr-left"></div><div class="right"><div id="rr-sheet"><canvas class="p" id="rr-pc" width="330" height="98"></canvas><div id="rr-ink"></div></div><div id="rr-co"><canvas class="ledge" id="rr-ledge" height="14"></canvas></div></div></div><div class="foot" id="rr-foot"></div>';
 host.appendChild(w.win);head();foot();draw2()}

return {async boot(){build();for(const k in HERO)SHE[k]=await sheet('art/world/heroes/'+HERO[k].sheet);for(const r of [R1]){const c=crop(await load(IC(IT[r.it].ic))),z=Math.max(2,Math.min(4,Math.floor(98/Math.max(c.width,c.height))));c.style.width=c.width*z+'px';c.style.height=c.height*z+'px';PIC[r.it]=c}
 setInterval(()=>{if(!an)parch()},90);(function fr(){if(an)parch();requestAnimationFrame(fr)})();setInterval(()=>{if($('co')&&$('report').style.display!=='none')heroAnim()},90);setInterval(ledge,420)},
 open(k){O.ex=k;lastEx='';draw()},close(){clearTimeout(ALLQ&&ALLQ.t);ALLQ=an=null;$('report').innerHTML='';$('report').style.display=$('veil').style.display='none'},key(){if(an)skip();else if(cur&&!cur.open)breakSeal();else return false;return true}}})();
