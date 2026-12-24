/* CALL OUT AND BOSS HALL IN HUNT PREPARATION. Loaded after the approved Hunts window's own app.js, whose page it extends and never edits:
   on a ground with a boss fight of its own, Preparation has two pages, Hunt and the boss. The boss's page brings its own foot, so there is one Risk and one main press at a time.
   boss-data.js holds the game's rules; what the server would say about this party is the stand-in below. */
const BOSS_RIM={millrace_sewer:'#4c662e',coppercap_warrens:'#8a4a20',krells_hold:'#7e2620'};
const HEAD=id=>IC('pixel/heads/'+BOSSES[id].art.split('/').pop());
/* ── the sample parties, one for each ground's Levels ── */
const carry=(food,n,rate,st)=>({food:[OW(food[0],food[1],n,rate),ST(st[0],st[1],st[2],Math.round(rate*1.35))],drink:[]});
const troop=(lv,stam,bl,food,st,arrows)=>crew(lv,lv,stam,bl,[carry(food,210,31,st),carry(food,180,42,st),carry(food,240,12,st),{...carry(food,200,16,st),ammo:[OW(arrows[0],arrows[1],4200,690),ST(arrows[2],arrows[3],1,690)]}]);
const TROUT=[['cooked_trout','Cooked Trout'],['salted_trout','Salted Trout',8]],SHARK=[['cooked_shark','Cooked Shark'],['salted_trout','Salted Trout',8]];
SCEN.millrace_sewer={gold:9400,reserve:300,last:{id:'millrace_sewer',mins:212},pick:'millrace_sewer',heroes:troop([18,18,17,18],[490,490,410,490],[1,1,1,0],...TROUT,['iron_arrows','Iron Arrows','plain_iron_arrows','Plain Iron Arrows'])};
SCEN.coppercap_warrens={gold:186000,reserve:300,last:{id:'coppercap_warrens',mins:305},pick:'coppercap_warrens',heroes:troop([53,54,52,53],[550,550,470,550],[1,1,1,1],...SHARK,['steel_arrows','Steel Arrows','plain_steel_arrows','Plain Steel Arrows'])};
SCEN.krells_hold={gold:940000,reserve:300,last:{id:'krells_hold',mins:388},pick:'krells_hold',heroes:troop([109,110,108,109],[520,520,480,520],[1,1,1,1],...SHARK,['steel_arrows','Steel Arrows','plain_steel_arrows','Plain Steel Arrows'])};
Object.assign(REC,{millrace_sewer:{mill_cellar:{last:9,deep:10,avg:8,xp:36400,gp:3900,risk:'steady'},millrace_sewer:{last:12,deep:14,avg:11,xp:47300,gp:6200,risk:'steady'}},coppercap_warrens:{coppercap_warrens:{last:13,deep:15,avg:12,xp:148200,gp:18700,risk:'steady'},bellstone_cut:{last:17,deep:18,avg:16,xp:104900,gp:13100,risk:'steady'}},krells_hold:{krells_hold:{last:11,deep:13,avg:10,xp:402000,gp:38600,risk:'steady'}}});
for(const k in BOSSES)if(k[0]!=='_'){KILLS[k]={...KILLS.adv,rat_king:14,chief_coppercap:17};HAD[k]=HAD.adv}
/* what the server says about the party in front of the boss, by review state */
const TOLD={
 ready:{wins:[14,14,12,11],keys:2,left:4,first:true},
 locked:{wins:[7,10,4,10],keys:0,left:4,first:true},
 warn:{wins:[14,14,12,11],keys:1,left:4,first:true,under:{millrace_sewer:[14,15,13,14],coppercap_warrens:[46,47,45,46],krells_hold:[92,93,91,92]},weak:[1,'Salted Lobster',216,1260],nofood:3},
 claimed:{wins:[14,14,12,11],keys:1,left:0,first:false,next:372},
 member:{wins:[14,14,12,11],keys:0,left:4,first:false,seat:'Brannoc',member:true},
 out:{wins:[14,14,12,11],keys:2,left:4,first:true,out:true}};

