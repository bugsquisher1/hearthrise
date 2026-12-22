/* The refined Hunts window. Loaded after depth.js, guide.js and shared.js. See index.html for what is real and what is a stand-in. */
const $=id=>document.getElementById(id);
const PIC=p=>(window.HK_PACK&&HK_PACK[ROOT+p])||ROOT+p;
const partyWords=()=>{const l=SC().heroes.map(h=>h.lv),a=Math.min(...l),b=Math.max(...l);return (l.length===1?'one hero at ':'your party of '+l.length+' at ')+(a===b?'Level '+a:'Levels '+a+'–'+b)};
const IC=p=>PIC('assets/icons-bundle/'+p+'.png');
const Q=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const REGIONS={gh:{name:'Greenhaven',map:'greenhaven'},bm:{name:'The Barrow March',map:'barrow_march'},mh:{name:'The Morrow Hills',map:'morrow_hills'}};
/* the grounds, as the game's own data has them (hunts-data.js) */
const G=Object.keys(HUNTS).filter(k=>k[0]!=='_').map(id=>{const h=HUNTS[id];return {id,n:h.name,rg:Object.keys(REGIONS).find(k=>REGIONS[k].map===h.region),b:h.band,about:h.about,h}});
const HOW={common:'Common',uncommon:'Uncommon',rare:'Rare',boss:'Boss'};
const CREATURE=new Map();for(const g of G)for(const c of g.h.cr)CREATURE.set(c[0],c);
const FEAT=Object.fromEntries(G.map(g=>[g.id,()=>sheet(g.h.cr[0][4])]));
STRATUM.charwood=THEMEOF.charwood='ash';
const SHEETS={};
/* ── the sample party: everything here stands in for what the server holds ── */
/* supplies: own [id, name, carried, used an hour in the last hunt]; store [id, name, gold each, used an hour]; spare [id, name, carried, slot] */
const OW=(id,name,n,rate)=>({id,name,n,rate,art:'pixel/items/'+id}),ST=(id,name,gp,rate)=>({id,name,gp,rate,art:'pixel/supplies/'+id});
const PEOPLE=[['aldric','Aldric','outfit_berserker',0],['brannoc','Brannoc','outfit_knight',1],['maela','Maela','outfit_dawnward',2],['tamsin','Tamsin','outfit_sweeps_coat',3]];
const crew=(lv,kit,st,bl,sup)=>PEOPLE.map(([k,n,sh,way],i)=>({k,n,sheet:sh,way,lv:lv[i],kit:kit[i],st:st[i],blessed:bl[i],...sup[i]}));
const SCEN={
 early:{gold:2140,reserve:300,last:{id:'mill_cellar',mins:48},pick:'millrace_sewer',
  heroes:crew([7,7,6,7],[8,8,7,8],[580,580,495,580],[1,1,1,0],[
   {food:[OW('cooked_shrimp','Cooked Shrimp',143,38),ST('salted_shrimp','Salted Shrimp',3,51)],drink:[],spare:[['cooked_trout','Cooked Trout',60,'food']]},
   {food:[OW('cooked_shrimp','Cooked Shrimp',120,46),ST('salted_shrimp','Salted Shrimp',3,61)],drink:[]},
   {food:[OW('cooked_shrimp','Cooked Shrimp',160,14),ST('salted_shrimp','Salted Shrimp',3,19)],drink:[OW('carrot_juice','Carrot Juice',52,24),ST('thin_carrot_juice','Thin Carrot Juice',10,32)]},
   {food:[OW('cooked_shrimp','Cooked Shrimp',140,17),ST('salted_shrimp','Salted Shrimp',3,23)],drink:[],ammo:[OW('iron_arrows','Iron Arrows',600,640)]}])},
 adv:{gold:48200,reserve:300,last:{id:'mosslight_glade',mins:341},pick:'mosslight_glade',
  heroes:crew([28,29,27,28],[29,30,28,29],[550,550,410,550],[1,1,1,0],[
   {food:[OW('cooked_trout','Cooked Trout',210,31),ST('salted_trout','Salted Trout',8,44)],drink:[ST('thin_carrot_juice','Thin Carrot Juice',10,6)],ammo:[OW('chalked_fire_rune','Chalked Fire Rune',1400,150)],spare:[['cooked_shark','Cooked Shark',400,'food']]},
   {food:[OW('cooked_trout','Cooked Trout',180,42),ST('salted_trout','Salted Trout',8,59)],drink:[]},
   {food:[OW('cooked_trout','Cooked Trout',240,12),ST('salted_trout','Salted Trout',8,17)],drink:[OW('goldenroot_tea','Goldenroot Tea',96,18),ST('thin_goldenroot_tea','Thin Goldenroot Tea',78,24)]},
   {food:[OW('cooked_trout','Cooked Trout',200,16),ST('salted_trout','Salted Trout',8,22)],drink:[],ammo:[OW('steel_arrows','Steel Arrows',4200,690),ST('plain_steel_arrows','Plain Steel Arrows',1,690)]}])}};
/* the same party out hunting, its records and its hunt so far */
/* a late party for the Morrow Hills */
SCEN.end={gold:1840000,reserve:300,last:{id:'charwood',mins:402},pick:'charwood',heroes:SCEN.adv.heroes.map((h,j)=>({...h,lv:[142,143,141,142][j],kit:[142,143,141,142][j],spare:[],food:[OW('cooked_shark','Cooked Shark',[620,540,700,650][j],[46,60,18,22][j])],drink:h.drink.filter(x=>x.n!=null)}))};
SCEN.hunt={...SCEN.adv,pick:'bellstone_cut',heroes:SCEN.adv.heroes.map(h=>({...h})),now:{id:'mosslight_glade',depth:14,start:10,risk:'steady',mins:112,xp:63400,gp:7900}};
const REC={early:{mill_cellar:{last:4,deep:5,avg:3,xp:0,gp:0}},adv:{
 mosslight_glade:{last:14,deep:18,avg:14,xp:71200,gp:9100,risk:'steady',log:[['steady',192,14,15,64100,8300],['steady',341,16,17,71200,9100],['bold',154,8,18,66900,7600],['careful',480,11,12,52300,8700],['steady',6,9,9,0,0]]},
 wickstead:{last:18,deep:20,avg:17,xp:58600,gp:12400,risk:'steady'},millrace_sewer:{last:20,deep:20,avg:18,xp:47300,gp:11200,risk:'bold'}},end:{charwood:{last:11,deep:13,avg:10,xp:612000,gp:41200,risk:'steady'}}};
