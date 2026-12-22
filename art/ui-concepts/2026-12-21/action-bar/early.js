
/* ══ EARLY PROGRESSION (owner's town HUD review, 2026-12-22 15:49Z, "Action Bar"): unused slots, empty against locked, the two controls
   under the hearth, the XP percentage, and one look for cooldowns and automation. A refinement of version A; "Before" shows the bar as it was.
   REAL: each weapon's whole ability list, its skill levels, and the bar the server gives a new hero (bar-data.js). In the game no slot is ever
   locked, all 20 are open at Level 1. What is locked is an ability, so the padlock names the ability and the skill level that opens it. ══ */
let RF=1,NV=0;const rf=()=>RF&&VER==='A';
SCN.new=Object.assign({},SCN.early,{name:'The Mill Cellar',g:'mill',cam:[700,470],lv:1,depth:1,el:1,xph:0,xpg:14,slain:2,sup:4,gold:6,floor:0,bag:{tail:1},seed:[['tail',1]],tk:[['rat',100]],rare:'boar',val:10,mobs:[['rat',56,-10],['rat',74,46]],
 stat:{aldric:[84,0,22],brannoc:[60,0,40],maela:[52,20,12],tamsin:[88,0,9]}});
const heroesR=heroes;heroes=function(L){const S=BD.scenes,early0=S.early;if(SC===SCN.new)S.early=S.new;const hs=heroesR(L);S.early=early0;hs.forEach(h=>{h.gone=S[SC===SCN.new?'new':L?'adv':'early'].heroes[h.k].pool.map(b=>{const a=[b.id,b.n,b.mana,b.cd,1];a.x=b;a.have=b.rune?b.rune.have:null;return a});if(SC===SCN.new){h.xp=28;h.hp[0]=Math.round(h.hp[1]*.86);h.dm=[4,9]}});return SC===SCN.new?[hs[NV]]:hs};
const worldR=world;world=async function(){const im=await load(ROOT+'art/world/mill/cellar_ground.png'),c=el('canvas');c.width=1400;c.height=940;const x=c.getContext('2d');x.fillStyle='#1b1d1c';x.fillRect(0,0,1400,940);x.drawImage(im,100,86,568,296,132,322,568,296);x.save();x.translate(1268,0);x.scale(-1,1);x.drawImage(im,100,86,568,296,0,322,568,296);x.restore();G.mill=c;
 document.querySelectorAll('#bar [data-rf]').forEach(b=>b.onclick=()=>{RF=+b.dataset.rf;sync('data-rf',b.dataset.rf);crest();live(true)});
 document.querySelectorAll('#bar [data-hr]').forEach(b=>b.addEventListener('click',e=>{if(SC!==SCN.new)return;e.stopImmediatePropagation();NV=+b.dataset.hr;scene('new');sync('data-hr',b.dataset.hr)},true));
 const Q=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));if(Q.rf==='0')RF=0;await worldR.apply(this,arguments);sync('data-rf',String(RF));if(document.querySelector('#bar [data-rf]')&&(!Q.scene||Q.scene==='new')){NV=+(Q.hero||0);scene('new');sync('data-hr',String(NV))}else if(document.querySelector('#bar [data-rf]')&&HEROES[+Q.hero]){view=+Q.hero;party();sign();crest();stats();live(true);sync('data-hr',Q.hero)}};
const RAT=[MOB.rat.n,MOB.rat.lv];const sceneR=scene;scene=function(k){view=0;MOB.rat.n=k==='new'?'Giant Rat':RAT[0];MOB.rat.lv=k==='new'?2:RAT[1];sceneR(k);if(HEROES.length===1)for(const n in WEAPON_OF)BY[n]=HEROES[0]};

/* the pieces: an up arrow pair for "opens upward", the crossed swords for combat, a row of slots */
const barR=buildBar;buildBar=function(){barR();
 AP.slotsI=map(['kkkkkkkkkkkkk','kBBBkBBBkBBBk','kBddkBddkBddk','kBddkBddkBddk','kkkkkkkkkkkkk','kLLLkLLLkLLLk','kLyykLyykLyyk','kLyykLyykLyyk','kkkkkkkkkkkkk'],PALB);
 AP.up=map(['...k...','..kCk..','.kCcCk.','kCckcCk','kkk.kkk'],PALB);AP.dn=map(['kkk.kkk','kCckcCk','.kCcCk.','..kCk..','...k...'],PALB);
 for(const s of [40,44,48,52]){const n=s/2;AP.fr[s].open=px(n,n,r=>{r(0,0,n,n,'#050607');r(1,1,n-2,n-2,'#1a1610');r(1,1,n-2,2,'#0b0906');r(1,1,2,n-2,'#0e0b08');for(const [a,b] of [[1,1],[n-6,1],[1,n-2],[n-6,n-2]])r(a,b,5,1,'#c9a35a');for(const [a,b] of [[1,1],[1,n-6],[n-2,1],[n-2,n-6]])r(a,b,1,5,'#c9a35a')});
  AP.fr[s].locked=px(n,n,r=>{r(0,0,n,n,'#050607');r(1,0,n-2,1,'#7d8794');r(0,1,1,n-2,'#7d8794');r(1,n-1,n-2,1,'#343a42');r(n-1,1,1,n-2,'#343a42');r(1,1,2,2,'#a7b2c0');r(n-3,1,2,2,'#a7b2c0');r(1,n-3,2,2,'#5d6671');r(n-3,n-3,2,2,'#5d6671')})}};