/* ── state ── */
let told='ready',side=Q.side||'boss',asking=false;const roomRisk={millrace_sewer:'steady',coppercap_warrens:'steady',krells_hold:'careful'},count={millrace_sewer:10,coppercap_warrens:10};
const SAY=()=>TOLD[told],bossHere=()=>pick&&BOSSES[pick.id]||null,bossSide=()=>tab==='prep'&&side==='boss'&&!!bossHere();
const lines=k=>BOSSES._risk[k];
const pctOf=p=>p>=1?'Every Win':odds(p);
const sprites=new Map(),spriteFor=p=>{if(!sprites.has(p))sprites.set(p,sheet(p));return sprites.get(p)};

/* ── what is in the way, most pressing first ── */
const lowest=()=>SC().heroes.reduce((a,h)=>h.lv<a.lv?h:a);
function bossWarnings(B){const s=SAY(),out=[],l=lowest(),r=roomRisk[pick.id];
 if(B.kind==='call'&&l.lv<B.lv)out.push({hot:1,t:'Below Boss Level',d:`Lowest hero: ${l.n}, Level ${l.lv}. Defeat is likely.`});
 if(B.kind==='hall'&&s.weak&&!s.fed&&SC().heroes[s.weak[0]]){const h=SC().heroes[s.weak[0]];out.push({hot:1,h,t:'Weak Food',d:`${s.weak[1]} restores ${fmt(s.weak[2])} of ${fmt(s.weak[3])} HP.`,b:'Supplies',f:()=>{s.fed=1;toast(`Opens Supplies for ${h.n}.`)}})}
 if(B.kind==='call'&&s.nofood!=null&&SC().heroes[s.nofood]&&!s.fed)out.push({hot:1,h:SC().heroes[s.nofood],t:'No Food',d:'Nothing restores health in the fight.',b:'Supplies',f:()=>{s.fed=1;toast(`Opens Supplies for ${SC().heroes[s.nofood].n}.`)}});
 if(r==='bold')for(const h of SC().heroes)if(!h.blessed)out.push({hot:1,h,t:'Unblessed',d:'A death costs twice as much XP.',b:h.lv<30?'Bless — Free':'Bless',f:()=>h.blessed=1});
 return out}
/* why the press is off: a real rule, beside it. '' while it can be pressed */
function blocked(B){const s=SAY();if(NOW())return 'Available in Town';if(s.member)return 'Party Leader Only';
 if(B.kind==='call'){if(s.wins.slice(0,SC().heroes.length).some(w=>w<B.wins))return `Requires ${B.wins} ${B.name} Wins`;if(most(B)<1)return `Requires ${B.staminaMin}m of Stamina`}
 else if(!s.keys)return 'Requires 1 Hall Key';return ''}
const most=B=>Math.min(B.max,Math.floor(Math.min(...SC().heroes.map(h=>h.st))/B.staminaMin));