REC.early.mill_cellar.xp=88400;REC.early.mill_cellar.gp=6100;REC.early.mill_cellar.risk='steady';REC.hunt=REC.adv;
/* the same party once it has held Depth 20 in the Glade */
SCEN.d20={...SCEN.adv,heroes:SCEN.adv.heroes.map(h=>({...h}))};REC.d20={...REC.adv,mosslight_glade:{...REC.adv.mosslight_glade,last:20,deep:20}};
/* lifetime kills an account, by creature */
const KILLS={early:{rat:1240,slime:890,hive_wasp:310,drain_rat:0},adv:{rat:2610,slime:1904,hive_wasp:733,drain_rat:9120,culvert_bat:4460,sump_slime:5230,kobold_tosher:2870,cistern_spider:610,gray_wolf:6420,gray_whelp:5110,briarcoat_wolf:2740,dire_gray:905,granary_rat:3320,barn_wasp:2210,orchard_boar:2050,barn_spider:1180,carrion_crow:6420,walking_vine:3010,glade_poacher:2760,brook_bear:640,goblin_sluicer:88,rook_poacher:0}};
KILLS.hunt={...KILLS.adv};KILLS.d20=KILLS.adv;KILLS.end={...KILLS.adv,soot_devil:3120,dead_collier:1840,reek:212,char_oak:160,smolder:0};
/* what this account has had from each ground (the server keeps no such list yet) */
const HAD={early:['bones','rat_tail','slime_gel'],adv:['bones','raw_bear_meat','bear_pelt','crow_feather','iron_belt','studded_belt','adept_belt','iron_platelegs','adept_boots','iron_boots','bramble_blade','goblin_ear','oak_logs','vine_cutting']};HAD.hunt=HAD.d20=HAD.end=HAD.adv;
const RISK={careful:{n:'Careful',hp:'Retreat early',word:'No Deaths',death:false},steady:{n:'Steady',hp:'Balanced progression',word:'No Deaths',death:false},bold:{n:'Bold',hp:'Push deeper',word:'Death Possible',death:true}};
const wide=(t,w)=>`<div style="white-space:normal;max-width:${w||290}px;padding-top:4px">${t}</div>`;
const blessedN=()=>SC().heroes.filter(h=>h.blessed).length;
const lossRows=()=>{const hs=SC().heroes,n=blessedN(),xp=n===hs.length?'Up to 3% of total XP':n?'Up to 3% or 6% of total XP':'Up to 6% of total XP',sk=n===hs.length?'3% of level progress':n?'3% or 6% of level progress':'6% of level progress';return [['XP Lost on Death',xp],['Skill Progress Lost on Death',sk],['Depths Lost on Death','Up to '+pick.h.fall+', never below Depth 1']]};
const riskTip=k=>{const l=LINES[k];return HK.tipHtml({name:RISK[k].n,sub:'Hunting Risk'},
 wide({careful:'The party retreats early. No hero can die.',steady:'Balances progression and safety. No hero can die.',bold:'The party pushes deepest, and a strong hit can kill a hero before the retreat.'}[k])+HK.rule
 +HK.tr('Retreats Below',l.ret+'% HP')+HK.tr('Tank Retreats Below',l.retT+'% HP')+HK.tr('Advances Above',l.adv+'% HP')+HK.tr('Tank Advances Above',l.advT+'% HP')+HK.rule
 +(k==='bold'?lossRows().map(([a,b])=>HK.tr(a,b)).join('')+HK.tr('Blessings',blessedN()+'/'+SC().heroes.length)+wide('After a death, the rest of the hunt uses Steady.'):HK.tr('Death Risk','No Death Risk')))};
/* what a death on Bold costs, under the Risk buttons on every tab the moment Bold is picked */
function penalty(){const n=blessedN(),t=SC().heroes.length,pc=n===t?'3%':'6%',q=el('div','dpen num',[['Up to '+pc,'Total XP Lost'],['Up to '+pc,'Skill Progress Lost'],['Up to '+pick.h.fall,'Depths Lost'],[n+'/'+t,'Blessings']].map(([v,l],i)=>`<div class="${i<3?'die':n<t?'warn':'ok'}"><b>${v}</b><span>${l}</span></div>`).join(''));
 HK.hover(q,()=>HK.tipHtml({name:'Death Penalty',sub:'Each hero who dies on Bold'},lossRows().map(([a,b])=>HK.tr(a,b)).join('')+HK.tr('Blessings',n+'/'+t)+HK.rule+wide('A Blessing halves both losses for its hero, and the death uses it up. One death never takes more than 7.5 hours of hunting XP. A hero can lose a Level.')));return q}
/* ── state ── */
let scen='early',region='gh',pick=null,risk='steady',tab='overview',nextHunt=null,foldOut=true,psize=4,recMode='full',cmpOpen=false,lootTab='seals',lootD=0,W=null,toastT=0;
const FULL={};
const SC=()=>{const s=SCEN[scen];FULL[scen]=FULL[scen]||s.heroes;if(s.heroes.length!==psize)s.heroes=FULL[scen].slice(0,psize);return s};
const NOW=()=>SC().now||null;
const gById=id=>G.find(g=>g.id===id);
const rec=g=>(REC[scen]||{})[g.id]||null;
const kills=id=>(KILLS[scen]||{})[id]||0;
const partyMin=()=>Math.min(...SC().heroes.map(h=>h.lv));
function fitOf(g,lv){lv=lv==null?partyMin():lv;return lv<g.b[0]?'above':lv>g.b[1]?'out':'in'}
const FITW={in:'In Range',above:'Above Your Level',out:'Outgrown'};
/* one ground for the whole world: the deepest one the whole party is in range of */
function recommended(){return G.filter(g=>SC().heroes.every(h=>fitOf(g,h.lv)==='in')).sort((a,b)=>b.b[0]-a.b[0])[0]||null}
const startOf=g=>{const r=rec(g);return r?DEPTH_DATA[g.id].from[r.last-1]:1};
/* the server's own estimate for a party of four starting here at Depth 1 (its gold_estimate), shown only when the review switch asks for it */
const dur=m=>{m=Math.floor(m);const h=Math.floor(m/60);return h?h+'h '+String(m%60).padStart(2,'0')+'m':m+'m'};
const odds=p=>p<=0?'–':p>=.01?(p*100>=10?Math.round(p*100):(p*100).toFixed(1).replace(/\.0$/,''))+'%':'1 in '+fmt(Math.round(1/p));
const ini=()=>$('stage').classList;
/* ── the window ── */
/* the map itself is ../../2026-12-22/map/world-map.js, drawn by the map thread: it keeps its own pins, panning and zoom */
const hunted=id=>{const g=gById(id);return !!g&&!!(rec(g)||NOW()&&NOW().id===id)};
const mapState=()=>({region:REGIONS[region].map,pick:pick&&pick.id,next:nextHunt&&nextHunt.id,fit:id=>fitOf(gById(id)),name:id=>gById(id).n,show:id=>!!gById(id),seen:hunted,crowned:id=>reached(gById(id)),
 tip:id=>{const g=gById(id);return HK.tipHtml({name:g.n,sub:'Level '+g.b[0]+'–'+g.b[1]+' · '+FITW[fitOf(g)]},hunted(id)?'':HK.tr('Not Yet Hunted','')+wide(`<i>${g.about}</i>`,240))},onPick:id=>setPick(gById(id))});