/* which place a cell of a group is: filled, open for an ability the hero can add now, a locked ability to come, or spare */
const inGroup=(h,k)=>{const L=k.x?LANE(k.x.lane):'';return h.role==='Healer'?(L==='heal'?0:1):(L==='attack'?0:1)};
const lvOf=a=>+(a.x.lock||'0').replace(/\D/g,'');
function lockDraw(d,a){d.querySelector('.fr').src=AP.fr[sz()].locked;const [,sk,n]=a.x.lock.match(/(\w+) (\d+)/);d.appendChild(el('div','lk',`<span><img src="${AP.lock}" alt="">${n}</span><small>${sk}</small>`))}
function comingSlot(h,a){const s=sz(),d=el('div','ab lock');d.style.width=d.style.height=s+'px';const f=el('img','fr');d.append(f,slotArt(a[0]));lockDraw(d,a);
 HK.hover(d,()=>{h.bar.push(a);h.cdl.push(0);const t=abTip(h,h.bar.length-1);h.bar.pop();h.cdl.pop();const q=el('div');q.innerHTML=t;[...q.querySelectorAll('*')].filter(n=>/^(Automation|Priority)$/.test(n.firstChild&&n.firstChild.textContent)&&n.children.length===2).forEach(n=>n.remove());return q.innerHTML});return d}
function openSlot(h,free){const s=sz(),d=el('div','ab open');d.style.width=d.style.height=s+'px';const f=el('img','fr');f.src=AP.fr[s].open;d.append(f,el('i','pl'));const add=b=>pop(b,'Add Ability',free.map(a=>({t:a[1]})),i=>{const a=free[i];h.gone.splice(h.gone.indexOf(a),1);h.bar.push(a);h.cdl.push(0);again()});
 d.onclick=e=>{e.stopPropagation();add(d)};HK.hover(d,()=>HK.tipHtml({name:'Empty Slot',sub:'Action Slot'},free.map((a,i)=>HK.tr(i?'':'Available',a[1],'gold')).join('')+HK.rule+HK.tr('Click','Add Ability')));return d}

const slotR=abSlot;abSlot=function(h,ai){const d=slotR(h,ai);if(rf()&&ai!=null&&h.bar[ai].x.lock)lockDraw(d,h.bar[ai]);return d};
/* a lock follows the hero's own Level, whatever scene set it (skills stand at the hero's Level here) */
const relock=h=>[...h.bar,...(h.gone||[])].forEach(a=>{const n=a.x&&a.x.need;if(n)a.x.lock=n[1]>h.lv?n.join(' '):null});
const crestR=crest;crest=function(){relock(cur());crestR();const host=$('crest');host.classList.toggle('rf',!!rf());if(!rf()||!CR)return;const h=cur(),pool=h.gone||[];
 const boxes=[...host.querySelectorAll('.gp')].filter(g=>g.querySelector('.ab:not(.sup)'));
 boxes.forEach((g,gi)=>{const rows=g.querySelectorAll('.gb2'),cells=[...rows[rows.length-1].children].filter(c=>c.classList.contains('empty'));const mine=pool.filter(a=>inGroup(h,a)===gi),free=mine.filter(a=>!a.x.lock),later=mine.filter(a=>a.x.lock).sort((a,b)=>lvOf(a)-lvOf(b));
  const put=[...free.map(()=>()=>openSlot(h,free)),...later.map(a=>()=>comingSlot(h,a))];cells.forEach((c,i)=>{c.classList.remove('plus');if(put[i])c.replaceWith(put[i]());else c.classList.add('spare')});
  if(rows.length>1)[...rows[0].children].forEach(c=>{if(c.classList.contains('empty'))c.classList.add('spare')})});
 /* the two controls: a picture, a name and an arrow for what opens */
 const kp=host.querySelector('.kp');if(kp){const [a,b]=kp.children,n=a.querySelector('u'),lab=(e,img,t,on)=>{e.innerHTML=`<img src="${img}" alt="">${t}<img class="ar" src="${on?AP.dn:AP.up}" alt="">`;if(n&&e===a)e.appendChild(n)};lab(a,AP.slotsI,'Slots',rows2);lab(b,AP.style,'Combat',ctl)}
 /* experience: a named bar with its percentage */
 const xb=el('div','xpb','<span>XP</span><i><b></b></i><span class="p"></span>');$('medal').appendChild(xb);CR.xb=xb;HK.hover(xb,()=>HK.tipHtml({name:'Experience',sub:'Level '+h.lv},HK.tr('Level Progress',Math.floor(h.xp)+'%')+HK.tr('Next Level',span(h.eta),'sub')))};
const liveR=live;live=function(f){liveR(f);if(CR&&CR.xb){const v=Math.floor(CR.h.xp);if(CR.xb._v!==v){CR.xb._v=v;CR.xb.querySelector('b').style.width=v+'%';CR.xb.lastChild.textContent=v+'%'}}};
/* the state key follows */
const keyR=stateKey;stateKey=function(on){keyR(on);const g=$('skey').querySelector('.g');if(!on||!g||!RF)return;const z=SZ;SZ=52;[...g.children].forEach(d=>{const t=d.lastChild.firstChild.textContent;if(t==='Locked'){const s=el('div','ab lock');s.style.width=s.style.height='52px';s.append(el('img','fr'),slotArt('parry'));lockDraw(s,{x:{lock:'Melee 10'}});d.firstChild.replaceWith(s);d.lastChild.querySelector('small').textContent='Padlock, skill and level'}
  if(t==='Empty'){const s=el('div','ab open');s.style.width=s.style.height='52px';const f=el('img','fr');f.src=AP.fr[52].open;s.append(f,el('i','pl'));const o=el('div');o.append(s,el('div',null,'Open<small>An ability is ready to add</small>'));g.insertBefore(o,d);d.firstChild.classList.add('spare');d.querySelector('small').textContent='Nothing to add yet'}});SZ=z};
