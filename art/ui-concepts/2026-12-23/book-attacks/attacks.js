/* ════ ATTACKS AND THEIR COUNTERS ════ a creature's page in the approved Book, with one section added under its facts.
   Names, effects, answers, Risks and kill numbers belong to the list "Boss and monster attacks to figure out" (2026-12-23, awaiting the owner).
   Simulated: wins on each Risk, kills. Live: one win a Risk for a boss, the kill count for the rest; an answer is the account's, kills are the hero's.
   Nothing else moves: Mastery, its four medals, their rewards and the Slayer title stay where they were approved. */
const RISKS=['Careful','Steady','Bold'];
/* [attack, what it does, ability, weapon type, icon]; a boss teaches them in the order of RISKS. `kills` is what a regular creature asks */
const ATTACKS={
 rat_king:{a:[['Drain Ambush','Cannot be hit, then bites from behind','Hunter\u2019s Mark','Bow','hunters_mark'],['Sewer Fever','Poisons the whole party','Clear Spring','Staff','clear_spring'],['Tail Lash','Heavy damage to one hero','Stand Fast','Sword and Shield','stand_fast']]},
 rook_poacher:{a:[['Moss Dressing','Restores Health','Rend','Axe','rend'],['Dipped Arrows','Poisons the whole party','Clear Spring','Staff','clear_spring'],['The Whistle','Heavy damage to the whole party','Siege Bolt','Crossbow','siege_bolt']]},
 chief_coppercap:{a:[['Slag Crust','Reduces damage taken','Crack Plate','Hammer','crack_plate'],['Polished Cauldron','Reflects Ice damage','Fireball','Wand','fireball'],['Slag Pour','Heavy damage to the whole party','Siege Bolt','Crossbow','siege_bolt']]},
 captain_hask:{a:[['Behind the File','Cannot be hit, then strikes the back row','Hunter\u2019s Mark','Bow','hunters_mark'],['Hask\u2019s Price','Curses the whole party','Clear Spring','Staff','clear_spring'],['Officer\u2019s Cut','Heavy damage to one hero in the back row','Parry','Sword','parry']]},
 smolder:{a:[['White Heat','Reflects Fire damage','Frost Lance','Wand','frost_lance'],['Turf Slam','Heavy damage to one hero','Stand Fast','Sword and Shield','stand_fast'],['Drawn Breath','Heavy damage to the whole party','Siege Bolt','Crossbow','siege_bolt']]},
 culvert_bat:{kills:1000,a:[['Roost','Cannot be hit, then bites from behind','Hunter\u2019s Mark','Bow','hunters_mark']]},
 drain_rat:{kills:1000,a:[['Feed','Restores Health','Rend','Axe','rend']]},
 sump_slime:{kills:1000,a:[['Thick Skin','Reduces damage taken','Crack Plate','Hammer','crack_plate']]},
 kobold_tosher:{kills:1000,a:[['Hook Swing','Heavy damage to one hero','Stand Fast','Sword and Shield','stand_fast']]},
 cistern_spider:{kills:200,a:[['Venom','Poisons the whole party','Clear Spring','Staff','clear_spring']]}};
const A={wins:new Set((Q.wins??'Careful').split(',').filter(r=>RISKS.includes(r))),kills:Q.kills!=null?+Q.kills:140};
if(!Q.scene)V.scene='adv';Q.pick=Q.pick||'rat_king';Q.rev='0';
/* the two creatures under review keep the panel's records; every other page keeps the Book prototype's */
killsOf=(was=>id=>id==='rat_king'?[0,4,19,312][A.wins.size]:id==='cistern_spider'?A.kills:was(id))(killsOf);
const learned=(id,i)=>ATTACKS[id].kills?killsOf(id)>=ATTACKS[id].kills:A.wins.has(RISKS[i]);
const shared=t=>`<div style="color:#b4ad9d;white-space:normal">${t} all heroes on the account.</div>`;
function attackTip(id,i){const m=ATTACKS[id],[,,ab,wp,ic]=m.a[i];
 if(learned(id,i))return HK.tipHtml({icon:ABIL+ic+'.png',px:1,name:ab,sub:wp+' Ability'},HK.tr('Counters',m.a[i][0])+HK.rule+shared('Learned by'));
 return HK.tipHtml({name:'Not Yet Learned',sub:'Counters '+m.a[i][0]},(m.kills?HK.tr('Kills Required',fmt(m.kills))+HK.tr('Kills Remaining',fmt(m.kills-killsOf(id))):HK.tr('Boss',C[id].n)+HK.tr('Risk',RISKS[i])+HK.tr('Victories Required',1))+HK.rule+shared('Unlocks for'))}
function attacks(id){const m=ATTACKS[id],n=m.a.filter((_,i)=>learned(id,i)).length,one=m.a.length===1,box=el('div','two atk'),k=killsOf(id);
 box.append(h2(one?'Attack':'Attacks'),h2('Countered By',one?'':`<span class="ex">${n}</span>/${m.a.length} Learned`));
 m.a.forEach(([name,does,ab,wp,ic],i)=>{const on=learned(id,i),last=i===m.a.length-1?' last':'',p=el('div','ip no'),q=el('div','an'+(on?'':' un')+last);
  if(on){const g=el('img');g.src=ABIL+ic+'.png';g.alt='';p.append(g)}else p.append(el('span','q','?'));
  q.append(p,el('div',null,on?`<b>${ab}</b><small>${wp}</small>`:m.kills?`<div class="kn"><b>Not Yet Learned</b><span><span class="ex">${fmt(k)}</span> / ${fmt(m.kills)} Kills</span></div><div class="kb"><i style="width:${Math.min(100,k/m.kills*100)}%"></i></div>`:`<b>Not Yet Learned</b><small>Requires Victory on ${RISKS[i]}</small>`));
  HK.hover(q,()=>attackTip(id,i));box.append(el('div','ak'+last,`<b>${name}</b><small>${does}</small>`),q)});return box}