const drawChart=()=>WM.update(mapState());
/* larger screens carry larger type: every size the window uses, up one step at 1920 and three at 2560 */
let scaled=false;function scaleText(){if(scaled)return;scaled=true;const out=[];for(const s of document.styleSheets){let R;try{R=s.cssRules}catch(e){continue}for(const r of R||[]){const f=r.style&&r.style.fontSize;if(!f||!/px$/.test(f)||/#rev|#guide|\.nar|\.short|\.big |\.gcol|\.gh2|\.grow2|#world/.test(r.selectorText))continue;const l=r.style.lineHeight;
 for(const [k,z] of [['mid',1.13],['big',1.36]])out.push(r.selectorText.split(',').map(q=>`#stage.${k} ${q.trim()}`).join(',')+`{font-size:${Math.round(parseFloat(f)*z*2)/2}px${/px$/.test(l)?';line-height:'+Math.round(parseFloat(l)*z)+'px':''}}`)}}
 const t=el('style');t.textContent=out.join('\n');document.head.appendChild(t)}
function build(){$('tip')&&($('tip').style.display='none');const hud=$('hud');hud.innerHTML='';const st=$('stage'),nar=ini().contains('nar'),sh=ini().contains('short'),big=st.clientWidth>=2300;st.classList.toggle('big',big);const mid=!big&&st.clientWidth>=1800&&st.clientHeight>=960;st.classList.toggle('mid',mid);scaleText();
 const WW=Math.min(st.clientWidth-60,nar?1300:big?2260:mid?1780:1580),HH=Math.min(st.clientHeight-50,sh?700:big?1280:mid?970:860);
 W=HK.window({title:'Hunts',w:WW,h:HH});W.win.id='hunts';W.win.classList.add('shadow');W.win.style.left='50%';W.win.style.top='50%';W.win.style.transform='translate(-50%,-50%)';
 W.body.style.left=W.body.style.right=(W.pad+(nar?-10:4))+'px';W.body.style.top=(W.pad+(nar?-6:4))+'px';W.body.style.bottom=(W.pad+(nar?-10:0))+'px';
 const L=el('div','col'),C=el('div','col'),R=el('div','col');L.id='ledgerc';C.id='mapc';R.id='page';W.body.append(L,C,R);
 const wrap=el('div');wrap.id='chartwrap';const rt=el('div');rt.id='rtabs';for(const k in REGIONS){const t=el('span','tab'+(k===region?' sel':''),REGIONS[k].name);t.onclick=()=>setRegion(k);rt.appendChild(t)}
 const ch=el('div');ch.id='chart';
 for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]){const t=el('span','tack');t.style[a?'right':'left']='6px';t.style[b?'bottom':'top']='6px';ch.appendChild(t)}
 wrap.append(rt,ch);C.appendChild(wrap);
 const lg=el('div',null,'<span class="seen"><i></i>Hunted</span><span class="unseen"><i></i>Not Yet Hunted</span><span class="above"><i></i>Above Your Level</span><span class="next"><i></i>Next Hunt</span>'+(G.some(g=>g.rg===region&&reached(g))?'<span class="crowned"><i></i>Depth 20</span>':''));lg.id='cleg';C.appendChild(lg);
 const ps=el('div');ps.id='party';C.appendChild(ps);hud.appendChild(W.win);WM.mount(ch,mapState());for(const i of lg.querySelectorAll('i'))i.replaceWith(WM.key(i.parentNode.className));
 ledger();partyStrip();page();guideView();compareView()}
/* the page ends on a whole row: what doesn't fit waits below, and an arrow says so. A grid is cut between its own rows, and a heading never ends the page */
function trim(b){b.style.maxHeight='';document.querySelectorAll('#foot .more').forEach(m=>m.remove());if(b.scrollHeight<=b.clientHeight+1)return;
 const top=b.getBoundingClientRect().top-b.scrollTop,lim=b.clientHeight,rows=[...b.children].flatMap(e=>e.matches('.lgrid,.ptab')?[...e.children]:[e]);let end=0;
 for(const e of rows){const y=e.getBoundingClientRect().bottom-top;if(y>lim+1)break;if(!e.matches('.sec,.secrow,.crh,.lhead,.h'))end=Math.max(end,y)}
 if(end>lim*.6)b.style.maxHeight=Math.ceil(end)+'px';
 const m=el('div','more'),dn=()=>m.classList.toggle('up',b.scrollTop+b.clientHeight>=b.scrollHeight-2);m.onclick=()=>b.scrollTo({top:m.classList.contains('up')?0:b.scrollTop+b.clientHeight-40,behavior:'smooth'});b.onscroll=dn;dn();$('foot').querySelector('.sec').appendChild(m)}
/* ── the ground list: a heading says a group's standing once, so a row is a name, its Levels and the party's own record ── */
function ledger(){const L=$('ledgerc');const keep=$('ledger')?$('ledger').scrollTop:0;L.innerHTML='';const best=recommended(),box=el('div');box.id='ledger';L.appendChild(box);
 const row=(g,cls)=>{const r=rec(g),now=NOW()&&NOW().id===g.id,n=el('div','grow '+(cls||'')+(g===pick?' sel':''));
  const rate=r&&r.xp?`<b>${fmt(r.xp)}</b> XP/h`:'';
  n.innerHTML=`<div class="gn">${g.n}</div><div class="gs">Level ${g.b[0]}–${g.b[1]}${reached(g)?'<i class="d20i"></i>':''}${g.rg!==region?' · '+REGIONS[g.rg].name:''}</div><div class="gx num">${rate}</div>`+(now?'<div class="gt now">Hunting Now</div>':g===nextHunt?'<div class="gt next">Next Hunt</div>':'');
  HK.hover(n,()=>HK.tipHtml({name:g.n,sub:'Level '+g.b[0]+'–'+g.b[1]+' · '+(g===best?'Recommended':FITW[fitOf(g)])},r&&r.xp?HK.tr('Best XP per Hour',fmt(r.xp))+HK.tr('Best Profit per Hour',fmt(r.gp)+' gp')+HK.tr('Last Depth','Depth '+r.last+'/20')+(r.deep&&recMode==='full'?HK.tr('Deepest Reached','Depth '+r.deep+'/20'):''):wide('No hunt recorded here yet.',240)));
  const q=n.querySelector('.d20i');if(q)q.replaceWith(emblem(true,2));
  n.onclick=()=>setPick(g,true);return n};
 const group=(t,gs,cls)=>{if(!gs.length)return;box.appendChild(HK.sec(t));for(const g of gs)box.appendChild(row(g,cls))};
 const here=G.filter(g=>g.rg===region&&g!==best).sort((a,b)=>a.b[0]-b.b[0]),by=f=>here.filter(g=>fitOf(g)===f);
 if(best)group('Recommended',[best],'rec');
 group('In Range',by('in'));
 const outs=by('out').reverse();if(outs.includes(pick))foldOut=false;
 const fold=()=>{if(!outs.length)return;const f=el('div','fold',foldOut?`Show Outgrown Grounds (${outs.length})`:'Hide Outgrown Grounds');f.onclick=()=>{foldOut=!foldOut;ledger()};if(!foldOut){group('Outgrown',outs,'out')}box.appendChild(f)};
 group('Above Your Level',by('above'),'above');fold();box.scrollTop=keep}
function partyStrip(){const p=$('party');p.innerHTML='';/* the list already says how a ground suits the party, so a card speaks only when the heroes differ */const mixed=pick&&new Set(SC().heroes.map(h=>fitOf(pick,h.lv))).size>1;for(const h of SC().heroes){const f=pick?fitOf(pick,h.lv):'in',c=el('div','pc'),fc=el('div','pface');if(SHEETS[h.k])fc.appendChild(bust(SHEETS[h.k]));
  c.append(fc,el('div',null,`<div class="pn">${h.n}</div><div class="pl"><span>Level <b>${h.lv}</b></span></div><div class="pl ps"><span>Stamina</span><b class="num">${dur(h.st)}</b></div>`));if(mixed)c.appendChild(el('div','pf '+f,FITW[f]));p.appendChild(c)}}