/* ── the page ── */
const huntPage=page;
page=function(){const old=$('pbody'),key=pick&&pick.id+'boss',y=old&&old.dataset.k===key?old.scrollTop:0;huntPage();const B=bossHere();
 $('page').classList.toggle('bossy',bossSide());if(tab!=='prep'||!B)return;
 const sw=el('div');sw.id='bsw';for(const [k,t,i] of [['hunt','Hunt',''],['boss',B.kind==='call'?'Call Out':'Boss Hall',`<img src="${HEAD(pick.id)}" alt="">`]]){const s=el('span','tab'+(k===side?' sel':''),i+t);s.onclick=()=>{side=k;asking=false;page();revSync()};sw.appendChild(s)}
 $('ptabs').after(sw);const b=$('pbody');if(!bossSide()){trim(b);return}
 b.innerHTML='';b.dataset.k=key;const W0=Math.floor((b.clientWidth)/2),sh=ini().contains('short'),big=ini().contains('big'),mid=ini().contains('mid');
 /* his room */
 const pic=el('div','bpic');b.appendChild(pic);const H0=sh?58:big?112:mid?96:72;pic.style.height=H0*2+'px';
 Promise.all([spriteFor(B.art),...B.adds.flatMap(a=>Array.from({length:a.c},()=>spriteFor(a.art)))]).then(([boss,...adds])=>{if(!pic.isConnected)return;pic.appendChild(bossRoom(W0,H0,{ground:pick.id,boss,adds,rim:BOSS_RIM[pick.id],heroes:[1,0,2,3].map(i=>SC().heroes[i]).filter(Boolean).map(h=>SHEETS[h.k])}))});
 b.append(el('div','bname',`<b>${B.name}</b><span class="num">Level ${B.lv} · Boss</span>`),phases(B));
 (B.kind==='call'?callBody:hallBody)(b,B);
 bossFoot(B);trim(b);b.scrollTop=y};
const attention=(b,B)=>{const ws=bossWarnings(B);if(!ws.length)return;b.appendChild(HK.sec('Needs Attention'));for(const w of ws){const r=el('div','wl'+(w.hot?' hot':''));r.append(w.ic?Object.assign(el('img','ic2'),{src:IC(w.ic)}):el('span','ex','!'),el('div',null,`<b>${w.h?w.h.n+' · ':''}${w.t}</b><small>${w.d}</small>`));if(w.b){const q=HK.btn(w.b,{on:()=>{w.f();page()}});q.classList.add('sm');r.appendChild(q)}b.appendChild(r)}};
/* what he does as his health falls: one column a mark, each under a bar that stands where his health does */
function phases(B){const g=el('div','phases'),col=(at,rows,tip)=>{const c=el('div',at===25?'rage':'',`<i class="hpm"><i style="width:${at}%"></i></i><span class="num">${at}% HP</span>`+rows.map((r,i)=>`<b${i&&r[1]?' class="s"':''}>${r[0]}</b>`).join(''));HK.hover(c,tip);g.appendChild(c)};
 const adds=B.adds.map(a=>(a.c>1?a.c+' ':'')+a.n+(a.c>1?'s':''));
 col(100,B.spells.map(s=>[s.n]),()=>HK.tipHtml({name:'Attacks',sub:B.name},B.spells.map(s=>HK.tr(s.n,'Every '+s.cd+'s')+HK.tr('Hits',s.to,'sub')+HK.tr('Damage',s.el,'sub')).join(HK.rule)));
 col(50,[...adds.map(a=>[a]),[B.guard?`Boss Shielded ${B.guard}%`:'Attack Non-Tanks',1]],()=>HK.tipHtml({name:'Summons at 50% HP',sub:B.name},B.adds.map(a=>HK.tr((a.c>1?a.c+' ':'')+a.n+(a.c>1?'s':''),'Level '+a.lv)).join('')+HK.rule+wide('Adds attack heroes other than the tank.'+(B.guard?` While any add stands, ${B.said} takes ${B.guard}% less damage.`:''),250)));
 col(25,[['Enraged'],[`+${B.rage}% Damage`,1],...(B.haste?[[`${B.haste.n} Twice as Often`,1]]:[])],()=>HK.tipHtml({name:'Enraged at 25% HP',sub:B.name},HK.tr('Damage','+'+B.rage+'%')+(B.haste?HK.tr(B.haste.n,'Every '+B.spells.find(s=>s.n===B.haste.n).cd/B.haste.x+'s'):'')));
 return g}
/* a row of three figures, as on the hunt's own page */
const trio=cells=>{const t=el('div','trio sumr');for(const [l,v,d,c,tip] of cells){const q=el('div',c||'',`<span>${l}</span><b class="num">${v}</b><small>${d}</small>`);if(tip)HK.hover(q,tip);t.appendChild(q)}return t};

