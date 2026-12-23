
/* ══ EARLY PROGRESSION (owner's town HUD review, 2026-12-22 15:49Z, "Action Bar"): unused slots, empty against locked, the two controls
   under the hearth, the XP percentage, and one look for cooldowns and automation. A refinement of version A; "Before" shows the bar as it was.
   REAL: each weapon's whole ability list, its skill levels, and the bar the server gives a new hero (bar-data.js). In the game no slot is ever
   locked, all 20 are open at Level 1. What is locked is an ability, so the padlock names the ability and the skill level that opens it. ══ */
let NV=0;const rf=()=>VER==='A';
SCN.new=Object.assign({},SCN.early,{name:'The Mill Cellar',g:'mill',cam:[700,470],lv:1,depth:1,el:1,xph:0,xpg:14,slain:2,sup:4,gold:6,floor:0,bag:{tail:1},seed:[['tail',1]],tk:[['rat',100]],rare:'boar',val:10,mobs:[['rat',56,-10],['rat',74,46]],
 stat:{aldric:[84,0,22],brannoc:[60,0,40],maela:[52,20,12],tamsin:[88,0,9]}});
/* every slot in use at Level 64: the same ability twice with other conditions, and abilities kept for another weapon */
SCN.full=Object.assign({},SCN.adv,{full:1});const DATA=()=>SC===SCN.new?'new':SC===SCN.full?'full':SC.lv>20?'adv':'early';
const heroesR=heroes;heroes=function(L){const S=BD.scenes,k=DATA(),slot=SC.lv>20?'adv':'early',was=S[slot];S[slot]=S[k];const hs=heroesR(L=SC.lv>20);S[slot]=was;
 hs.forEach(h=>{h.gone=S[k].heroes[h.k].pool.map(b=>{const a=[b.id,b.n,b.mana,b.cd,1];a.x=b;a.have=b.rune?b.rune.have:null;return a});
  if(k==='new'){h.xp=28;h.hp[0]=Math.round(h.hp[1]*.86);h.dm=[4,9]}
  if(k==='full'){const g=h.bar.map(a=>a[0]),last=h.k==='maela'?g.lastIndexOf('green_sickness'):h.k==='tamsin'?g.lastIndexOf('raking_shot'):h.k==='aldric'?g.lastIndexOf('mend'):g.indexOf('power_strike');h.bar[last][4]=0;h.bar.forEach(a=>{if(a[0]==='protective_ward')a.noBuy=1});if(h.k==='maela')h.mp[0]=166}});
 return k==='new'?[hs[NV]]:hs};
/* one ability in two slots shares its cooldown */
const useR=use;use=function(h,ai){const a=useR(h,ai);h.bar.forEach((o,i)=>{if(o[0]===a[0])h.cdl[i]=h.cdl[ai]});return a};
const worldR=world;world=async function(){const im=await load(ROOT+'art/world/mill/cellar_ground.png'),c=el('canvas');c.width=1400;c.height=940;const x=c.getContext('2d');x.fillStyle='#1b1d1c';x.fillRect(0,0,1400,940);x.drawImage(im,100,86,568,296,132,322,568,296);x.save();x.translate(1268,0);x.scale(-1,1);x.drawImage(im,100,86,568,296,0,322,568,296);x.restore();G.mill=c;
 document.querySelectorAll('#bar [data-hr]').forEach(b=>b.addEventListener('click',e=>{if(SC!==SCN.new)return;e.stopImmediatePropagation();NV=+b.dataset.hr;scene('new');sync('data-hr',b.dataset.hr)},true));
 const Q=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));await worldR.apply(this,arguments);if(document.querySelector('#bar [data-ab]')&&Q.scene==='new'){NV=+(Q.hero||0);scene('new');sync('data-hr',String(NV))}else if(document.querySelector('#bar [data-ab]')){if(!Q.scene||Q.scene==='full')scene('full');view=HEROES[+Q.hero]?+Q.hero:(!Q.scene||Q.scene==='full')?2:0;party();sign();crest();stats();live(true);sync('data-hr',String(view))}};