/* ── the warning over a ground above the party's Level ── */
/* what the approved gear and skill rule takes from a hero under a ground's lowest Level: 5 Levels short of its starting kit are free, then about 13% each, never past about 5% a Level under */
function short(g,h){const D=DEPTH_DATA[g.id],un=D.entry-h.lv;if(un<=0)return 0;const st=Math.min(un*14,Math.max(0,(D.kit/100-h.kit-5)*40));return Math.round((1-Math.pow(1.0035,-st))*100)}
function warning(g){const D=DEPTH_DATA[g.id],gap=D.entry-partyMin();if(gap<=0)return null;const w=Math.max(...SC().heroes.map(h=>short(g,h))),lv=n=>n+(n===1?' level':' levels'),
  [t,c]=w>=35?['Extremely Dangerous','hot']:w>=10?['Dangerous','hot']:['Above Your Level',''];
 const base=w>=35?`Your party is ${lv(gap)} below the recommended minimum. Expect slower kills and difficulty advancing through Hunting Depths.`
  :w>=10?`Your party is ${lv(gap)} below the recommended minimum. Weaker equipment and skills will slow kills and Depth progress.`
  :`Your party is ${lv(gap)} below the recommended minimum. Its equipment and skills are strong enough to fight at full power here.`;
 const b=el('div','warnbox '+c,`<b>${t}</b><p>${base}</p>`);
 const f=el('div','wf');b.appendChild(f);if(w){const q=el('div','wr',`<span>Damage and Healing</span><b>−${w}%</b>`);HK.hover(q,()=>HK.tipHtml({name:'Damage and Healing',sub:'From equipment and skills'},SC().heroes.map(h=>HK.tr(h.n,'−'+short(g,h)+'%')).join('')));f.appendChild(q)}
 f.appendChild(el('div','wr '+(RISK[risk].death?'die':'ok'),`<span>Death Risk</span><b>${RISK[risk].death?w>=10?'High':'Possible':'No Death Risk'}</b>`));
 return b}
/* ── the ground's page ── */
const TABS=[['overview','Overview'],['creatures','Creatures'],['loot','Loot'],['prep','Preparation']];
function page(){const R=$('page'),old=$('pbody'),y=old&&old.dataset.k===(pick&&pick.id)+tab+lootTab?old.scrollTop:0;R.innerHTML='';const g=pick;if(!g)return;const now=NOW(),here=now&&now.id===g.id;
 R.appendChild(el('div','gh',`<span class="t">${g.n}</span>`));if(reached(g)){const m=el('span','d20h','<span>Depth 20 Reached</span>');m.prepend(emblem(true,ini().contains('big')?3:2));HK.hover(m,()=>HK.tipHtml({name:'Depth 20 Reached',sub:g.n},wide('A permanent mark for reaching the final Depth of this hunting ground. It grants no bonus.',250)));R.lastChild.appendChild(m)}
 const tabs=el('div');tabs.id='ptabs';for(const [k,t] of TABS){const s=el('span','tab'+(k===tab?' sel':''),t+(k==='prep'&&warnings().some(w=>w.hot)?'<i class="mk"></i>':''));s.onclick=()=>{tab=k;page();revSync()};tabs.appendChild(s)}R.appendChild(tabs);
 const b=el('div');b.id='pbody';b.dataset.k=g.id+tab+lootTab;R.appendChild(b);
 ({overview:overviewTab,creatures:creaturesTab,loot:lootTabView,prep:prepTab})[tab](b,g);
 /* the foot: Risk and the hunt's own buttons, on every tab */
 const foot=el('div');foot.id='foot';foot.appendChild(HK.sec('Hunting Risk'));const r3=el('div','rk3');
 for(const k in RISK){const q=RISK[k],rb=HK.btn(`<b>${q.n}</b><span>${q.hp}</span><span class="${q.death?'die':''}">${q.word}</span>`,{sel:k===risk,on:()=>setRisk(k)});HK.hover(rb,()=>riskTip(k));r3.appendChild(rb)}
 foot.appendChild(r3);if(RISK[risk].death)foot.appendChild(penalty());
 const acts=el('div');acts.id='acts';let main;
 if(here){const same=now.risk===risk;main=HK.btn(same?'Hunting Now':'Restart on '+RISK[risk].n,{off:same,on:same?null:()=>setCompare(true)})}
 else if(now)main=HK.btn('Switch Hunting Ground',{sel:cmpOpen,on:()=>setCompare(!cmpOpen)});
 else main=HK.btn('Start Hunt',{on:()=>toast(`The party is entering ${g.n} on ${RISK[risk].n}.`)});
 main.classList.add('big');
 const next=HK.btn(g===nextHunt?'Next Hunt ✓':'Set as Next Hunt',{sel:g===nextHunt,on:()=>{nextHunt=g===nextHunt?null:g;ledger();page();drawChart()}});if(!here)acts.append(main,next);else acts.append(main);
 foot.append(acts);R.appendChild(foot);trim(b);b.scrollTop=y;const im=[...b.querySelectorAll('img')].filter(i=>!i.complete);if(im.length)Promise.all(im.map(i=>new Promise(k=>i.onload=i.onerror=k))).then(()=>{if(b.isConnected&&!b.scrollTop)trim(b)})}
function toast(t){let n=$('toast');if(n)n.remove();n=el('div','hk-panel',t);n.id='toast';$('hud').appendChild(n);clearTimeout(toastT);toastT=setTimeout(()=>n.remove(),2800)}
/* ── Overview ── */
function overviewTab(b,g){const now=NOW(),r=rec(g);
 if(now&&now.id!==g.id){const n=gById(now.id),s=el('div','nowbar',`<span>Current Hunt</span><b>${n.n}</b><span class="num">Depth ${now.depth}/20 · ${RISK[now.risk].n} · ${dur(now.mins)}</span>`);s.onclick=()=>setPick(n,true);b.appendChild(s)}
 const w=warning(g);if(w)b.appendChild(w);
 depthSection(b,g);
 const perf=el('div','perf');b.appendChild(HK.sec('Hunting Performance'));
 const cell=(l,v,s,c)=>perf.appendChild(el('div',c||'',`<span>${l}</span><b class="num">${v}</b><small>${s}</small>`));
 if(r&&r.xp){cell('Best XP per Hour',fmt(r.xp),r.risk?'Recorded on '+RISK[r.risk].n:'Recorded');cell('Best Profit per Hour',fmt(r.gp)+' gp','After supplies','gold')}
 else{perf.classList.add('none');perf.innerHTML='<span>No Record Yet</span><small>Recorded per hero after a hunt of 10 minutes or longer.</small>'}
 b.appendChild(perf);
 b.appendChild(el('div','note lore',g.about))}