/* ── Call Out ── */
function callBody(b,B){const s=SAY(),hs=SC().heroes,short=hs.some((h,i)=>s.wins[i]<B.wins),id=pick.id;
 if(short){const hd=el('div','secrow');hd.append(HK.sec(B.name+' Wins'),el('span','cnt','Earned in Hunts Here'));b.appendChild(hd);
  const g=el('div','wins');hs.forEach((h,i)=>{const ok=s.wins[i]>=B.wins,fc=el('div','pface');if(SHEETS[h.k])fc.appendChild(bust(SHEETS[h.k]));const c=el('div',ok?'ok':'');c.append(fc,el('div',null,`<b>${h.n}</b><span class="num">${ok?'✓ ':''}${Math.min(s.wins[i],B.wins)}/${B.wins}</span>`));const m=el('div','mbar');m.innerHTML=`<i style="width:${Math.min(100,s.wins[i]/B.wins*100)}%"></i>`;c.appendChild(m);g.appendChild(c)});b.appendChild(g);
  attention(b,B)}
 else{const top=Math.max(1,most(B)),n=count[id]=Math.max(1,Math.min(count[id],top)),low=hs.reduce((a,h)=>h.st<a.st?h:a);
  const ends=()=>HK.tipHtml({name:'Fights',sub:'Fought one after another'},HK.tr('Most Now',fmt(top))+HK.rule+HK.tr('Ends Early','When stamina runs out')+HK.tr('',roomRisk[id]==='bold'?'When a hero dies':'When the party retreats','sub'));
  const row=trio([['Fights',n,'Up to '+top,'',ends],['Stamina per Hero',dur(n*B.staminaMin),`${low.n} has ${dur(low.st)}`,'',()=>HK.tipHtml({name:'Stamina per Hero',sub:n===1?'1 Fight':n+' Fights'},HK.tr('Each Fight',B.staminaMin===2.5?'2m 30s':B.staminaMin+'m')+HK.rule+hs.map(h=>HK.tr(h.n,dur(h.st))).join(''))],['Time Limit',B.limitMin+'m','Each Fight']]);b.appendChild(row);
  b.appendChild(slider(n,top,v=>{count[id]=v;const [f,st]=row.querySelectorAll('b');f.textContent=v;st.textContent=dur(v*B.staminaMin);const c=$('cost');if(c)c.innerHTML=costOf(B)}));
  attention(b,B)}
 const hd=el('div','secrow');hd.append(HK.sec('Possible Drops'),el('span','cnt','No XP or Gold'));b.appendChild(hd);
 const RAR={legendary:4,epic:3,rare:2,uncommon:1},w=d=>(d.only?100:0)+(RAR[d.rar]||0)*10+(d.k!=='Material'?5:0)-d.p;
 const g=el('div','lgrid');for(const d of [...B.drops].sort((a,c)=>w(c)-w(a))){const c=el('div','lg1');c.append(HK.slot({icon:IC(d.ic),size:44,rarity:d.rar,px:1}),el('div',null,`<div class="ln">${d.n}</div><div class="lc num">${pctOf(d.p)}${d.only?'<i>Call Out Only</i>':d.cuts.length?`<i>${d.cuts.length} Versions</i>`:''}</div>`));
  HK.hover(c,()=>{const n=count[id];return dropTip(d,d.k+(d.lv?' · Level '+d.lv:''),HK.tr('Chance per Win',pctOf(d.p))+d.cuts.map(([a,p])=>HK.tr(a,odds(p),'sub')).join('')+(d.p<1&&!short&&n>1?HK.tr('Chance in '+n+' Wins',odds(1-Math.pow(1-d.p,n))):''))});g.appendChild(c)}b.appendChild(g)}