const RAT=[MOB.rat.n,MOB.rat.lv];const sceneR=scene;scene=function(k){view=0;MOB.rat.n=k==='new'?'Giant Rat':RAT[0];MOB.rat.lv=k==='new'?2:RAT[1];sceneR(k);if(HEROES.length===1)for(const n in WEAPON_OF)BY[n]=HEROES[0]};

/* the pieces: an up arrow pair for "opens upward", the crossed swords for combat, a row of slots */
const barR=buildBar;buildBar=function(){barR();
 AP.slotsI=map(['kkkkkkkkkkkkk','kBBBkBBBkBBBk','kBddkBddkBddk','kBddkBddkBddk','kkkkkkkkkkkkk','kLLLkLLLkLLLk','kLyykLyykLyyk','kLyykLyykLyyk','kkkkkkkkkkkkk'],PALB);
 AP.lock2=map(['...kkkkk...','..kSSssdk..','.kSkkkkdk..','.kSk..kdk..','.kSk..kdk..','kkkkkkkkkkk','kBBBbbbbbdk','kBbbkkkbbdk','kBbbbkbbbdk','kBbbbkbbbdk','kbbbbbbbbdk','kkkkkkkkkkk'].map(r=>r.padEnd(11,'.')),PALB);
 AP.up=map(['...k...','..kCk..','.kCcCk.','kCckcCk','kkk.kkk'],PALB);AP.dn=map(['kkk.kkk','kCckcCk','.kCcCk.','..kCk..','...k...'],PALB);
 for(const s of [40,44,48,52]){const n=s/2;AP.fr[s].open=px(n,n,r=>{r(0,0,n,n,'#050607');r(1,1,n-2,n-2,'#1a1610');r(1,1,n-2,2,'#0b0906');r(1,1,2,n-2,'#0e0b08');for(const [a,b] of [[1,1],[n-6,1],[1,n-2],[n-6,n-2]])r(a,b,5,1,'#c9a35a');for(const [a,b] of [[1,1],[1,n-6],[n-2,1],[n-2,n-6]])r(a,b,1,5,'#c9a35a')});
  AP.fr[s].locked=px(n,n,r=>{r(0,0,n,n,'#050607');r(1,0,n-2,1,'#7d8794');r(0,1,1,n-2,'#7d8794');r(1,n-1,n-2,1,'#343a42');r(n-1,1,1,n-2,'#343a42');r(1,1,2,2,'#a7b2c0');r(n-3,1,2,2,'#a7b2c0');r(1,n-3,2,2,'#5d6671');r(n-3,n-3,2,2,'#5d6671')})}};

/* ── tooltips: what the slot is doing, the exact condition it waits for, and the value now ── */
const live2=(d,fn)=>{HK.hover(d,fn);d.addEventListener('mouseenter',()=>{CR.tipOf=[d,fn]})};
const pctW=v=>Math.round(v)+'%',ORHI=(c,w)=>c.op==='lt'?w+' Below '+c.value+'%':w+' at '+c.value+'% or Higher',lowHp=()=>Math.min(...HEROES.map(x=>frac(x.hp)));
const WAITS={self_hp_pct:(c,h)=>[ORHI(c,'Health'),'Current Health',pctW(frac(h.hp))],self_mana_pct:(c,h)=>[ORHI(c,'Mana'),'Current Mana',pctW(frac(h.mp))],ally_hp_pct:c=>[ORHI(c,'Lowest Ally Health'),'Lowest Ally Health',pctW(lowHp())],party_hp_pct:(c,h)=>[ORHI(c,'Party Health'),'Party Health',pctW(TESTS.party_hp_pct(h))],
 enemies_in_aoe:c=>[c.value+' Targets in Range','Targets in Range',near()],allies_below:c=>[c.value+' Heroes Below 80% Health','Heroes Below 80% Health',TESTS.allies_below()],in_fight:()=>['Combat','In Combat','No'],target_winding_up:()=>['Target to Prepare an Attack','Target Preparing an Attack','No']};