/* the title a Slayer rank earned, in the place the built page gives it (today's game behind the new look) */
function slayerRow(id){const r=el('div','claim');r.append(el('b',null,C[id].n+' Slayer'),el('i'),A.worn===id?el('b',null,'Equipped'):HK.btn('Equip',{on:()=>{A.worn=id;render()}}));return[h2('Slayer Title'),r]}
pageCreature=(was=>(L,R,W,H)=>{was(L,R,W,H);const id=V.pick.bestiary,facts=R.querySelector('.two'),sh=$('stage').classList.contains('short');
 if(rankOf(id)>2){const h=[...(sh?facts.firstChild:L).querySelectorAll('.h2')].find(n=>n.textContent.startsWith('Hero Title')),rows=slayerRow(id);h?h.before(...rows):(sh?facts.firstChild:L).append(...rows);
  const over=L.scrollHeight-L.clientHeight,j=L.querySelector('.jr');if(over>1){const q=Math.max((picture(id).height+7)*2,(j.offsetHeight-over-2)&~1);if(q<j.offsetHeight)j.replaceWith(journal(id,W&~1,q))}}   // the drawing gives up the room, as it does for a Hero Title
 if(ATTACKS[id]){for(const r of facts.querySelectorAll('.rw'))if(/^Abilit/.test(r.textContent))r.remove();facts.after(attacks(id))}   // the section says what the one-word Ability row said
 const old=R.querySelector('.trk');if(old)old.remove();const z=R.lastElementChild,free=R.clientHeight-(z.offsetTop+z.offsetHeight);
 if(free>74){const t=tracks(id,R.clientWidth-60,60);t.style.top=z.offsetTop+z.offsetHeight+Math.min(34,(free-60)>>1)+'px';R.append(t)}
 else if(free<0&&R.clientHeight-R.querySelector('.stu').offsetTop<90){let end=0;for(const n of R.querySelectorAll('.lr,.an,.rw,.rack,.stu>div')){const b=n.getBoundingClientRect().bottom-R.getBoundingClientRect().top;if(b<=R.clientHeight&&b>end)end=b}   // the page ends on a whole row, or on enough of a study to be read as one, as the built one does
  if(end)R.style.height=Math.ceil(end)+1+'px'}
})(pageCreature);
/* the index ends on a whole row until it is scrolled; every page starts from its full height */
render=(was=>f=>{const x=$('ix');for(const n of[x,$('pr')])if(n)n.style.height=n.dataset.h=n.dataset.h||n.style.height;was(f);if(!x)return;const top=x.getBoundingClientRect().top;let end=0;for(const n of x.children){const b=n.getBoundingClientRect().bottom-top;if(b<=x.clientHeight&&b>end)end=b}
 if(end&&x.scrollHeight-x.scrollTop>x.clientHeight+1){x.style.height=Math.ceil(end)+'px';x.onwheel=()=>{x.style.height=x.dataset.h;x.onwheel=null}}})(render);
/* ── the review panel ── */
document.title='Bestiary: Attacks and What Stops Them';
$('bar').innerHTML=`<span>Page</span><div class="a" data-a="page"><button data-v="rat_king">Boss</button><button data-v="cistern_spider">Regular Monster</button></div>
 <span>Boss Beaten On</span><div class="a" data-a="wins">${RISKS.map(r=>`<button data-v="${r}">${r}</button>`).join('')}</div>
 <span>Monster Kills</span><div class="a" data-a="kills"><button data-v="0">0</button><button data-v="140">140</button><button data-v="200">200</button><button data-v="21340">21,340</button></div>
 <span>Size</span><div data-g="size"><button data-v="fit">Fit</button><button data-v="1366x768">1366 × 768</button><button data-v="1920x1080">1920 × 1080</button></div>`;
$('revT').textContent='Notes';
$('src').innerHTML='<b>Prototype only.</b> The attacks, their counters and how each is learned are proposed. Wins, kills and finds are examples. Combat numbers, drops and chances are the game\u2019s.';
$('bar').addEventListener('click',e=>{const b=e.target.closest('button'),g=b&&b.parentNode.dataset.a;if(!g)return;e.stopPropagation();const v=b.dataset.v;
 if(g==='page'){goTo('bestiary',v);return}if(g==='wins')A.wins.has(v)?A.wins.delete(v):A.wins.add(v);else A.kills=+v;const want=g==='wins'?'rat_king':'cistern_spider';
 if(V.sec!=='bestiary'||(g==='kills'?V.pick.bestiary!==want:!ATTACKS[V.pick.bestiary]||ATTACKS[V.pick.bestiary].kills))goTo('bestiary',want);else{render();rev()}},true);
rev=(was=>()=>{was();const on=V.sec==='bestiary'?V.pick.bestiary:'';document.querySelectorAll('#bar [data-a] button').forEach(b=>{const g=b.parentNode.dataset.a,v=b.dataset.v;b.classList.toggle('on',g==='page'?v===on:g==='wins'?A.wins.has(v):A.kills===+v)})})(rev);
