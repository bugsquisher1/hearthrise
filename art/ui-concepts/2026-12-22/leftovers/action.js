/* Configure Action: today's window (key K, a slot on the action bar, a tile in Loadouts). The slot's place on the bar, what it uses, and when.
   The approved action bar design left this one as "the game's own window" (../../2026-12-21/action-bar/bar.js), so it had no design of its own.
   REAL: the three kinds of action, the slot's order on the bar, up to three conditions with every test and comparison of
   src/data/condition-metrics.js, the numbers at Level 28 (src/shell/action-facts.js, cast-facts.js), what locks an ability, the rune tiers with
   their skill Levels, prices and what each lands, food and drink with the shop's prices, the warning when one hit can kill before a heal is used,
   the shared cooldown, carrying a supply into a hunt, and Save, Discard, Empty Slot. STAND-INS: which bar it is, every amount carried. */
/* what the shop sells has its own pictures */
const pItem=k=>IC((/^(plain|salted|thin)_/.test(k)?'pixel/supplies/':pi)+k);
const LANE={off:'Offense',sup:'Support',heal:'Support'};
/* id: [name, lane, skill, mana, cooldown, rune family, weapon, unlock Level, element, [fact rows]] */
const AX={
 turning_cut:['Turning Blow','off','Melee',8,8,'','',0,'',[['Targets','Up to 8 Adjacent'],['Damage','30–60% of Max Hit']]],
 rend:['Rend','off','Melee',8,6,'Rupture','',0,'blood',[['Targets','1'],['Damage','20–39% of Max Hit × 2'],['Applies','Bleed, 6s']]],
 gash:['Gash','off','Melee',10,8,'Rupture','',12,'blood',[['Targets','Up to 8 Adjacent'],['Damage','20–40% of Max Hit'],['Applies','Bleed, 6s']]],
 mend:['Mend','heal','Magic',15,6,'','',0,'leaf',[['Targets','Self'],['Healing','11% of Max Health']]],
 power_strike:['Power Strike','off','Melee',6,6,'','Shield, Sword or Club',0,'',[['Targets','1'],['Damage','36–72% of Max Hit']]],
 flame_strike:['Flame Strike','off','Melee',10,8,'Fire','Shield or Sword',0,'fire',[['Targets','1'],['Damage','70–140% of Max Hit'],['Damage Type','Ember']]],
 stagger:['Stagger','off','Melee',10,10,'Earth','Club or Hammer',0,'',[['Targets','1'],['Damage','42–84% of Max Hit'],['Interrupts','Wind-Up']]],
 challenge:['Challenge','sup','Defense',0,8,'','Shield',0,'',[['Targets','Nearby Enemies'],['Applies','Taunt']]],
 parry:['Parry','sup','Melee',10,10,'','Sword',10,'',[['Targets','1'],['Prevents','Next Attack, 2.1s']]],
 hunters_mark:['Hunter’s Mark','sup','Ranged',8,12,'','Bow or Crossbow',0,'leaf',[['Targets','1'],['Damage Taken','+7% for 8s']]],
 precision_shot:['Precision Shot','off','Ranged',6,6,'','Bow or Crossbow',0,'',[['Targets','1'],['Damage','38–75% of Max Hit']]],
 raking_shot:['Raking Shot','off','Ranged',10,8,'','Bow or Crossbow',5,'',[['Targets','4-Tile Line'],['Damage','40–80% of Max Hit']]],
 flame_volley:['Flame Volley','off','Ranged',15,10,'Fire','Bow or Crossbow',0,'fire',[['Targets','Area'],['Damage','43–86% of Max Hit'],['Damage Type','Ember']]],
 fireball:['Fireball','off','Magic',25,8,'Fire','Wand',0,'fire',[['Targets','Area'],['Damage','37–73% of Max Hit'],['Damage Type','Ember']]],
 frost_lance:['Frost Lance','off','Magic',20,6,'Ice','Wand',0,'frost',[['Targets','1'],['Damage','57–114% of Max Hit'],['Damage Type','Frost']]],
 hoarfrost:['Hoarfrost','off','Magic',22,10,'Ice','Wand',8,'frost',[['Targets','Area'],['Damage','27–53% of Max Hit'],['Applies','Chill, 4s']]],
 arcane_barrier:['Arcane Barrier','sup','Magic',30,20,'Earth','Wand',0,'frost',[['Targets','Self'],['Shield','229% of Max Hit']]],
 greater_mend:['Greater Mend','heal','Healing',25,2,'Water','Staff',0,'leaf',[['Targets','Lowest Health Ally'],['Healing','317% of Max Hit']]],
 circle_of_renewal:['Circle of Renewal','heal','Healing',50,12,'Water','Staff',0,'leaf',[['Targets','Nearby Allies'],['Healing','160% of Max Hit']]],
 spring_tide:['Spring Tide','heal','Healing',120,60,'Water','Staff',20,'frost',[['Targets','Nearby Allies'],['Healing','951% of Max Hit']]],
 green_sickness:['Green Sickness','off','Healing',20,10,'Poison','Staff',0,'leaf',[['Targets','Area'],['Damage','20–40% of Max Hit'],['Applies','Sickness, 6s']]],
 protective_ward:['Protective Ward','sup','Healing',25,12,'Earth','Staff',0,'frost',[['Targets','Lowest Health Ally'],['Shield','191% of Max Hit']]],
 shelter:['Shelter','sup','Defense',25,30,'Earth','Shield',20,'frost',[['Targets','Nearby Allies'],['Shield','289% of Max Hit']]],
 frost_slam:['Frost Slam','sup','Defense',6,6,'Ice','Shield',8,'frost',[['Targets','Adjacent Enemies'],['Applies','Chill, 4s']]]};