const waitRows=(cs,h)=>cs.filter(c=>!holds1(h,c)).map(c=>{const w=WAITS[c.metric](c,h);return `<div class="why am">Waiting for ${w[0]}</div>`+HK.tr(w[1],w[2])}).join('');
const ST2={ready:['Ready','pos'],cast:['Casting','gold'],cool:['On Cooldown',''],wait:['Waiting','am'],off:['Disabled','sub2'],miss:['Missing Supplies','neg'],mana:['Insufficient Mana','mn'],lock:['Locked','neg']};
function tipOf(h,a,ai){const b=a.x,st=ai==null?{k:'lock'}:stateOf(h,ai),L=b.land,v=L?rngW(L.hit||L.heal||L.shield):'',rn=b.rune&&b.rune.n;
 let r=HK.tr('Status',ST2[st.k][0],ST2[st.k][1]);
 if(st.k==='lock'){if(b.weapon)r+=`<div class="why">Requires ${b.weapon}</div>`+HK.tr('Current Weapon',WEAPON_OF[h.k]);else{const [sk,n]=b.need,cur=skLv(h,sk),left=n-cur;r+=`<div class="why">Requires ${sk} Level ${n}</div>`+HK.tr('Current '+sk+' Level',cur)+HK.tr('Levels Remaining',left)}}
 if(st.k==='ready')r+='<div class="why">All conditions are met.</div>';
 if(st.k==='cast')r+='<div class="why">In use now.</div>';
 if(st.k==='cool')r+=HK.tr('Time Remaining',Math.ceil(st.left)+'s','gold');
 if(st.k==='wait')r+=waitRows(b.whenRaw,h);
 if(st.k==='off')r+='<div class="why">Automation is turned off.</div>'+HK.tr('Right-Click','Enable Automation');
 if(st.k==='mana')r+=`<div class="why mn">Requires ${b.mana} Mana</div>`+HK.tr('Current Mana',Math.floor(h.mp[0]));
 if(st.k==='miss')r+=`<div class="why neg">Requires 1 ${rn}</div>`+HK.tr('Runes Available',0)+HK.tr('Auto-Purchase','Disabled');
 r+=HK.rule+`<div class="ds2">${(DESC2[b.id]||'').replace('{v}','<b>'+v+'</b>')}</div>`+HK.tr('Mana Cost',b.mana||'None')+HK.tr('Cooldown',f1(b.cd)+'s');
 if(b.rune&&st.k!=='miss'&&st.k!=='lock')r+=HK.tr('Rune',rn)+(b.rune.src==='store'?HK.tr('Auto-Purchase',b.rune.price+' gp each'):HK.tr('Runes Available',fmt(a.have)));
 if(ai!=null&&st.k!=='lock')r+=HK.rule+HK.tr('Priority',ai+1)+(b.when.length?b.when:['Whenever Ready']).map((w,i)=>HK.tr(i?'':'Use When',w)).join('');
 return HK.tipHtml({icon:iconSrc(b.id),px:true,name:b.n,sub:(b.weapon||(b.id==='mend'?'Magic':WEAPON_OF[h.k]))+' Ability'+(b.rank&&st.k!=='lock'?' \u00b7 Rank '+b.rank:'')},r)}
const supR=supTip;supTip=function(h,kd){const g=h.sup[kd],u=ruleOf(g),t=supR(h,kd);if(!rf())return t;if(!g||!g.rules.length)return HK.tipHtml({name:KN[kd],sub:'Empty'},kd==='ammo'?HK.tr('Used With','Bow or Crossbow'):HK.tr('Click','Configure Supplies'));
 const st=!u?['Missing Supplies','neg']:g.cdl>0?['On Cooldown','']:u.whenRaw.length&&!holdsAll(h,u.whenRaw)?['Waiting','am']:['Ready','pos'];return t.replace('<div class="tt-body">','<div class="tt-body">'+HK.tr('Status',...st)+(g.cdl>0?HK.tr('Time Remaining',Math.ceil(g.cdl)+'s','gold'):'')+(st[0]==='Waiting'?waitRows(u.whenRaw,h):'')+HK.rule)};
