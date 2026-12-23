/* Loadouts: today's Hunt Preparation (key P, and the action bar). One hero in each saved kit, side by side on the boards; the picked one's gear, Action Bar
   and combat rules under it. The Hunts window picks which loadout a ground uses and the action bar edits the one in use; saving, renaming, changing and
   deleting them happens only here.
   REAL: at most five a hero, saving is free, the server's rules in a hunt (Action Bar only, same weapon type; new and replaced ones in town), every Action
   Bar row, condition and Fighting Style (src/shell/basic-setup.js at Level 28), the style numbers, Distance 1 to 8, Gold Reserve 0 to 100,000, the role each
   weapon gives (src/data/hunt-roles.js), the readiness checks (src/shell/readiness.js) and the hunt supplies page (src/shell/carry-in.js).
   STAND-INS: the loadout names, the gear, every amount. */
const AB=k=>{const p=ROOT+'assets/icons-bundle/pixel/abilities/'+k+'.png';return (window.PICS||{})[p]||p};
const LSL=['weapon','shield','ammo','helmet','body','pants','boots','gloves','belt','cape','necklace','earrings','ring','ring2'],LSN={weapon:'Weapon',shield:'Shield',ammo:'Ammunition',helmet:'Helmet',body:'Body',pants:'Legs',boots:'Boots',gloves:'Gloves',belt:'Belt',cape:'Cape',necklace:'Necklace',earrings:'Earrings',ring:'Ring',ring2:'Ring'};
const HP60=['Health','Below 60%'],MP30=['Mana','Below 30%'];
const FOOD=[['cooked_trout','Cooked Trout','food',HP60,140,['Restores','120 Health']],['salted_trout','Salted Trout','food',HP60,null,['Restores','120 Health']],['goldenroot_tea','Goldenroot Tea','drink',MP30,60,['Restores','90 Mana']],['thin_turnip_juice','Thin Turnip Juice','drink',MP30,null,['Restores','40 Mana']]];
const LPIC={cooked_trout:'cooked_trout',salted_trout:'cooked_trout',goldenroot_tea:'goldenroot_tea',thin_turnip_juice:'goldenroot_tea'};
const AN={challenge:'Challenge',power_strike:'Power Strike',mend:'Mend',turning_cut:'Turning Blow',rend:'Rend',hunters_mark:'Hunter\u2019s Mark',precision_shot:'Precision Shot',raking_shot:'Raking Shot',flame_volley:'Flame Volley'};
const act=(id,lane,c)=>[id,AN[id],lane,c||null];
const BASIC={dual_axe:[act('turning_cut','off',['Targets Hit','2 or More']),act('rend','off'),act('mend','sup',['Health','Below 50%'])],
 shield:[act('challenge','sup',['Health','60% or More']),act('power_strike','off'),act('mend','sup',['Health','Below 50%'])],
 ranged:[act('hunters_mark','sup'),act('precision_shot','off'),act('raking_shot','off',['Targets Hit','3 or More']),act('flame_volley','off',['Targets Hit','2 or More']),act('mend','sup',['Health','Below 50%'])]};