/* food and drink: [name, kind, restores, the shop's price or null, carried or null (the shop sells it)] */
const FD={cooked_trout:['Cooked Trout','food',168,null,140],bear_steak:['Bear Steak','food',210,null,12],salted_shrimp:['Salted Shrimp','food',72,3,null],salted_trout:['Salted Trout','food',120,8,null],salted_lobster:['Salted Lobster','food',216,15,null],salted_swordfish:['Salted Swordfish','food',288,20,null],
 turnip_juice:['Turnip Juice','drink',96,null,60],thin_turnip_juice:['Thin Turnip Juice','drink',72,6,null],thin_carrot_juice:['Thin Carrot Juice','drink',120,10,null],thin_tomato_juice:['Thin Tomato Juice','drink',216,26,null]};
/* ammunition: [name, damage, price of 100 shots, carried, what locks it] */
const AM={loaded:['Equipped Ammunition',null,null,null,''],bronze_arrows:['Bronze Arrows',7,0,300,''],iron_arrows:['Iron Arrows',10,25,0,''],steel_arrows:['Steel Arrows',16,100,80,''],mithril_arrows:['Mithril Arrows',22,200,0,'Ranged Level 41'],iron_bolts:['Iron Bolts',12,34,0,'Crossbow']};
const TIERS=[['chalked','Plain',1,1,'15–29%','20–39%',8],['scored','Scored',9,2,'16–32%','22–43%',10],['etched','Etched',23,2,'18–35%','24–47%',12],['carved','Carved',45,3,'',' ',14],['graven','Graven',73,5,'','',17]],ROM=['I','II','III','IV','V'];
/* the tests: [name, kind, who] */
const PCT_OPS=['Below','At Most','Above','At Least','Exactly','Not'],CNT_OPS=['Fewer Than','At Most','More Than','At Least','Exactly','Not'],ALLY=['Lowest','This Hero','Tank','Melee DPS','Ranged DPS','Magic DPS','Healer'];
const TESTS=[['Health','pct'],['Mana','pct'],['Ally Health','pct',ALLY],['Ally Mana','pct',ALLY],['Party Health','pct'],['Target Health','pct'],['Targets in Range','cnt'],['Heroes Below','cnt',['50% Health','60% Health','70% Health','80% Health','90% Health']],['Enemies Casting','cnt',['at This Hero','at Any Hero']],
 ['Supply Left','cnt',['This Item','Food','Drink','Ammunition']],['Target Stacks','cnt',['Bleed']],['Status Effect','fx',['on Target','on This Hero','on Healed Ally'],['Bleed','Chill','Burn','Sickness','Shielded']],['Last Ability','mv',null,['Rend','Turning Blow','Gash','Mend']],
 ['In Combat','yes'],['Target Is a Boss','yes'],['Target Is Marked','yes'],['Target Is Winding Up','yes'],['Target Is Weak to This','yes'],['Target Resists This','yes']];