/* a rune with Auto-Purchase off is missing once none are left */
const stateR=stateOf;stateOf=function(h,ai){const a=h.bar[ai],b=a.x;if(a.noBuy&&a[4]&&!b.lock)return {k:'miss',t:'Missing Supplies'};
 /* several states at once for the review: mana held low, one ability off */
 const s=stateR(h,ai);if(s.k==='wait'){const c=b.whenRaw.find(c=>!holds1(h,c));s.need=c&&(c.metric==='enemies_in_aoe'||c.metric==='allies_below')?c.value+'+':null}return s};

/* which place a cell of a group is: filled, open for an ability the hero can add now, a locked ability to come, or spare */
const inGroup=(h,k)=>{const L=k.x?LANE(k.x.lane):'';return h.role==='Healer'?(L==='heal'?0:1):(L==='attack'?0:1)};
const lvOf=a=>+(a.x.lock||'0').replace(/\D/g,'');
function lockDraw(d,a){d.querySelector('.fr').src=AP.fr[sz()].locked;const ar=d.querySelector('.art');if(ar)ar.remove();d.appendChild(el('div','lk',a.x.weapon?`<img src="${AP.lock2}" alt=""><span>${a.x.weapon}</span>`:`<span>${a.x.need[0]}</span><b><img src="${AP.lock2}" alt="">${a.x.need[1]}</b>`))}
function comingSlot(h,a){const s=sz(),d=el('div','ab lock');d.style.width=d.style.height=s+'px';d.append(el('img','fr'));lockDraw(d,a);live2(d,()=>tipOf(h,a,null));return d}
function openSlot(h,free){const s=sz(),d=el('div','ab open');d.style.width=d.style.height=s+'px';const f=el('img','fr');f.src=AP.fr[s].open;d.append(f,el('i','pl'));const add=b=>pop(b,'Add Ability',free.map(a=>({t:a[1]})),i=>{const a=free[i];h.gone.splice(h.gone.indexOf(a),1);h.bar.push(a);h.cdl.push(0);again()});
 d.onclick=e=>{e.stopPropagation();add(d)};HK.hover(d,()=>HK.tipHtml({name:'Available Slot',sub:'Action Slot'},free.map((a,i)=>HK.tr(i?'':'Abilities to Add',a[1],'gold')).join('')+HK.rule+HK.tr('Click','Add Ability')));return d}