const RC={common:'#aaa49a',uncommon:'#73944c',rare:'#8fbaea',epic:'#b996e6',legendary:'#f2a03a',mythic:'#e0604e'};
const dropTip=(d,sub,rows,note)=>HK.tipHtml({name:d.n,sub,icon:IC(d.ic),px:1,color:RC[d.rar],gem:RC[d.rar]},d.st.map(([a,v])=>HK.tr(a,v)).join('')+(d.st.length?HK.rule:'')+rows+(d.v?HK.tr('Value',fmt(d.v)+' gp'):'')+(note?HK.rule+wide(note,240):''));
/* how many fights in a row: drag, press a point on the bar, or step by one */
function slider(n,top,set){const r=el('div','fsl'),tr=el('div','ftr','<i></i><u></u>'),go=v=>{n=Math.max(1,Math.min(top,v));const f=top>1?(n-1)/(top-1):1;tr.style.setProperty('--f',f);set(n);lo.classList.toggle('off',n<=1);hi.classList.toggle('off',n>=top);mx.classList.toggle('off',n>=top)};
 const step=(d,t)=>{const q=HK.btn(t);q.classList.add('stp');let h=0,i=0;const stop=()=>{clearTimeout(h);clearInterval(i)};q.onpointerdown=()=>{go(n+d);h=setTimeout(()=>i=setInterval(()=>go(n+d),60),350)};q.onpointerup=q.onpointerleave=stop;return q};
 const lo=step(-1,'−'),hi=step(1,'+'),mx=HK.btn('Max',{on:()=>go(top)});mx.classList.add('stp','mx');
 const at=e=>{const q=tr.getBoundingClientRect();go(1+Math.round(Math.max(0,Math.min(1,(e.clientX-q.left-8)/(q.width-16)))*(top-1)))};tr.onpointerdown=e=>{tr.setPointerCapture(e.pointerId);at(e);tr.onpointermove=at};tr.onpointerup=()=>tr.onpointermove=null;
 r.append(lo,tr,hi,mx);go(n);return r}