const LTYPE={dual_axe:['Melee DPS','Axes','heroes/outfit_berserker','offensive'],shield:['Tank','Sword and Shield','heroes/outfit_knight','defensive'],ranged:['Ranged DPS','Bow or Crossbow','farheroes/outfit_ranger','offensive']};
const WAYS=[['Tank','Sword and Shield'],['Melee DPS','Sword, Axes, Hammer or Club'],['Ranged DPS','Bow or Crossbow'],['Magic DPS','Wand'],['Healer','Staff']];
const STY={offensive:['Offensive','+10%','+10%'],balanced:['Balanced','Normal','Normal'],defensive:['Defensive','\u221210%','\u221215%']},TGT=['Nearest','Lowest HP','Highest HP %','Strongest','Follow the Leader'];
/* the Banded armor is on this branch now, so its own pictures and no copies */
const own=g=>g&&g.icon.startsWith('gear/')?{...g,icon:pi+g.icon.slice(5)}:g,kit=(w,x)=>Object.fromEntries(Object.entries({weapon:G[w],...x}).map(([k,g])=>[k,own(g)]));
const LKITS=()=>{const J={cape:G.traveler_cape,necklace:G.hunter_necklace,earrings:G.copper_studs,ring:G.banded_signet,ring2:G.copper_ring},pl={helmet:G.banded_helm,body:G.banded_platebody,pants:G.banded_platelegs,boots:G.banded_boots,gloves:G.banded_gauntlets,belt:G.banded_belt},le={helmet:G.banded_leather_helmet,body:G.banded_leather_body,pants:G.banded_leather_pants,boots:G.banded_leather_boots,gloves:G.banded_leather_gloves,belt:G.banded_leather_belt};
 return [{n:'Packs',d:'dual_axe',gear:kit('banded_hatchets',{...J,...pl}),tgt:0,chase:1,dist:1},{n:'Boss Nights',d:'shield',gear:kit('banded_sword',{shield:G.bronze_rimmed_shield,...J,...pl}),tgt:3,chase:1,dist:1},{n:'Long Shots',d:'ranged',gear:kit('banded_longbow',{...J,...le,ammo:{n:'Iron Arrows',icon:pi+'iron_arrows'}}),tgt:1,chase:0,dist:5}]
  .map(l=>({...l,bar:BASIC[l.d].slice(),food:FOOD.slice(),sty:LTYPE[l.d][3],gold:300}))};
/* the boards the kits stand on: a plank wall with a weapon rail, a beam, and a step whose front carries the names. Art px */
const STEP=11,standAt=i=>i*55+27;
function racks(w,h,pick,use,n){return pxCanvas(w,h,(r,x)=>{const q=rn(83),fl=h-STEP;r(0,0,w,h,'#0c0806');
 for(let X=0;X<w;X+=19){r(X+1,3,18,fl-3,'#22160e');r(X+1,3,1,fl-3,'#33231a');for(let i=0;i<6;i++)r(X+3+(q()*13|0),5+(q()*(fl-12)|0),1,3+(q()*8|0),q()<.5?'#1b110b':'#2c1d13')}
 r(0,0,w,4,'#2e1d12');r(0,0,w,1,'#5a3a23');r(0,3,w,1,'#120b07');
 r(0,17,w,3,'#1a100a');r(0,17,w,1,'#4a3020');for(let X=9;X<w;X+=28){r(X,16,2,6,'#8f7445');r(X,16,2,1,'#d8b46c');r(X,21,3,1,'#5e4a2c')}
 const sh=x.createLinearGradient(0,0,0,fl);sh.addColorStop(0,'rgba(5,4,3,.72)');sh.addColorStop(.6,'rgba(5,4,3,.18)');sh.addColorStop(1,'rgba(5,4,3,.5)');x.fillStyle=sh;x.fillRect(0,4,w,fl-4);
 r(0,fl-6,w,6,'#2b1b11');r(0,fl-6,w,1,'#4e3521');r(0,fl,w,STEP,'#3a2718');r(0,fl,w,1,'#7a5433');r(0,fl+1,w,1,'#543722');r(0,h-1,w,1,'#0c0806');for(let i=0;i<40;i++)r(q()*w|0,fl+3+(q()*(STEP-5)|0),4+(q()*9|0),1,q()<.5?'#2f1f13':'#442e1d');
 for(let i=0;i<5;i++){const X=standAt(i),on=i===pick;r(X-17,fl-4,34,2,'#0a0705');r(X-16,fl-5,32,2,on?'#8f7445':'#4b4f55');r(X-16,fl-5,32,1,on?'#ffd994':'#6d7279');
  if(i>n){r(X-1,16,2,fl-21,'#2e1d12');r(X-9,20,18,2,'#2e1d12');continue}
  if(i===n){r(X-1,14,3,fl-19,'#5a3a23');r(X-1,14,1,fl-19,'#8a6039');r(X-10,19,21,3,'#5a3a23');r(X-10,19,21,1,'#8a6039');r(X-2,9,5,6,'#714b2d');r(X-2,9,5,1,'#a4794c');r(X-6,fl-8,13,3,'#442b1a');r(X-6,fl-8,13,1,'#714b2d')}}
 lit(x,standAt(pick),fl-14,40,.5,'255,170,84');r(standAt(pick)-20,h-2,40,1,'#f0a04a')})}