const slotR=abSlot;abSlot=function(h,ai){const d=slotR(h,ai);if(!rf())return d;if(ai==null){live2(d,()=>HK.tipHtml({name:'Empty Slot',sub:'Action Slot'},HK.tr('Available Abilities','None')));return d}if(h.bar[ai].x.lock)lockDraw(d,h.bar[ai]);live2(d,()=>tipOf(h,h.bar[ai],ai));return d};
/* a lock follows the hero's own Level, whatever scene set it (skills stand at the hero's Level here) */
/* A requirement is a skill's Level, not the hero's. The scenes' heroes hold every skill at their own Level unless `skills` says otherwise. */
function skLv(h,sk){return h.skills&&h.skills[sk]!=null?h.skills[sk]:h.lv}
const relock=h=>[...h.bar,...(h.gone||[])].forEach(a=>{const n=a.x&&a.x.need;if(a.x)a.x.lock=a.x.weapon||(n&&n[1]>skLv(h,n[0])?n.join(' '):null)});
const crestR=crest;crest=function(){relock(cur());crestR();const host=$('crest');host.classList.toggle('rf',!!rf());if(!rf()||!CR)return;const h=cur(),pool=h.gone||[];
 const boxes=[...host.querySelectorAll('.gp')].filter(g=>g.querySelector('.ab:not(.sup)'));
 boxes.forEach((g,gi)=>{const rows=g.querySelectorAll('.gb2'),cells=[...rows[rows.length-1].children].filter(c=>c.classList.contains('empty'));const mine=pool.filter(a=>inGroup(h,a)===gi),free=mine.filter(a=>!a.x.lock),later=mine.filter(a=>a.x.lock).sort((a,b)=>lvOf(a)-lvOf(b));
  const put=[...free.map(()=>()=>openSlot(h,free)),...later.map(a=>()=>comingSlot(h,a))];cells.forEach((c,i)=>{c.classList.remove('plus');if(put[i])c.replaceWith(put[i]());else c.classList.add('spare')});
  if(rows.length>1)[...rows[0].children].forEach(c=>{if(c.classList.contains('empty'))c.classList.add('spare')})});
 /* the two controls: a picture, a name and an arrow for what opens */
 const kp=host.querySelector('.kp');if(kp){const [a,b]=kp.children,n=a.querySelector('u'),lab=(e,img,t,on)=>{e.innerHTML=`<img src="${img}" alt="">${t}`;if(n&&e===a)e.appendChild(n)};lab(a,AP.slotsI,'Abilities',rows2);lab(b,AP.style,'Combat Rules',ctl)}
};
let tipT=0;const liveR=live;live=function(f){liveR(f);if(!rf()||!CR)return;if(CR.tipOf&&clock-tipT>.25){tipT=clock;const [d,fn]=CR.tipOf,t=$('tip');if(d.isConnected&&d.matches(':hover')&&t.style.display==='block')t.innerHTML=fn()}};
/* the state key: every look with what it means */
stateKey=function(on){const k=$('skey');k.style.display=on?'block':'none';if(!on)return;const z=SZ;SZ=52;k.innerHTML='<h3>Ability States</h3>';const g=el('div','g');k.appendChild(g);
 const A1=(id,cls,cap,sub,f)=>{const d=el('div'),s=el('div','ab '+cls);s.style.width=s.style.height='52px';const im=el('img','fr');im.src=AP.fr[52][/spare/.test(cls)?'empty':/open/.test(cls)?'open':'on'];s.appendChild(im);if(id)s.append(slotArt(id),el('i','lamp'));if(f)f(s);d.append(s,el('div',null,cap+`<small>${sub}</small>`));g.appendChild(d)},mk=i=>s=>{const m=el('img','mk');m.src=i;s.appendChild(m)},q=(c,t)=>s=>{const n=el('span',c,t);n.style.display='flex';s.appendChild(n)};
 A1('power_strike','on ready','Ready','Full color, gold light');A1('mend','on wait','Waiting','Full color, amber light');A1('turning_cut','on wait','Waiting for Targets','Targets needed, top right',q('need','3+'));A1('power_strike','on cast','Casting','Brief golden border');A1('power_strike','on cool','On Cooldown','Sweep, seconds in the center',s=>{const c=el('canvas','sw');c.width=c.height=26;s.appendChild(c);sweep(c,.62);s.appendChild(el('div','sec2','4'))});A1('turning_cut','off','Disabled','Gray, light out');A1('spring_tide','on mana','Insufficient Mana','Blue drop, top right',mk(AP.mana));
 A1('protective_ward','on miss','Missing Supplies','Red mark, top right',s=>{mk(AP.miss)(s);q('qty bad','0')(s)});A1('flame_strike','on ready','Runes Available','Quantity, bottom right',q('qty','214'));A1('flame_strike','on ready','Auto-Purchase','Coin, top right',mk(AP.coin));A1('power_strike','on ready','Priority','Top left, on hover',q('pri','3'));A1(null,'lock','Locked','Padlock and Level',s=>lockDraw(s,{x:{need:['Melee',10]}}));A1(null,'open','Available Slot','An ability can be added',s=>s.appendChild(el('i','pl')));A1(null,'spare','Empty Slot','No ability to add');SZ=z};
/* food and drink: amber while their condition is not met, as an ability */
const psupR=paintSup;paintSup=function(h,r){psupR(h,r);if(!rf())return;const g=h.sup[r.kd],u=ruleOf(g);r.d.classList.toggle('idle',!!u&&(g.cdl>0||(u.whenRaw.length>0&&!holdsAll(h,u.whenRaw))))};
const supSlotR=supSlot;supSlot=function(h,kd,s){const d=supSlotR(h,kd,s),g=h.sup[kd];if(rf()&&(!g||!g.rules.length))live2(d,()=>supTip(h,kd));return d};