const testOf=n=>TESTS.find(q=>q[0]===n),cond=(m,op,v,who)=>({m,op,v,who:who||0});
const START={turning_cut:()=>[cond('Targets in Range',3,2)],gash:()=>[cond('Targets in Range',3,2)],mend:()=>[cond('Health',0,50)],food:()=>[cond('Health',0,60)],drink:()=>[cond('Mana',0,30)]};
const GLOW={fire:'255,120,40',frost:'110,170,255',leaf:'130,210,110',blood:'255,70,48','':'255,170,84'};
/* the ability's own place: a stone alcove over the coals, lit by its element. Art px */
function alcove(w,h,el){return pxCanvas(w,h,(r,x)=>{const q=rn(41);r(0,0,w,h,'#0b0c0e');
 for(let Y=0,k=0;Y<h-6;Y+=9,k++)for(let X=-(k%2)*11;X<w;X+=22){const c=['#1b1e22','#1e2226','#191c20'][(q()*3)|0];r(X+1,Y+1,21,8,c);r(X+1,Y+1,21,1,'#2a2e34');r(X+1,Y+8,21,1,'#121417');if(q()<.4)r(X+4+(q()*12|0),Y+3+(q()*4|0),2,1,'#14171a')}
 const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(5,5,6,0)');g.addColorStop(.42,'rgba(5,5,6,.35)');g.addColorStop(1,'rgba(5,5,6,.86)');x.fillStyle=g;x.fillRect(0,0,w,h);
 lit(x,24,h/2,34,.62,GLOW[el||'']);
 r(0,h-6,w,6,'#26292e');r(0,h-6,w,1,'#454b54');r(0,h-1,w,1,'#0b0c0e');for(let i=0;i<14;i++)r(q()*w|0,h-4+(q()*2|0),3+(q()*7|0),1,'#1d2024');
 for(let i=0;i<9;i++){const X=6+(q()*38|0);r(X,h-7,2,1,q()<.5?'#e08a3e':'#8a3a1a')}lit(x,24,h-4,22,.4,GLOW[''])})}