/* ── Boss Hall ── */
/* the measured advice of the hall's own data, as a label and its value. A tip this table does not know stops the page, so a changed rule is seen */
const TIPS={'Everyone: Eat under 75%':['Eat Food','Below 75% HP'],'Healer: Circle of Renewal when 2 are under 80%':['Circle of Renewal','2 Heroes Below 80% HP'],'Healer: Greater Mend under 85%':['Greater Mend','Hero Below 85% HP'],'Party: a tank, a healer, a hammer and a mage':['Recommended Party','Tank, Healer, Hammer, Mage']};
const SET=/^(Dawnsteel|Duskwood|Dawnhide|Duskweave|Krell's|Banded) /;
function hallBody(b,B){const s=SAY(),hs=SC().heroes,nar=ini().contains('nar'),any=B.prizes.reduce((t,d)=>t+d.p,0);
 const row=trio([['Hall Key',s.keys||(s.seat?1:0),s.seat?'Held by '+s.seat:s.keys?'1 Used to Enter':'From '+B.key.from,s.keys||s.seat?'':'warm',()=>dropTip(B.key,'Opens '+B.hall,HK.tr('Dropped by',B.key.from)+HK.tr('Used','On entry, win or lose'),'Any party member’s key opens the hall.')],
  ['Party Loot',`${Math.min(s.left,hs.length)}/${hs.length}`,s.left?'Available Today':'Resets in '+dur(s.next),s.left?'':'warm',()=>HK.tipHtml({name:'Party Loot',sub:'One roll per hero per day'},hs.map((h,i)=>HK.tr(h.n,i<s.left?'Available':'Claimed')).join('')+HK.rule+wide('XP and gold are earned on every win.',240))],['Chance of a Piece',Math.round(any*100)+'%',s.first?'First Win Guaranteed':'Each Roll','',()=>HK.tipHtml({name:'Chance of a Piece',sub:B.name},HK.tr('Each Roll',Math.round(any*100)+'%')+(s.first?HK.tr('First Win','A piece the hero can use'):'')+HK.tr('XP and Gold','Every Win'))]]);
 const k=el('img','kicon'+(s.keys||s.seat?'':' gone'));k.src=IC(B.key.ic);k.alt='';const kc=row.firstChild,kt=el('div');kt.append(...kc.childNodes);kc.classList.add('keyc');kc.append(k,kt);b.appendChild(row);attention(b,B);
 const hd=el('div','secrow');hd.append(HK.sec('Possible Drops'),el('span','cnt','1 Roll per Hero per Day'));b.appendChild(hd);
 const slot=d=>d.k==='Weapon'||d.k==='Spellbook'?0:1,order=['Warhammer','Sword','Hatchets','Bow','Crossbow','Staff','Wand','Codex','Platebody','Body','Robe Top','Helm','Hood','Hat','Legguards','Tollgate'],cap=d=>d.n.replace(SET,'');
 const g=el('div','lgrid pz');for(const d of [...B.prizes].sort((a,c)=>slot(a)-slot(c)||order.indexOf(cap(a))-order.indexOf(cap(c)))){const c=el('div','pz1');c.append(HK.slot({icon:IC(d.ic),size:nar?40:44,rarity:d.rar,px:1}),el('span',null,cap(d)));HK.hover(c,()=>dropTip(d,d.k+' · Level '+d.lv,HK.tr('Chance per Roll',odds(d.p))+(s.first?HK.tr('First Win','A piece the hero can use','sub'):'')));g.appendChild(c)}b.appendChild(g);
 b.appendChild(HK.sec('Strategy'));for(const t of B.bars){if(!TIPS[t])throw new Error('no words for the tip '+t);b.appendChild(HK.row(...TIPS[t]))}
 const f=lv=>B.food[Object.keys(B.food).reverse().find(k=>lv>=+k)||Object.keys(B.food)[0]],foods=[...new Set(hs.map(h=>f(h.lv)))];b.appendChild(HK.row('Recommended Food',foods.join(', ')),HK.row('Time Limit',B.limitMin+'m'))}

/* ── the foot: the boss's own Risk, kept apart from the ground's, and one press ── */
const costOf=B=>B.kind==='call'?`<b class="num">${count[pick.id]} ${count[pick.id]===1?'Fight':'Fights'}</b><span class="num">${dur(count[pick.id]*B.staminaMin)} Stamina</span>`:'<b class="num">1 Hall Key</b><span>Win or Lose</span>';
const bossRiskTip=(k,B)=>{const l=lines(k);return HK.tipHtml({name:RISK[k].n,sub:B.kind==='call'?'Boss Risk':'Hall Risk'},wide({careful:'The party retreats early. No hero can die.',steady:'The party fights longer before retreating. No hero can die.',bold:'The party fights to the end. A hero can die.'}[k])+HK.rule+(l?HK.tr('Retreats Below',l[0]+'% HP')+HK.tr('Tank Retreats Below',l[1]+'% HP')+HK.tr('Death Risk','No Death Risk'):lossRows().slice(0,2).map(([a,v])=>HK.tr(a,v)).join('')+HK.tr('Blessings',blessedN()+'/'+SC().heroes.length))+HK.rule+wide(`Applies only against ${B.said}. Hunting Risk is separate.`,250))};
function bossFoot(B){const f=$('foot'),id=pick.id,r=roomRisk[id],why=blocked(B);f.innerHTML='';f.appendChild(HK.sec(B.kind==='call'?'Boss Risk':'Hall Risk'));
 const r3=el('div','rk3');for(const k in RISK){const q=RISK[k],l=lines(k),rb=HK.btn(`<b>${q.n}</b><span>${l?'Retreat at '+l[0]+'% HP':'Fight to the End'}</span><span class="${q.death?'die':''}">${q.word}</span>`,{sel:k===r,on:()=>{roomRisk[id]=k;asking=false;page()}});HK.hover(rb,()=>bossRiskTip(k,B));r3.appendChild(rb)}f.appendChild(r3);
 if(RISK[r].death){const p=penalty();p.classList.add('b3');p.children[2].remove();f.appendChild(p)}
 const acts=el('div');acts.id='acts';f.appendChild(acts);const verb=B.kind==='call'?'Call Out '+B.said:'Open '+B.hall,ws=bossWarnings(B),hot=ws.some(w=>w.hot),lost=ws.some(w=>w.hot&&w.t!=='Unblessed'),go=()=>{asking=false;page();toast(B.kind==='call'?`${B.said[0].toUpperCase()+B.said.slice(1)} answers. The party is on its way.`:'The hall is open. The party is on its way.')};
 if(asking&&!why){acts.classList.add('ask');const what=B.kind==='call'?(RISK[r].death&&lost?'Defeat is likely. A hero can die.':`Call out ${B.said}${RISK[r].death?' on Bold':''}? `+(RISK[r].death?'A hero can die.':'Defeat is likely.')):`Open ${B.hall}? This uses 1 Hall Key, win or lose.`+(!SAY().left?' No loot remains today.':RISK[r].death?' A hero can die.':'');
  acts.append(el('p',null,what));const y=HK.btn(verb,{on:go}),n=HK.btn('Cancel',{on:()=>{asking=false;page()}});y.classList.add('big');n.classList.add('big');acts.append(y,n);return}
 const main=HK.btn(verb,{off:!!why,on:why?null:()=>{if(B.kind==='hall'||RISK[r].death||hot){asking=true;page()}else go()}});main.classList.add('big');
 const c=el('div',why?'why':'',why||costOf(B));c.id='cost';acts.append(main,c)}

/* ── review ── */
function setTold(k){told=k;asking=false;const s=SCEN[pick.id]?pick.id:'millrace_sewer',S0=SCEN[s];S0.base=S0.base||S0.heroes.map(h=>h.lv);S0.heroes.forEach((h,i)=>h.lv=(SAY().under&&SAY().under[s]||S0.base)[i]);S0.now=SAY().out?{id:s,depth:7,start:5,risk:'steady',mins:48,xp:41200,gp:5300}:null;delete TOLD.warn.fed;delete FULL[s]}
const huntScene=scene;
scene=function(k){setTold.on=k;huntScene(k)};
function setBoss(k){asking=false;scen=k;pick=gById(k);setTold(told);tab='prep';side='boss';scene(k)}
revSync=function(){const on=(k,v)=>document.querySelectorAll(`#bar [data-${k}]`).forEach(b=>b.classList.toggle('on',b.dataset[k]===v));on('b',bossSide()?pick.id:'');on('s',told);
 const B=bossHere();document.querySelectorAll('#bar [data-s=claimed]').forEach(b=>b.disabled=!B||B.kind!=='hall')};
document.querySelectorAll('#bar [data-b]').forEach(b=>b.onclick=()=>{if(told==='claimed'&&b.dataset.b!=='krells_hold')told='ready';setBoss(b.dataset.b)});
document.querySelectorAll('#bar [data-s]').forEach(b=>b.onclick=()=>{setTold(b.dataset.s);tab='prep';side='boss';build();revSync()});
/* the page opens on the Rat King, or where its address says: #boss=krells_hold&state=locked&size=1366x768 */
if(TOLD[Q.state])told=Q.state;Q.scene=BOSSES[Q.boss]&&Q.boss[0]!=='_'?Q.boss:'millrace_sewer';Q.tab=Q.tab||'prep';if(RISK[Q.brisk])roomRisk[Q.scene]=Q.brisk;scen=Q.scene;pick=gById(Q.scene);setTold(told);if(Q.ask)asking=true;
/* on a slow line the Hunts window can finish opening before this file arrives: open the boss's page over it */
if(document.body.dataset.ready==='1'){tab=Q.tab;scene(Q.scene);revSync()}