/* ── Creatures ── */
const LADDER=[['Quarry',2500,'1.00'],['Stalker',5000,'1.01'],['Slayer',10000,'1.02'],['Nemesis',20000,'1.03']];
const mastery=k=>{let i=-1;LADDER.forEach((l,n)=>{if(k>=l[1])i=n});const nx=LADDER[i+1]||null,lo=i<0?0:LADDER[i][1];return {i,name:i<0?'Unranked':LADDER[i][0],nx,left:nx?nx[1]-k:0,fr:nx?(k-lo)/(nx[1]-lo):1}};
const spriteOf=(id,path)=>SHEETS['c:'+id]?Promise.resolve(SHEETS['c:'+id]):path?sheet(path).then(s=>SHEETS['c:'+id]=s):Promise.reject();
function creaturesTab(b,g){const h=g.h,n=SC().heroes.length,d=startOf(g),met=h.cr.filter(c=>kills(c[0])).length;
 b.appendChild(HK.sec('Spawns'));const sp=el('div','trio num',`<div><b>${h.packs}</b><span>Monster Packs</span></div><div><b>${h.pull[n][d-1]}</b><span>Creatures per Pack</span></div><div><b>${h.respawn}s</b><span>Respawn Time</span></div>`);
 HK.hover(sp,()=>HK.tipHtml({name:'Spawns',sub:n===1?'One hero':'Party of '+n},HK.tr('Creatures per Pack, Depth 1',h.pull[n][0])+HK.tr('Creatures per Pack, Depth 20',h.pull[n][19])+HK.tr('Respawn Time',h.respawn+'s')+wide('Packs grow with the number of heroes and with Hunting Depth.',240)));b.appendChild(sp);
 const hd=el('div','secrow');hd.append(HK.sec('Creatures'),el('span','cnt num',`${met}/${h.cr.length} Discovered`));b.appendChild(hd);
 for(const [id,name,lv,how,path] of h.cr){const k=kills(id),m=mastery(k),r=el('div','cr2'+(k?'':' und')+(how==='boss'?' boss':'')),w=el('div','well');r.appendChild(w);
  spriteOf(id,path).then(sh=>{if(!w.isConnected)return;const s=cutSprite(sh),z=Math.max(s.width,s.height)<=38?2:1;s.style.width=s.width*z+'px';s.style.height=s.height*z+'px';w.appendChild(s)}).catch(()=>{const i=el('span','q','?');w.appendChild(i)});
  const mid=el('div','cm2',`<div class="cn">${name}</div><div class="cs">Level ${lv} · <span class="h-${how}">${HOW[how]}</span></div>`);
  if(k&&recMode==='now')mid.append(el('div','ck','<span>Discovered</span>'));
  else if(k){mid.append(el('div','ck num',`<span>${fmt(k)} Kills · <b>${m.name}</b></span><span>${m.nx?fmt(m.left)+' until '+m.nx[0]:'Mastered'}</span>`));const pb=el('div','mbar');pb.innerHTML=`<i style="width:${Math.round(m.fr*100)}%"></i>`;mid.appendChild(pb)}
  else mid.append(el('div','ck','<span>Undiscovered</span>'));
  const bk=HK.btn('Bestiary',{on:e=>{e&&e.stopPropagation&&e.stopPropagation();toast(`Opens the ${name} entry in the Bestiary.`)}});bk.classList.add('sm');r.append(mid,bk);
  HK.hover(w,()=>HK.tipHtml({name,sub:'Level '+lv+' · '+HOW[how]},k&&recMode==='now'?'':k?LADDER.map(([a,q,x])=>HK.tr((k>=q?'✓ ':'')+a,fmt(q)+' Kills'+(x!=='1.00'?' · Drops ×'+x:''))).join('')+wide('Kills count for every hero on the account.',240):wide('Defeat one to discover it.',240)));b.appendChild(r)}}
/* ── Loot ── */
const gmul=(g,d)=>g.h.drop[SC().heroes.length][d-1]/1000;
const land=w=>{const hs=SC().heroes;return hs.reduce((t,h)=>t+w[h.way],0)/hs.length};
const pAt=(g,x,d,w)=>Math.min(.95,x*gmul(g,d))*(w?land(w):1);
const sealP=(g,d)=>{const s=g.h.seal;return s.p*s.pm[d-1]/1000*s.share[SC().heroes.length][d-1]};
const lootDepth=g=>lootD||startOf(g);
const SLOTW={weapon:'Weapon',shield:'Off-Hand',body:'Body',pants:'Legs',helmet:'Helmet',boots:'Boots',gloves:'Gloves',belt:'Belt',cape:'Cape',necklace:'Necklace',ring:'Ring',earrings:'Earrings'};
const RN=['','I','II','III'];
function ranksAt(g,d){const o=g.h.seal.ranks.filter(r=>d>=r[1]).map(r=>r[0]);const t=o[o.length-1];return t>1?[[t-1,100-g.h.seal.top],[t,g.h.seal.top]]:[[1,100]]}
function had(id){return (HAD[scen]||[]).includes(id)}
function lootHead(b,g){const d=lootDepth(g),W0=Math.floor((b.clientWidth-4)/2)*2,box=el('div','lhead');
 const t=el('div','lt',`<span>Drop Chances at</span><b class="num">Depth ${d}/20</b><span>${lootD&&lootD!==startOf(g)?'Preview':'Starting Depth'}</span>`);box.appendChild(t);
 const bar=depthBarLive(W0,{start:startOf(g),deep:0,last:0,sel:d,pick:n=>{lootD=n;page()},over:h=>{t.querySelector('b').textContent='Depth '+(h||d)+'/20'},tip:n=>HK.tipHtml({name:'Depth '+n+'/20',sub:'Click to preview'},HK.tr('Rare Seal per Kill',odds(sealP(g,n)))+HK.tr('Equipment and Materials',(gmul(g,n)/gmul(g,1)).toFixed(2)+'× Depth 1'))});box.appendChild(bar);
 const s=g.h,cnt=l=>l.length&&(recMode==='full'?l.filter(x=>had(x[0])).length+'/':'')+l.length,tabs=el('div','ltabs2');for(const [k,w,n] of [['seals','Seals',1+(s.sig.length?1:0)],['named','Rare Drops',cnt(s.named)],['gear','Equipment',cnt(s.gear)],['mat','Materials',cnt(s.mat)]]){if(!n)continue;const q=el('span',k===lootTab?'sel':'',w+(k==='seals'?'':` <i class="num">${n}</i>`));q.onclick=()=>{lootTab=k;page()};tabs.appendChild(q)}
 box.appendChild(tabs);b.appendChild(box)}
function lootTabView(b,g){if(lootTab==='named'&&!g.h.named.length)lootTab='seals';lootHead(b,g);({seals:sealView,named:namedView,gear:gearView,mat:matView})[lootTab](b,g)}
function sealArt(r){const c=el('canvas');c.width=40;c.height=48;c.style.cssText='width:80px;height:96px;image-rendering:pixelated';const x=c.getContext('2d');SEAL.draw(x,20,19,16,r);return c}
function sealView(b,g){const d=lootDepth(g),s=g.h.seal,p=sealP(g,d),n=s.slots.length,rk=ranksAt(g,d);
 const top=el('div','sealrow');const a=el('div','sart');a.appendChild(sealArt('rare'));const st=el('div');st.append(el('div','sn rare','Rare Seal'),HK.row('Chance per Kill',odds(p)),HK.row('Dropped By','Any creature here'),HK.row('At Depth 1 and 20',odds(sealP(g,1))+' · '+odds(sealP(g,20)),'sub'));top.append(a,st);
 HK.hover(a,()=>HK.tipHtml({name:'Rare Seal',sub:'Rare',color:'#8fbaea'},wide('One seal holds one piece of Rare equipment. Each hero rolls separately on every kill, and the party’s chance is shown. The chance rises with every kill that drops no seal, then resets.')));b.appendChild(top);
 const hd=el('div','secrow');hd.append(HK.sec('Seal Contents'),el('span','cnt','Decided when the Seal drops'));b.appendChild(hd);
 const pc=v=>HUNTS._pct.rank[v-1];
 b.appendChild(el('div','odd num',`<div><b>${n===1?'100%':'1 in '+n}</b><span>${n===1?'Equipment Slot':'Chance of Each Slot'}</span></div><div><b>1</b><span>Trait</span></div><div><b>${rk.map(([r,q])=>q===100?'Rank '+RN[r]:RN[r]+' '+q+'%').join(' · ')}</b><span>Trait Rank at Depth ${d}</span></div>`));
 for(const [slot,ts] of s.slots){const r=el('div','tr3');r.append(el('span','sl',SLOTW[slot]));const m=el('div');for(const [tn,tip] of ts)m.append(el('div','tl',`<b>${tn}</b><span>${tip.replace('{pct}',rk.map(([r])=>pc(r)).join(' or ')).replace(/ vs /g,' against ').replace('3+','3 or more')}</span>`));r.appendChild(m);b.appendChild(r)}
 const nx=s.ranks.find(r=>r[1]>d);if(nx)b.appendChild(el('div','note',`Trait Rank ${RN[nx[0]]} opens at Depth ${nx[1]}.`));
 if(g.h.sig.length){const h2=el('div','secrow');h2.append(HK.sec('Signature Seals'),el('span','cnt','Same chance at every Depth'));b.appendChild(h2);
  for(const [sn,slot,ic,cr,ch,tip] of g.h.sig){const r=el('div','lr2');r.append(HK.slot({icon:IC(ic),size:44,rarity:'signature',px:1}),el('div',null,`<div class="ln sig">${sn}</div><div class="ls">${SLOTW[slot]} · ${cr}</div>`),el('div','lc num',`<b>${odds(ch)}</b><small>per ${cr}</small>`));HK.hover(r,()=>HK.tipHtml({name:sn,sub:'Signature '+SLOTW[slot],color:'#f4ab72'},wide(tip)));b.appendChild(r)}}}