WINDOWS.action={view:'edit',
 reset(){const v=this.view;this.top=0;this.tab=v==='food'?'food':v==='ammo'?'ammo':'abil';this.all=v==='locked'?1:0;this.ask=0;this.said='';this.hov=null;this.hunt=v==='food';
  /* the hero's own bar in the server's order; an ammunition tab needs a bow, so that view is the archer's */
  this.bar=v==='ammo'?{ammo:['steel_arrows'],abil:[]}:{abil:['turning_cut','rend','mend'],food:['cooked_trout','salted_trout','turnip_juice'],ammo:[]};
  this.C={turning_cut:START.turning_cut(),rend:[],mend:START.mend(),cooked_trout:START.food(),salted_trout:START.food(),turnip_juice:START.drink(),steel_arrows:[]};
  this.pick=v==='rune'?'rend':v==='heal'?'mend':v==='new'?null:v==='food'?'cooked_trout':v==='ammo'?'steel_arrows':v==='locked'?'flame_strike':'turning_cut';
  this.at=v==='new'?null:v==='locked'?null:this.pick;
  if(v==='heal')this.C.mend=[cond('Health',0,30)];if(v==='locked')this.C.flame_strike=[];
  if(v==='three'){this.pick=this.at='rend';this.C.rend=[cond('Status Effect',1,'Bleed',0),cond('Target Health',3,20),cond('Target Is a Boss',0,1)]}
  if(v==='unsaved'){this.C.turning_cut=[cond('Targets in Range',3,3)];this.ask=1}
  this.runes={own:{chalked:1,scored:1,etched:1},have:{chalked:40,scored:12,etched:0},empty:'buy',shop:1};this.base=this.key()},
 key(){return JSON.stringify([this.pick,this.C[this.pick]||[],this.runes])},dirty(){return this.pick!==null&&this.key()!==this.base||this.view==='unsaved'},
 name(k){return (AX[k]||FD[k]||AM[k]||['',''])[0]},icon(k){return AX[k]?AB(k):k==='loaded'?pItem('bronze_arrows'):pItem(k)},
 kind(k){return AX[k]?'abil':FD[k]?'food':'ammo'},
 build(host){const s=small('Configure Action',880,556,'cfa',host);s.b.classList.add('col','cfa');const b=s.b,re=()=>build();
  const strip=el('div','cst'),grid=el('div','cgr'),L=el('div','cl'),R=el('div','cr');grid.append(L,R);b.append(strip,grid);
  /* the bar, the part of it this action stands in; another kind picked, and the slot moves to that part */
  const kd=this.pick?this.kind(this.pick):this.tab,moved=this.at!==null&&this.kind(this.at)!==kd;
  const groups=kd==='abil'?[['Offense',this.bar.abil.filter(k=>AX[k][1]==='off')],['Support',this.bar.abil.filter(k=>AX[k][1]!=='off')]]:kd==='food'?[['Food',this.bar.food.filter(k=>FD[k][1]==='food')],['Drink',this.bar.food.filter(k=>FD[k][1]==='drink')]]:[['Ammunition',this.bar.ammo]];
  const lane=this.pick?(AX[this.pick]?(AX[this.pick][1]==='off'?0:1):FD[this.pick]?(FD[this.pick][1]==='food'?0:1):0):0;let n=0;
  groups.forEach(([h,l],gi)=>{const g=el('div','cgp');g.appendChild(el('h4',null,h));const m=el('div','cgt'),isNew=(this.at===null||moved)&&gi===lane;
   for(const k of l){n++;const on=k===this.at,q=HK.slot({size:44,icon:this.icon(on&&this.pick?this.pick:k)});q.classList.add('abl');if(on)q.classList.add('cur');q.appendChild(el('i','pri',n));q.onclick=()=>{if(k!==this.at){if(this.dirty()){this.ask=1;return re()}this.at=this.pick=k;this.base=this.key();this.said='';re()}};HK.hover(q,()=>HK.tipHtml({name:this.name(k)},HK.tr('Priority',q.querySelector('.pri').textContent)));m.appendChild(q)}
   const p=HK.slot({size:44,icon:isNew&&this.pick?this.icon(this.pick):null});p.classList.add('abl');if(isNew)p.classList.add('cur');if(!(isNew&&this.pick))p.classList.add('plus');p.onclick=()=>{if(!isNew){if(this.dirty()){this.ask=1;return re()}this.at=null;this.pick=null;this.base=this.key();re()}};HK.hover(p,()=>HK.tipHtml({name:'Available Slot'},''));m.appendChild(p);g.appendChild(m);strip.appendChild(g)});
  const pr=el('div','cpr');if(this.at&&!moved){const l=groups[lane][1],i=l.indexOf(this.at),mv=d=>()=>{const whole=this.bar[kd],a=whole.indexOf(l[i]),z=whole.indexOf(l[i+d]);if(z<0)return;[whole[a],whole[z]]=[whole[z],whole[a]];re()};
   const e=HK.btn('◂',{off:i<=0,on:mv(-1)}),z=HK.btn('▸',{off:i>=l.length-1,on:mv(1)});HK.hover(e,()=>HK.tipHtml({name:'Use Earlier'},''));HK.hover(z,()=>HK.tipHtml({name:'Use Later'},''));pr.append(el('span',null,`Priority <b>${groups.slice(0,lane).reduce((n,q)=>n+q[1].length,0)+i+1}</b>`),e,z)}strip.appendChild(pr);
  /* what it can be */
  const tabs=el('div','tabs');[['abil','Abilities'],['food','Food & Drink'],['ammo','Ammunition']].forEach(([k,t])=>{const q=el('span','tab'+(this.tab===k?' on':''),t);q.onclick=()=>{this.tab=k;this.hov=null;this.top=0;re()};tabs.appendChild(q)});
  const locked=k=>AX[k]?(AX[k][6]?'Requires '+AX[k][6]:''):AM[k]?(AM[k][4]?'Requires '+AM[k][4]:''):'',ids=Object.keys(this.tab==='abil'?AX:this.tab==='food'?FD:AM),show=ids.filter(k=>this.all||!locked(k)||k===this.pick);
  if(ids.some(locked)){const a=el('button','call',this.all?'Show Usable':'Show All '+ids.length);a.type='button';a.onclick=()=>{this.all=!this.all;this.top=0;re();if(this.all){const g=[...document.querySelectorAll('.clist .sec')].pop();g.parentNode.scrollTop=g.offsetTop-g.parentNode.offsetTop}};tabs.appendChild(a)}L.appendChild(tabs);
  const list=el('div','clist '+this.tab),choose=k=>{const was=this.pick;this.pick=k;this.hov=null;this.said='';this.ask=0;if(!this.C[k])this.C[k]=(START[k]||START[(FD[k]||[])[1]]||(()=>[]))();if(was!==k)re()},hover=(q,k)=>{q.onmouseenter=()=>{if(this.hov!==k){this.hov=k;this.side(R,k)}};q.onmouseleave=()=>{this.hov=null;this.side(R,this.pick)}};
  const onBar=k=>{const l=this.bar[this.tab==='abil'?'abil':this.tab]||[];return k!==this.at&&l.includes(k)?'<em>On Bar</em>':''};
  if(this.tab==='abil'){const part=(h,l)=>{if(!l.length)return;list.appendChild(HK.sec(h));const g=el('div','cbk');l.forEach(k=>{const a=AX[k],lk=locked(k),q=el('button','cent'+(k===this.pick?' on':'')+(lk?' lk':''));q.type='button';
     q.innerHTML=`<img src="${AB(k)}" alt=""><span><b>${a[0]}</b><small>${lk?lk.replace('Requires ',''):`<u>${a[3]} Mana</u><u class="cd">${a[4]}s</u>${a[5]}`}</small></span>${onBar(k)}`;q.onclick=()=>choose(k);hover(q,k);g.appendChild(q)});list.appendChild(g)};
    const use=show.filter(k=>!locked(k));part('Offense',use.filter(k=>AX[k][1]==='off'));part('Support',use.filter(k=>AX[k][1]!=='off'));part('Locked',show.filter(k=>locked(k)))}
  else{const food=this.tab==='food',tb=(h,l,cols)=>{const d=el('div','ctr hd');d.innerHTML=`<span></span><span>${h}</span>`+cols.map(c=>`<span>${c}</span>`).join('');list.appendChild(d);l.forEach(k=>{const lk=locked(k),q=el('button','ctr'+(k===this.pick?' on':'')+(lk?' lk':''));q.type='button';let c;
     if(food){const f=FD[k];c=[f[2],f[3]===null?'—':f[3]+' gp',f[3]===null?'—':(f[3]*100/f[2]).toFixed(1)+' gp',f[4]===null?'Shop':fmt(f[4])]}else{const a=AM[k];c=[a[1]?'+'+a[1]:'—',a[2]===null?'—':a[2]?a[2]+' gp':'Free',a[3]===null?'—':a[3]?fmt(a[3]):'Shop']}
     q.innerHTML=`<img src="${this.icon(k)}" alt=""><span><b>${this.name(k)}</b>${lk?`<small>${lk}</small>`:''}${onBar(k)}</span>`+c.map((v,i)=>`<span${i===0?' class="v"':''}>${v}</span>`).join('');q.onclick=()=>choose(k);hover(q,k);list.appendChild(q)})};
    if(food){tb('Food',show.filter(k=>FD[k][1]==='food'),['Health','Price','Per 100','Carried']);tb('Drink',show.filter(k=>FD[k][1]==='drink'),['Mana','Price','Per 100','Carried'])}else tb('Ammunition',show,['Damage','Price per 100','Carried'])}
  L.appendChild(list);L.appendChild(this.when());this.side(R,this.pick);
  /* the picked row is in view */
  requestAnimationFrame(()=>{const on=list.querySelector('.on');if(this.top)list.scrollTop=this.top;else if(on){const d=on.getBoundingClientRect().bottom-list.getBoundingClientRect().bottom;if(d>0)list.scrollTop+=d+6}list.onscroll=()=>{this.top=list.scrollTop}});
  /* the foot */
  const ft=el('div','lft'),say=el('span','said'),p=(t,o)=>ft.appendChild(HK.btn(t,o));ft.appendChild(say);const same=!this.dirty();
  if(this.ask){say.innerHTML='<b>Unsaved Changes</b>';p('Discard',{on:()=>{this.view=this.view==='unsaved'?'edit':this.view;this.reset();re()}});p('Save',{sel:1,on:()=>this.save()})}
  else{say.textContent=this.said;if(this.at)p('Empty Slot',{on:()=>{const l=this.bar[this.kind(this.at)];l.splice(l.indexOf(this.at),1);this.at=this.pick=null;this.base=this.key();this.said='Slot emptied.';re()}});p('Cancel',{on:()=>{this.reset();re()}});p('Save',{sel:this.pick&&!same,off:!this.pick||same,on:()=>{if(this.pick)this.save()}})}
  b.appendChild(ft)},
 save(){const k=this.pick,l=this.bar[this.kind(k)],o=this.at!==null&&this.kind(this.at)!==this.kind(k)?this.bar[this.kind(this.at)]:null;if(o)o.splice(o.indexOf(this.at),1);if(this.at===null||o)l.push(k);else l[l.indexOf(this.at)]=k;this.at=k;this.ask=0;if(this.view==='unsaved')this.view='edit';this.base=this.key();this.said=this.name(k)+' saved.';build()},
 /* when it is used: each test is a row over its own gauge */
 when(){const w=el('div','cwh'),k=this.pick,C=k?this.C[k]:[],head=HK.sec('Use When'),re=()=>{this.said='';this.ask=0;build()};w.appendChild(head);
  const hp=C.find(c=>c.m==='Health'&&c.op<2),heals=k&&(AX[k]&&AX[k][1]==='heal'||FD[k]&&FD[k][1]==='food'),deadly=hp&&heals&&Math.floor(220*hp.v/100)<74;
  if(deadly){const q=el('span','cwarn',`Max Hit Taken <b>74</b> Health at Use <b>${Math.floor(220*hp.v/100)}</b>`);HK.hover(q,()=>HK.tipHtml({name:'Below the Largest Hit'},'<div style="padding:2px 0">A single hit can kill before this is used.</div>'));head.insertAdjacentElement('beforeend',q);head.classList.add('wn')}
  for(let i=0;i<3;i++){const c=C[i],r=el('div','cw'+(c?'':' no'));
   if(!c){if(k&&i===C.length){if(!i)r.appendChild(el('span','rdy',k==='loaded'||AM[k]?'Every Shot':'Whenever Ready'));const a=el('button','cadd',(i?'And…':'')||'Add Condition');a.type='button';a.textContent='Add Condition';a.onclick=()=>{C.push(cond('Health',0,50));re()};r.appendChild(a)}w.appendChild(r);continue}
   const T=testOf(c.m),sel=(list,v,on,cls,lab)=>{const s=el('select',cls);s.setAttribute('aria-label',lab);list.forEach((t,j)=>{const o=el('option',null,t);o.value=j;o.selected=j===v;s.appendChild(o)});s.onchange=()=>{on(+s.value);re()};r.appendChild(s);return s};
   r.appendChild(el('span','glue',i?'And':''));
   sel(TESTS.map(t=>t[0]),TESTS.indexOf(T),j=>{const t=TESTS[j];C[i]=cond(t[0],t[1]==='pct'?0:t[1]==='cnt'?3:0,t[1]==='pct'?50:t[1]==='cnt'?1:t[3]?t[3][0]:1)},'tst','Condition');
   if(T[2]&&T[1]!=='cnt')sel(T[2],c.who,j=>c.who=j,'who','Whose');
   if(T[1]==='fx'){sel(['Active','Missing'],c.op,j=>c.op=j,'op','Comparison');sel(T[3],T[3].indexOf(c.v),j=>c.v=T[3][j],'who','Status Effect')}
   if(T[1]==='mv'){sel(['Is','Is Not'],c.op,j=>c.op=j,'op','Comparison');sel(T[3],T[3].indexOf(c.v),j=>c.v=T[3][j],'who','Ability')}
   if(T[1]==='pct'||T[1]==='cnt'){const pct=T[1]==='pct',st=pct?5:1,mx=pct?100:c.m==='Heroes Below'?5:c.m==='Enemies Casting'?8:25;sel(pct?PCT_OPS:CNT_OPS,c.op,j=>c.op=j,'op','Comparison');
    const b=(t,d)=>{const q=HK.btn(t,{off:c.v+d<0||c.v+d>mx,on:()=>{c.v=Math.max(0,Math.min(mx,c.v+d));re()}});q.classList.add('stp');r.appendChild(q)};b('−',-st);const f=el('div','well');f.innerHTML=`<input inputmode="numeric" aria-label="Value" value="${c.v}">${pct?'<small>%</small>':''}`;f.firstChild.onchange=e=>{c.v=Math.max(0,Math.min(mx,parseInt(e.target.value,10)||0));re()};r.appendChild(f);b('+',st);
    if(T[2]&&!pct)sel(T[2],c.who,j=>c.who=j,'who','Of');
    /* the gauge: what part of the bar this holds for */
    const g=el('div','cga '+(pct?/Mana/.test(c.m)?'mp':'hp':'pip'));if(pct){const lo=c.op<2||c.op===4?0:c.v,hi=c.op<2?c.v:c.op===4?c.v:100;g.innerHTML=`<i style="left:${c.op===4?c.v-1:lo}%;width:${c.op===4?2:hi-lo}%"></i><u style="left:${c.v}%"></u>${deadly&&c===hp?'<s style="left:'+(74/220*100).toFixed(1)+'%"></s>':''}`;const set=e=>{const q=g.getBoundingClientRect(),v=Math.round((e.clientX-q.left)/q.width*20)*5;c.v=Math.max(0,Math.min(100,v))};g.onpointerdown=e=>{set(e);const mv=q=>set(q),up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);re()};addEventListener('pointermove',mv);addEventListener('pointerup',up)}}
    else{const N=Math.min(mx,8);for(let j=1;j<=N;j++){const on=[j<c.v,j<=c.v,j>c.v,j>=c.v,j===c.v,j!==c.v][c.op];g.appendChild(el('i',on?'on':''))}}r.appendChild(g)}
   else if(T[1]==='yes')r.appendChild(el('span','fil'));
   const x=el('button','crm','×');x.type='button';x.setAttribute('aria-label','Remove');x.onclick=()=>{C.splice(i,1);re()};r.appendChild(x);w.appendChild(r)}
  return w},
 /* the action itself */
 side(R,k){R.innerHTML='';const a=AX[k],f=FD[k],m=AM[k],top=el('div','ctop');top.appendChild(alcove(166,36,a?a[8]:f&&f[1]==='drink'?'frost':''));const q=HK.slot({size:64,icon:null});q.classList.add('big');if(k){const im=el('img','px');im.src=this.icon(k);im.alt='';q.appendChild(im)}top.appendChild(q);
  const sub=a?`${a[2]} Ability`:f?(f[1]==='food'?'Food':'Drink'):m?'Ammunition':'';top.appendChild(el('div','cnm',k?`<b>${this.name(k)}</b><span>${sub}</span>`:'<b>Empty Slot</b>'));R.appendChild(top);
  const st=el('div','cfx'),row=(l,v,c)=>st.appendChild(HK.row(l,v,c));
  if(!k){const n=Object.keys(this.tab==='abil'?AX:this.tab==='food'?FD:AM).filter(j=>!(AX[j]||[])[6]&&!(AM[j]||[])[4]&&!(this.bar[this.tab==='abil'?'abil':this.tab]||[]).includes(j)).length;row('Available',n+(this.tab==='abil'?n===1?' Ability':' Abilities':this.tab==='food'?n===1?' Supply':' Supplies':n===1?' Type':' Types'));R.appendChild(st);return}
  if(a){a[9].forEach(([l,v])=>row(l,this.runeV(k,l,v)));row('Mana Cost',a[5]&&k===this.pick?this.runeMana(a[3]):a[3]||'None');row('Cooldown',a[4]+'s');if(a[7])row('Unlocked','Melee Level '+a[7]);if(a[6])row('Requires',a[6],'bad');
   const other=this.bar.abil.indexOf(k);if(other>=0&&k!==this.at&&k===this.pick)row('Shared Cooldown','Priority '+(other+1),'warnr');R.appendChild(st);if(a[5])R.appendChild(this.runeBox(k,a[5]))}
  else if(f){const p=FD[this.pick],cmp=k!==this.pick&&p&&p[1]===f[1]?p:null,un=f[1]==='food'?'Health':'Mana',dl=(x,y,s,good)=>{const d=Math.round((x-y)*10)/10;return d?` <i class="${(d>0)===good?'up':'dn'}">${d>0?'+':'−'}${Math.abs(d)}${s}</i>`:''};
   if(cmp)st.appendChild(HK.sec('Compared to '+p[0]));row('Restores',f[2]+' '+un+(cmp?dl(f[2],p[2],'',true):''));if(f[3]===null)row('Carried',fmt(f[4]));else{row('Shop Price',f[3]+' gp each'+(cmp&&p[3]!==null?dl(f[3],p[3],' gp',false):''));row(`Price per 100 ${un}`,(f[3]*100/f[2]).toFixed(1)+' gp')}
   row('Duration','6s');row('Cooldown','2s, all food and drink');const c=(this.C[k]||[]).find(c=>c.m===un&&c.op<2),mx=un==='Health'?220:60,miss=c?Math.round(mx*(100-c.v)/100):0;if(c&&f[2]>miss)row(`Wasted at ${c.v}%`,(f[2]-miss)+' '+un,'warnr');R.appendChild(st);
   if(this.hunt&&k===this.pick&&f[4]){const h=el('div','ccar');h.appendChild(HK.sec('Hunt Supplies'));h.appendChild(HK.row('In Bag',this.carried?fmt(f[4]-50):fmt(f[4])));const r=HK.row('In Hunt',this.carried?104:54);h.appendChild(r);const g=el('div','cgo');g.appendChild(HK.btn(this.carried?'Carried':'Carry 50 In',{off:this.carried,on:()=>{this.carried=1;this.said='Carried 50 Cooked Trout into this hunt.';build()}}));h.appendChild(g);R.appendChild(h)}}
  else{if(m[1])row('Damage','+'+m[1]);if(k==='loaded')row('Used','When no other ammunition can fire');else{row('Consumption','1 per shot');row('Carried',m[3]?fmt(m[3]):'None');if(m[2])row('Shop Price',(m[2]/25)+' gp per 25 shots');row('Used First','Carried, then Shop')}if(m[4])row('Requires',m[4],'bad');R.appendChild(st)}},
 runeCur(){const r=this.runes,own=TIERS.map((t,i)=>i).filter(i=>r.own[TIERS[i][0]]&&r.have[TIERS[i][0]]>0&&28>=TIERS[i][2]);return own.length?['own',own[own.length-1]]:r.empty==='buy'?['shop',r.shop]:null},
 runeV(k,l,v){if(l!=='Damage'||k!==this.pick||k!=='rend')return v;const c=this.runeCur();return c?(c[0]==='own'?TIERS[c[1]][5]:TIERS[c[1]][4])+' of Max Hit × 2':v},
 runeMana(v){const c=this.runeCur();return c?TIERS[c[1]][6]+v-8:v},
 runeBox(k,fam){const d=el('div','crn'),r=this.runes,edit=k===this.pick,g=(t)=>{const x=el('div','crw');TIERS.forEach((q,i)=>{const lock=q[2]>28,shop=t==='shop',have=r.have[q[0]]||0,on=shop?r.empty==='buy'&&r.shop===i:!!r.own[q[0]]&&!lock,s=HK.slot({size:42,icon:pItem((shop?i?'plain_'+q[0]:'plain':q[0])+'_'+fam.toLowerCase()+'_rune')});s.classList.add('rn');if(on)s.classList.add('sel');if(lock||(!shop&&!have))s.classList.add('dim');s.appendChild(el('i','qty',lock?'Lv '+q[2]:shop?q[3]+' gp':fmt(have)));
    if(edit&&!lock)s.onclick=()=>{if(shop){r.shop=i;r.empty='buy'}else r.own[q[0]]=r.own[q[0]]?0:1;this.said='';build()};HK.hover(s,()=>HK.tipHtml({name:`${shop&&!i?'Plain':q[0][0].toUpperCase()+q[0].slice(1)} ${fam} Rune`,sub:shop?'Shop Rune':'Carried Rune'},(q[4]?HK.tr('Damage',(shop?q[4]:q[5])+' of Max Hit'):'')+HK.tr('Mana Cost',AX[k][3]+q[6]-8)+(shop?HK.tr('Shop Price',q[3]+' gp per 2 casts'):HK.tr('Carried',fmt(have)))+HK.tr('Requires','Melee Level '+q[2])));x.appendChild(s)});return x};
  d.appendChild(HK.sec('Carried Runes'));d.appendChild(g('own'));/* one choice: a rune the shop sells, or the way out */
  d.appendChild(HK.sec('When Runes Run Out'));const w=g('shop'),lv=HK.btn('Leave Hunt',{sel:r.empty==='leave',on:()=>{if(edit){r.empty='leave';this.said='';build()}}});w.appendChild(lv);d.appendChild(w);if(!edit)d.classList.add('ro');return d}};