WINDOWS.loadouts={view:'town',
 reset(){const v=this.view;this.L=v==='none'?[]:LKITS();if(v==='full')this.L.push({...LKITS()[1],n:'Mill Cellar'},{...LKITS()[2],n:'Loadout 5'});this.use=0;this.at=v==='hunt'||v==='equip'?1:v==='bow'?2:0;this.hunt=v==='hunt'||v==='supplies';this.page=v==='supplies'?'supplies':'';
  this.dirty=0;this.ask=v==='delete'?'delete':v==='replace'?'replace':'';this.edit=v==='name'?'new':'';if(v==='delete'||v==='replace')this.at=1;if(v==='edited'){this.dirty=1;this.L[0].sty='balanced';this.L[0].gold=2000}this.said='';this.left={trout:86,tea:34}},
 cur(){return this.L[this.at]},touch(){this.dirty=1;this.said='';build()},
 build(host){const s=small('Loadouts',800,532,'lod',host);s.b.classList.add('col','lod');const b=s.b,mk=this.edit==='new'||!this.L.length,l=mk?this.L[this.use]||LKITS()[0]:this.cur(),hunt=this.hunt,T=l&&LTYPE[l.d],same=mk||l.d===this.L[this.use].d,inUse=mk||this.at===this.use,pick=mk?this.L.length:this.at;
  /* the boards */
  const sc=el('div','lsc');sc.appendChild(racks(360,59,pick,this.use,this.L.length));
  for(let i=0;i<5;i++){const k=this.L[i],p=el('button','lst'+(i===pick?' on':'')+(k?'':i===this.L.length?' new':' none'));p.type='button';p.style.left=(standAt(i)-27)*2+'px';
   if(k){const sh=SHEETS[LTYPE[k.d][2]];if(sh){const c=cut(sh,sh.fw,46,footOf(sh)-45);c.className='pxc';c.style.cssText=`width:${sh.fw*2}px;height:92px;left:${55-sh.fw}px;top:2px`;p.appendChild(c)}
    if(i===this.use)p.appendChild(el('em',null,'In Use'));p.appendChild(el('span',null,k.n));p.onclick=()=>{if(this.at!==i){this.at=i;this.dirty=0;this.ask='';this.edit='';this.said='';this.page='';build()}}}
   else if(i===this.L.length){p.appendChild(el('span',null,'New Loadout'));p.disabled=hunt;p.onclick=()=>{this.edit='new';this.ask='';this.page='';build()};HK.hover(p,()=>HK.tipHtml({name:'New Loadout'},HK.tr('Saves','Equipped gear, Action Bar and combat rules')+HK.tr('Cost','Free')+(hunt?HK.tr('Available','<span class="warn">In town</span>'):'')))}
   else{p.disabled=true;p.appendChild(el('span',null,'Empty'))}sc.appendChild(p)}
  const rd=el('div','lrd');rd.appendChild(HK.sec('Party Readiness'));[['Aldric','Ready'],['Brannoc','Ready'],['Maela','No Food',1],['Tamsin','Ready']].forEach(([n,w,bad],i)=>{const q=HK.row(n,bad?`<span class="warn">${w}</span>`:`<span class="good">${w}</span>`);HK.hover(q,()=>HK.tipHtml({name:n,sub:'Level '+SC().lv[i]},HK.tr('Weapon',['Banded Hatchets','Banded Sword','Banded Staff','Banded Longbow'][i])+HK.tr('Food',bad?'<span class="warn">None</span>':'140 Cooked Trout')+HK.tr('Drink','60 Goldenroot Tea')+HK.tr('Bag','41 / 120')+HK.tr('Stamina',['4h','4h','6h 48m','9h'][i])+HK.tr('Gold',fmt(ST.gold)+' gp')));rd.appendChild(q)});sc.appendChild(rd);b.appendChild(sc);
  if(this.page==='supplies')return this.supplies(b);
  /* the picked one: its name, what it plays as, and what can be done to it */
  const hd=el('div','lhd'),save=()=>{const u=this.L[this.use]||LKITS()[0],f=hd.querySelector('input');this.L.push({...u,n:f.value.trim()||f.placeholder,bar:u.bar.slice(),food:u.food.slice()});this.use=this.at=this.L.length-1;this.edit='';this.said=this.L[this.at].n+' saved.';build()};
  if(mk){const w=el('div','well');w.innerHTML=`<input maxlength="24" placeholder="Loadout ${this.L.length+1}" aria-label="Loadout Name">`;hd.append(el('span','lnl','Loadout Name'),w);const f=w.firstChild;setTimeout(()=>f.focus(),0);f.onkeydown=e=>{if(e.key==='Enter')save();if(e.key==='Escape'&&this.L.length){this.edit='';build()}}}
  else if(this.edit==='name'){const w=el('div','well');w.innerHTML='<input maxlength="24" aria-label="Loadout Name">';hd.appendChild(w);const f=w.firstChild;f.value=l.n;setTimeout(()=>f.focus(),0);const done=k=>{if(k&&f.value.trim())l.n=f.value.trim();this.edit='';build()};f.onkeydown=e=>{if(e.key==='Enter')done(1);if(e.key==='Escape')done(0)};hd.append(HK.btn('Cancel',{on:()=>done(0)}),HK.btn('Rename',{sel:1,on:()=>done(1)}))}
  else{const nm=el('div','lnm',`<b>${l.n}</b><span>${T[0]}</span>`);HK.hover(nm.lastChild,()=>HK.tipHtml({name:'Combat Role',sub:'Set by the Weapon'},WAYS.map(([r,w])=>HK.tr(r,w)).join('')));hd.appendChild(nm);
   if(!inUse){const ch=LSL.filter(k=>((l.gear[k]||{}).n)!==((this.L[this.use].gear[k]||{}).n)).length;hd.appendChild(el('span','lch',`Changes ${ch} Pieces`))}
   hd.append(HK.btn('Rename',{on:()=>{this.edit='name';this.ask='';build()}}));if(!inUse){const over=HK.btn('Overwrite',{off:hunt,on:()=>{if(!hunt){this.ask='replace';build()}}});HK.hover(over,()=>HK.tipHtml({name:'Overwrite',sub:l.n},HK.tr('Saves','Equipped gear, Action Bar and combat rules')+(hunt?HK.tr('Available','<span class="warn">In town</span>'):'')));hd.append(over,HK.btn('Delete',{on:()=>{this.ask='delete';build()}}))}}
  b.appendChild(hd);
  const gr=el('div','lgr');LSL.forEach(k=>{const g=l.gear[k],q=HK.slot({size:48,eq:1,icon:g?IC(g.icon):null});if(g&&!inUse&&(this.L[this.use].gear[k]||{}).n!==g.n)q.classList.add('chg');HK.hover(q,()=>g&&g.st?tipOf(g):HK.tipHtml({name:g?g.n:LSN[k],sub:g?LSN[k]:'Empty Slot'},''));gr.appendChild(q)});b.appendChild(gr);
  /* the Action Bar in the approved bar's own groups */
  const bh=el('div','lbh'),o=(t,on)=>{const q=el('button',null,t);q.type='button';q.onclick=on;bh.appendChild(q);return q};
  const bb=o('Basic Bar',()=>{l.bar=BASIC[l.d].slice();l.food=FOOD.slice();l.sty=T[3];this.touch()});HK.hover(bb,()=>HK.tipHtml({name:'Basic Bar',sub:T[1]},HK.tr('Replaces','Action Bar, Fighting Style')));
  o('Sort',()=>{l.bar.sort((a,z)=>!!z[3]-!!a[3]);this.touch()});o('Clear',()=>{l.bar=[];l.food=[];this.touch()});
  const g=el('div','lbar'),pr=new Map(l.bar.map((a,i)=>[a[0],i+1])),cell=(a,plus)=>{const q=HK.slot({size:48,icon:a?(a[2]==='food'||a[2]==='drink'?IC(pi+LPIC[a[0]]):AB(a[0])):null});q.classList.add('abl');if(!a){q.classList.add(plus?'plus':'spare');if(plus)HK.hover(q,()=>HK.tipHtml({name:'Available Slot'},HK.tr('Add','Ability, food, drink or ammunition')));return q}
    if(pr.has(a[0]))q.appendChild(el('i','pri',pr.get(a[0])));if(a[4]!==undefined)q.appendChild(el('i','qty',a[4]===null?'<u></u>':fmt(a[4])));
    HK.hover(q,()=>HK.tipHtml({name:a[1],sub:a[2]==='food'?'Food':a[2]==='drink'?'Drink':a[2]==='off'?'Offense':'Support'},(a[5]?HK.tr(...a[5]):'')+(a[4]===null?HK.tr('Bought at Each Use','40 gp'):a[4]?HK.tr('Carried',fmt(a[4])):'')+(a[3]?HK.tr(...a[3]):HK.tr('Used','When Ready'))+(pr.has(a[0])?HK.tr('Priority',pr.get(a[0]),'sub'):'')));return q},
   grp=(t,list,cols)=>{const d=el('div','lgp');d.appendChild(el('h4',null,t));const m=el('div','lcl');m.style.gridTemplateColumns=`repeat(${cols},48px)`;for(let i=0;i<cols*2;i++)m.appendChild(cell(list[i],i===list.length));d.appendChild(m);return d};
  g.append(grp('Supplies',l.food,3),grp('Offense',l.bar.filter(a=>a[2]==='off'),5),grp('Support',l.bar.filter(a=>a[2]==='sup'),5));g.appendChild(bh);b.appendChild(g);
  /* the combat rules, in one line */
  const ru=el('div','lru'),part=(t,node)=>{const d=el('div');d.appendChild(el('h4',null,t));const m=el('div','ln');node.forEach(n=>m.appendChild(n));d.appendChild(m);ru.appendChild(d);return d};
  const se=el('select');TGT.forEach((t,i)=>{const q=el('option',null,t);q.value=i;q.selected=i===l.tgt;se.appendChild(q)});se.setAttribute('aria-label','Target');se.onchange=()=>{l.tgt=+se.value;this.touch()};part('Target',[se]);
  part('Fighting Style',Object.entries(STY).map(([k,[t,a,z]])=>{const q=HK.btn(t,{sel:l.sty===k,on:()=>{l.sty=k;this.touch()}});HK.hover(q,()=>HK.tipHtml({name:t,sub:'Fighting Style'},HK.tr('Damage Dealt',a)+HK.tr('Damage Taken',z)));return q}));
  const st=(d)=>{const q=HK.btn(d<0?'\u2212':'+',{off:l.dist+d<1||l.dist+d>8,on:()=>{const n=Math.max(1,Math.min(8,l.dist+d));if(n!==l.dist){l.dist=n;this.touch()}}});q.classList.add('stp');return q};
  const mv=part('Movement',[HK.btn('Chase',{sel:l.chase,on:()=>{l.chase=!l.chase;this.touch()}}),st(-1),el('b','num',l.dist),st(1)]);HK.hover(mv.querySelector('b'),()=>HK.tipHtml({name:'Distance'},HK.tr('Tiles From Target',l.dist)));
  const gd=el('div','well');gd.innerHTML='<input inputmode="numeric" aria-label="Gold Reserve"><small>gp</small>';gd.firstChild.value=fmt(l.gold);gd.firstChild.onchange=e=>{l.gold=Math.max(0,Math.min(100000,parseInt(e.target.value.replace(/\D/g,''))||0));this.touch()};const gg=part('Gold Reserve',[gd]);HK.hover(gg.firstChild,()=>HK.tipHtml({name:'Gold Reserve'},HK.tr('Supplies Bought','While gold is above it')+HK.tr('Maximum','100,000 gp')));b.appendChild(ru);if(mk){b.classList.add('mk');bh.remove()}
  /* the foot: what is so, then the presses */
  const ft=el('div','lft'),say=el('span','said'),p=(t,o2)=>{ft.appendChild(HK.btn(t,o2))};ft.appendChild(say);const back=()=>{this.ask='';build()};
  if(mk){say.textContent='Saves equipped gear, Action Bar and combat rules';if(this.L.length)p('Cancel',{on:()=>{this.edit='';build()}});p('Save Loadout',{sel:1,on:save})}
  else if(this.ask==='delete'){say.innerHTML=`<b>Delete ${l.n}?</b>`;p('Cancel',{on:back});p('Delete',{sel:1,on:()=>{this.L.splice(this.at,1);if(this.use>this.at)this.use--;this.at=this.use;this.ask='';this.said=l.n+' deleted.';build()}})}
  else if(this.ask==='replace'){say.innerHTML=`<b>Overwrite ${l.n} with your equipped gear and Action Bar?</b>`;p('Cancel',{on:back});p('Overwrite',{sel:1,on:()=>{const u=this.L[this.use];Object.assign(l,{...u,n:l.n,bar:u.bar.slice(),food:u.food.slice()});this.use=this.at;this.ask='';this.said=l.n+' saved.';build()}})}
  else{const no=hunt&&!inUse&&!same;say.innerHTML=this.dirty?'Unsaved Changes':no?`<span class="warn">Requires ${T[1]}. Change gear in town.</span>`:this.said||(hunt?'Gear can be changed in town.':'');
   if(hunt)p('Hunt Supplies',{on:()=>{this.page='supplies';build()}});
   if(this.dirty)p('Revert',{on:()=>{const k=LKITS()[this.at];if(k)Object.assign(l,{...k,n:l.n});this.dirty=0;build()}});
   p('Save',{sel:inUse&&this.dirty,off:!this.dirty,on:()=>{if(this.dirty){this.dirty=0;this.said=l.n+(hunt?' saved. Active in about 30 seconds.':' saved.');build()}}});
   if(!inUse)p(hunt?'Swap Action Bar':this.dirty?'Save and Equip':'Equip Loadout',{sel:!no,off:no,on:()=>{if(!no){this.use=this.at;this.dirty=0;this.said=l.n+(hunt?' Action Bar in use.':' equipped.');build()}}})}
  b.appendChild(ft)},
 supplies(b){const m=el('div','lsu');m.appendChild(HK.sec('Hunt Supplies'));m.appendChild(el('div','lsh','<span></span><span></span><span>In Bag</span><span>In Hunt</span><span></span>'));
  [['cooked_trout','Cooked Trout',86,54,1],['goldenroot_tea','Goldenroot Tea',34,26,1],['cooked_lobster','Cooked Lobster',24,0,0]].forEach(([k,n,h,i,on])=>{const r=el('div','lsr',`<span></span><span><b>${n}</b>${on?'':'<small class="warn">Not on Action Bar</small>'}</span><span>${fmt(h)}</span><span>${fmt(i)}</span>`);r.firstChild.appendChild(HK.slot({size:40,icon:IC((k==='cooked_lobster'?'pixel/items/':pi)+k)}));const d=el('span');if(!on)d.appendChild(HK.btn('Add to Action Bar',{}));d.appendChild(HK.btn('Carry',{sel:0}));r.appendChild(d);m.appendChild(r)});b.appendChild(m);
  const ft=el('div','lft');ft.append(el('span','said'),HK.btn('Back',{on:()=>{this.page='';build()}}));b.appendChild(ft)}};