const canUse=w=>land(w)>0;
function itemTip(g,x,per,w,from){const d=lootDepth(g);return HK.tipHtml({name:x[1],sub:from},HK.tr('Chance at Depth '+d,odds(pAt(g,x[3],d,w))+' '+per)+HK.tr('Chance at Depth 1',odds(pAt(g,x[3],1,w)))+HK.tr('Chance at Depth 20',odds(pAt(g,x[3],20,w)))+(recMode==='full'?HK.rule+HK.tr('Obtained',had(x[0])?'Yes':'Not yet'):'')+(w&&!canUse(w)?wide('Drops only for a hero whose weapon type can use it.',240):w&&land(w)<1&&land(w)>0?wide('Heroes who wear this type have the full chance. Other armor types drop at a quarter of it.',240):''))}
const oneOf=(a)=>a.length>2?a.length+' creatures':a.join(', ');
function grid(b,g,list,per){const d=lootDepth(g),yes=list.filter(x=>!x[5]||canUse(x[5])),no=list.filter(x=>x[5]&&!canUse(x[5]));
 const put=(l,off)=>{const q=el('div','lgrid');for(const x of l){const c=el('div','lg1'+(off?' off':'')+(recMode==='full'&&had(x[0])?' had':'')),s=HK.slot({icon:IC(x[2]),size:44,px:x[2].startsWith('pixel')});c.append(s,el('div',null,`<div class="ln">${x[1]}</div><div class="lc num">${off?'–':odds(pAt(g,x[3],d,x[5]))}</div>`));HK.hover(c,()=>itemTip(g,x,'per kill',x[5],x[4].join(', ')));q.appendChild(c)}b.appendChild(q)};
 put(yes);if(no.length){b.appendChild(HK.sec('Other Fighting Styles'));put(no,true)}}
function got(b,list,t,per){const h=el('div','secrow');h.append(HK.sec(t),el('span','cnt',per));b.appendChild(h)}
function gearView(b,g){got(b,g.h.gear,'Equipment','Chance per kill');grid(b,g,g.h.gear)}
function matView(b,g){got(b,g.h.mat,'Materials','Chance per kill');grid(b,g,g.h.mat)}
/* a Rare Drop is a plain item only one creature carries: no seal, no Trait */
function namedView(b,g){const d=lootDepth(g);got(b,g.h.named,'Rare Drops','Found Without a Seal');const by=new Map();for(const x of g.h.named){if(!by.has(x[4]))by.set(x[4],[]);by.get(x[4]).push(x)}
 for(const [cr,l] of by){b.appendChild(el('div','crh',`<b>${cr}</b><span>Chance per ${cr} kill</span>`));const q=el('div','lgrid');for(const x of l){const off=!canUse(x[6]),c=el('div','lg1 rr'+(off?' off':'')+(recMode==='full'&&had(x[0])?' had':'')),s=HK.slot({icon:IC(x[2]),size:44,px:x[2].startsWith('pixel')});c.append(s,el('div',null,`<div class="ln">${x[1]}</div><div class="lc num">${off?'Other Style':odds(pAt(g,x[3],d,x[6]))}</div>`));HK.hover(c,()=>itemTip(g,x,'per '+cr,x[6],cr+(x[5]?' · Trophy':'')));q.appendChild(c)}b.appendChild(q)}}
/* ── Preparation ── */
const KINDS=[['food','Food'],['drink','Drink'],['ammo','Ammo']];
const ownOf=l=>(l||[]).find(x=>x.n!=null&&x.n>0)||null,storeOf=l=>(l||[]).find(x=>x.gp!=null)||null;
const mins=x=>x.n/x.rate*60;
/* when each hero's own supplies end: the count carried over what the last hunt used an hour */
function ends(){const out=[];for(const h of SC().heroes)for(const [k,w] of KINDS){const o=ownOf(h[k]);if(o)out.push({h,k,w,o,m:mins(o),store:storeOf(h[k])})}return out.sort((a,b)=>a.m-b.m)}
const bill=m=>{let gp=0;for(const h of SC().heroes)for(const [k] of KINDS){const o=ownOf(h[k]),s=storeOf(h[k]);if(s&&(!o||mins(o)<=m))gp+=s.gp*s.rate}return Math.round(gp)};
function warnings(){const out=[],s=SC();for(const h of s.heroes){const o=ownOf(h.food),st=storeOf(h.food);
  const sp=(h.spare||[]).filter(x=>x[2]>0);
  if(!o&&!st)out.push({hot:1,h,t:'No Food',d:'The hunt ends early without it.'});
  if(h.ammo){const a=ownOf(h.ammo);if(!a&&!storeOf(h.ammo))out.push({hot:1,h,t:'No Ammo',d:'Cannot attack.'});else if(a&&!storeOf(h.ammo)&&mins(a)<h.st)out.push({hot:1,h,t:`${a.name} ×${fmt(a.n)}`,d:`Lasts ${dur(mins(a))}. Nothing replaces it.`,b:'Buy When Empty',f:()=>h.ammo.push(ST('plain_iron_arrows','Plain Iron Arrows',1,640))})}
  for(const x of sp)out.push({h,t:`${x[1]} ×${x[2]}`,d:'Available to Equip',ic:'pixel/items/'+x[0],b:'Add to Action Bar',f:()=>{h[x[3]].unshift(OW(x[0],x[1],x[2],x[0]==='cooked_shark'?10:22));h.spare=h.spare.filter(y=>y!==x)}});
  if(!h.blessed&&RISK[risk].death)out.push({hot:1,h,t:'Unblessed',d:'A death costs twice as much XP.',b:'Bless — Free',f:()=>h.blessed=1});
  if(h.st<120)out.push({hot:1,h,t:dur(h.st)+' of Stamina Left',d:''})}
 return out.sort((a,b)=>(b.hot||0)-(a.hot||0))}
function prepTab(b,g){const s=SC(),sz=$('stage').classList.contains('short')?40:44,e=ends(),f=e[0],t=[...s.heroes].sort((a,c)=>a.st-c.st)[0],last=gById(s.last.id),b0=bill(0),b1=bill(1e9),end=Math.max(...e.map(x=>x.m));
 const sum=el('div','trio sumr');const cell=(l,v,d,c)=>{const q=el('div',c||'',`<span>${l}</span><b class="num">${v}</b><small>${d}</small>`);sum.appendChild(q);return q};
 HK.hover(cell('First to Run Out',f?dur(f.m):'–',f?f.h.n+' · '+(/_rune$/.test(f.o.art)?'Runes':f.w):'',f&&f.m<120?'warm':''),()=>HK.tipHtml({name:'Supply Duration',sub:'Carried supplies'},e.map(x=>HK.tr(x.h.n+' · '+x.o.name,dur(x.m))).join('')));
 HK.hover(cell('Supply Cost',fmt(b0)+' gp/h',b1>b0?'then '+fmt(b1)+' gp/h':'Store supplies'),()=>HK.tipHtml({name:'Supply Cost',sub:'Whole party'},HK.tr('Now',fmt(b0)+' gp per hour')+HK.tr('After Carried Supplies',fmt(b1)+' gp per hour')+HK.tr('Gold',fmt(s.gold)+' gp')+HK.tr('Gold Reserve',fmt(s.reserve)+' gp')+(b1?HK.tr('Gold Lasts','About '+dur((s.gold-s.reserve)/b1*60)+' at the higher cost'):'')));
 HK.hover(cell('Lowest Stamina',dur(t.st),t.n,t.st<120?'warm':''),()=>HK.tipHtml({name:'Stamina',sub:'Hunting time left today'},s.heroes.map(h=>HK.tr(h.n,dur(h.st))).join('')));
 b.appendChild(sum);
 const ws=warnings();if(ws.length){b.appendChild(HK.sec('Needs Attention'));for(const w of ws){const r=el('div','wl'+(w.hot?' hot':''));r.append(w.ic?Object.assign(el('img','ic2'),{src:IC(w.ic)}):el('span','ex','!'),el('div',null,`<b>${w.h.n} · ${w.t}</b><small>${w.d}</small>`));if(w.b){const q=HK.btn(w.b,{on:()=>{w.f();page();revSync()}});q.classList.add('sm');r.appendChild(q)}b.appendChild(r)}}
  const tb=el('div','ptab');tb.append(el('span','h sup','Supplies'),...['Food','Drink','Ammo · Runes','Blessing'].map(x=>el('span','h c',x)));
 for(const h of s.heroes){const n=el('div','ph2'),fc=el('div','pface');if(SHEETS[h.k])fc.appendChild(bust(SHEETS[h.k]));n.append(fc,el('div',null,`<b>${h.n}</b><small>Level ${h.lv}</small>`));tb.appendChild(n);
  for(const [k,w] of KINDS){const c=el('div','sc'),o=ownOf(h[k]),q=storeOf(h[k]);
   if(k==='ammo'&&!h.ammo){tb.appendChild(c);continue}
   if(o){c.append(HK.slot({icon:IC(o.art),size:sz,px:1,q:o.n}),el('small',mins(o)<120?'num warm':'num',dur(mins(o))));HK.hover(c,()=>HK.tipHtml({name:o.name,sub:h.n+' · '+(/_rune$/.test(o.art)?'Runes':w),icon:IC(o.art),px:1},HK.tr('Carried',fmt(o.n))+HK.tr('Used per Hour',o.rate)+HK.tr('Lasts','About '+dur(mins(o)))+HK.rule+(q?HK.tr('When It Runs Out',q.name)+HK.tr('Price',q.gp+' gp each'):HK.tr('When It Runs Out','Nothing equipped'))))}
   else if(q){const sl=HK.slot({icon:IC(q.art),size:sz,px:1});c.append(sl,el('small','num gold',q.gp+' gp each'));HK.hover(c,()=>HK.tipHtml({name:q.name,sub:h.n+' · '+w,icon:IC(q.art),px:1},HK.tr('Bought per Use',q.gp+' gp')+HK.tr('Used per Hour',q.rate)+HK.tr('Cost per Hour',fmt(q.gp*q.rate)+' gp')+wide('Bought from the store as it is used.',220)))}
   else{c.append(HK.slot({size:sz}),el('small',k==='drink'?'':'hot','None'));HK.hover(c,()=>HK.tipHtml({name:'No '+w,sub:h.n},wide(k==='drink'?'Only needed by heroes who run low on mana.':'Nothing on the action bar.',220)))}
   tb.appendChild(c)}
  const c=el('div','sc bl'+(h.blessed?'':' no'));const sl=HK.slot({size:sz});if(h.blessed){const i=el('i','bi');i.style.backgroundImage=`url(${PIC('assets/ui/iron/shop/svc-bless.png')})`;sl.appendChild(i)}c.append(sl,el('small',h.blessed?'ok':RISK[risk].death?'hot':'',h.blessed?'Blessed':'Unblessed'));HK.hover(c,()=>HK.tipHtml({name:h.blessed?'Blessed':'Unblessed',sub:h.n},wide(h.blessed?'Halves the XP and skill progress lost on the next death, then is used up.':'A death costs twice as much without a Blessing.',240)+HK.tr('Price','Free below Level 30')));tb.appendChild(c)}
 b.appendChild(tb);
 b.appendChild(HK.sec('Automatic Purchases'));b.append(HK.row('When Supplies Run Out','Buy from the store'),HK.row('Gold Reserve',fmt(s.reserve)+' gp','sub'),HK.row('When Gold Runs Out','Return to town','sub'));
 b.appendChild(el('div','note',`Durations use the party’s last hunt: ${last.n}, ${dur(s.last.mins)}.`))}
/* ── switching grounds: the hunt under way beside the ground picked, over the map ── */
function setCompare(v){cmpOpen=v;if(v)guide=false;page();guideView();compareView();revSync()}
function compareView(){const old=$('cmp');if(old)old.remove();const now=NOW(),g=pick;if(!now||!cmpOpen||!g){W&&W.win.classList.remove('cmpon');return}
 W.win.classList.add('cmpon');const n=gById(now.id),same=n===g,r=rec(g),o=el('div','hk-panel');o.id='cmp';$('mapc').appendChild(o);const p=$('party');o.style.bottom=(p.offsetHeight+8)+'px';
 const face=(x,k)=>{const d=el('div','cf');const a=el('div','well');featured(x).then(s=>{if(!a.isConnected)return;const c=el('canvas'),z=Math.max(1,Math.floor(($('stage').classList.contains('short')?60:94)/Math.max(s.width,s.height)));c.width=s.width;c.height=s.height;c.getContext('2d').drawImage(s,0,0);c.style.width=s.width*z+'px';c.style.height=s.height*z+'px';a.appendChild(c)}).catch(()=>{});d.append(el('span','ck1',k),a,el('b',null,x.n),el('small',null,'Level '+x.b[0]+'–'+x.b[1]+(k==='Current Hunt'?'':' · '+FITW[fitOf(x)])));return d};
 const top=el('div','ctop');top.append(face(n,'Current Hunt'),el('div','arr'),face(g,same?'Restarted Hunt':'New Hunt'));o.appendChild(top);
 const t=el('div','ct3 num');const row=(l,a,b,ca,cb)=>t.append(el('span','l',l),el('span',ca||'',a),el('span',cb||'',b));const none='<i>No Record Yet</i>';
 const sub=(v,w)=>v+(w?`<small>${w}</small>`:''),R2=r&&r.xp,mark='Best Recorded';
 row('Starting Depth',`${now.start}/20`,`${startOf(g)}/20`);row('Current Depth',`${now.depth}/20`,'–');
 row('XP per Hour',sub(fmt(now.xp),'Measured This Hunt'),R2?sub(fmt(r.xp),mark):none);
 row('Profit per Hour',sub(fmt(now.gp)+' gp','Measured This Hunt'),R2?sub(fmt(r.gp)+' gp',mark):none,'gold',R2?'gold':'');
 row('Hunting Risk',RISK[now.risk].n,RISK[risk].n);row('Death Risk',RISK[now.risk].death?'Possible':'No Death Risk',RISK[risk].death?'Possible':'No Death Risk',RISK[now.risk].death?'die':'',RISK[risk].death?'die':'');
 o.appendChild(t);
 o.appendChild(HK.sec('What Happens'));const back=DEPTH_DATA[n.id].from[now.depth-1];
 for(const [a,b,tip] of [['Current Hunt','Ends after '+dur(now.mins)+', with a Hunt Report','The hunt closes at its next save, within about 35 seconds.'],['Party','All '+SC().heroes.length+' heroes move together','A hero another player controls must leave the hunt first.'],['Loot and Supplies','Kept'],['Stamina','Keeps counting from '+dur(Math.min(...SC().heroes.map(h=>h.st)))],['Records',now.mins>=10?'This hunt counts':'Too short to count, 10 minutes needed'],...(same?[]:[['Depth Progress',n.n+' next starts at Depth '+back+'/20']])]){const q=HK.row(a,b);if(tip)HK.hover(q,()=>HK.tipHtml({name:a},wide(tip,240)));o.appendChild(q)}
 const ac=el('div','cact');const go=HK.btn(same?'Restart on '+RISK[risk].n:'Switch Hunting Ground',{on:()=>{const m=`The party is moving to ${g.n} on ${RISK[risk].n}.`;SCEN[scen].now={id:g.id,depth:startOf(g),start:startOf(g),risk,mins:0,xp:0,gp:0};cmpOpen=false;build();revSync();toast(same?`The hunt restarts on ${RISK[risk].n}.`:m)}});go.classList.add('big');const no=HK.btn('Keep Current Hunt',{on:()=>setCompare(false)});no.classList.add('big');ac.append(go,no);o.appendChild(ac)}
/* ── changes ── */
function setPick(g,pan){if(g.rg!==region){pick=g;region=g.rg;selD=0;lootD=0;build();if(guide)setGuide(true);revSync();return}pick=g;selD=0;lootD=0;ledger();partyStrip();page();drawChart();if(guide)setGuide(true);if(NOW()&&NOW().id===g.id)cmpOpen=false;compareView();page();revSync()}
function setRegion(k){region=k;const r=recommended();pick=r&&r.rg===k?r:G.filter(g=>g.rg===k&&fitOf(g)==='in')[0]||G.filter(g=>g.rg===k).sort((a,b)=>a.b[0]-b.b[0])[0];selD=0;lootD=0;cmpOpen=false;build();revSync()}
function setRisk(k){risk=k;page();guideView();compareView();revSync()}
function scene(k){scen=k;selD=0;lootD=0;cmpOpen=false;foldOut=true;pick=gById(SC().pick);region=pick.rg;build();revSync()}
function far(){scen='early';risk='bold';tab='overview';region='bm';cmpOpen=false;pick=gById('hasks_ford');build();revSync()}
function revSync(){const on=(k,v)=>document.querySelectorAll(`#bar [data-${k}]`).forEach(b=>b.classList.toggle('on',b.dataset[k]===v));on('c',scen);on('n',String(psize));on('t',tab);on('rc',recMode)}
function size(z){const st=$('stage');document.querySelectorAll('#bar [data-z]').forEach(b=>b.classList.toggle('on',b.dataset.z===z));
 if(z==='fit'){st.style.width='100vw';st.style.height='100vh';document.body.classList.remove('fix')}else{const [w,h]=z.split('x');st.style.width=w+'px';st.style.height=h+'px';document.body.classList.add('fix')}fit()}
function fit(){const st=$('stage');st.classList.toggle('nar',st.clientWidth<=1500);st.classList.toggle('short',st.clientHeight<=820);world();build()}
(async()=>{
 await HK.boot({art:'../'});
 HK.PX.tack=px(6,6,r=>{r(1,0,4,1,'#050607');r(0,1,6,4,'#050607');r(1,5,4,1,'#050607');r(1,1,4,4,'#8f7445');r(2,1,2,1,'#e6c986');r(1,2,1,2,'#b59658');r(3,3,2,2,'#5e4a2c')});
 document.documentElement.style.setProperty('--tack',`url(${HK.PX.tack})`);
 {const t=(hi,f,lo)=>px(8,12,r=>{r(1,0,6,12,'#050607');r(0,1,8,11,'#050607');r(1,1,6,11,f);r(1,1,6,1,hi);r(1,2,1,10,hi);r(6,2,1,10,lo)});for(const [n,v] of [['--ltab',t('#6a3d28','#3b2016','#26130c')],['--ptab',t('#dccba2','#cdb88d','#a8906a')]])document.documentElement.style.setProperty(n,`url(${v})`)}
 try{WB.img=await load(ROOT+'art/world/forest-floor/meadowbrook_ground.png')}catch(e){}
 await WM.load(window.HK_PACK?'map/art/':'../../2026-12-22/map/art/',WM_PLACES);
 for(const h of SCEN.early.heroes){try{SHEETS[h.k]=await sheet('art/world/heroes/'+h.sheet)}catch(e){}}
 if(document.fonts&&document.fonts.ready)await document.fonts.ready;
 if(Q.party)psize=+Q.party;if(Q.risk&&RISK[Q.risk])risk=Q.risk;if(Q.tab)tab=Q.tab;if(Q.loot)lootTab=Q.loot;if(Q.records)recMode=Q.records;if(Q.gt)gtab=Q.gt;if(Q.ld)lootD=+Q.ld;
 const ld=lootD;scene(SCEN[Q.scene]?Q.scene:'early');lootD=ld;
 if(Q.pick&&gById(Q.pick)){pick=gById(Q.pick);region=pick.rg}
 if(Q.size)size(Q.size);else fit();if(Q.guide==='1')setGuide(true);if(Q.compare==='1')setCompare(true);revSync();
 if(Q.rev==='0')$('rev').classList.add('shut','gone');
 if(innerWidth<1700)$('rev').classList.add('shut');$('revT').onclick=()=>$('rev').classList.toggle('shut');
 const on=(k,f)=>document.querySelectorAll(`#bar [data-${k}]`).forEach(b=>b.onclick=()=>f(b.dataset[k]));
 on('n',v=>{psize=+v;build();revSync()});on('c',v=>v==='far'?far():scene(v));on('t',v=>{tab=v;page();revSync()});on('rc',v=>{recMode=v;build();revSync()});on('z',size);
 addEventListener('resize',()=>{if(!document.body.classList.contains('fix'))fit()});
 document.body.dataset.ready='1';
})();
