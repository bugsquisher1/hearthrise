
/* ══ VERSION A, SECOND LOOK (owner 2026-12-22 14:30Z: "refined is awesome. Take one more look and make sure there isn't something else we
   should be adding"; 14:31Z: food and drink off the ability slots). Five additions, each with its own switch, and the full Supplies window.
   REAL: use lines (the hero's own rules), fall-back lines (src/data/danger.js RISKS and HOLDER), shared cooldowns (ABILITY_LANES, laneMs), low = 10 or fewer. ══ */
const EX={lines:1,wait:1,low:1,name:1,plus:1},exA=k=>VER==='A'&&!!EX[k];
const FALL={Careful:45,Steady:25,Bold:8},fallLine=h=>Math.floor(FALL[SC.risk]*(h.role==='Tank'?.7:1));
const LOW_Q=10,useAt=(h,kd)=>{const r=h.sup[kd].rules.find(x=>x.on&&(x.price==null?x.q>0:SHOP))||null,c=r&&r.whenRaw[0];return c?c.value:null};
let SUPMODE='plenty';

/* 1 · Use Lines: gold where food or drink is used, white where the party falls back */
const medal0=medalDraw;medalDraw=function(cv,hp,mp,xp,fr,mode){medal0(cv,hp,mp,xp,fr,mode);if(!CR||cv!==CR.cv||!exA('lines'))return;const h=CR.h,x=cv.getContext('2d'),c=(MD-1)/2,g=.2;
 const mark=(f,left,col,out)=>{if(f==null)return;const a0=g+f/100*(Math.PI-2*g);for(let py=0;py<MD;py++)for(let pX=0;pX<MD;pX++){const dx=pX-c,dy=py-c;if(left?dx>=0:dx<=0)continue;const r=Math.hypot(dx,dy);if(r<22.6||r>(out?35:33))continue;const d=Math.abs(Math.atan2(Math.abs(dx),dy)-a0)*r;if(d>1.7)continue;x.fillStyle=d<.75?col:'#050607';x.fillRect(pX,py,1,1)}};
 mark(useAt(h,'food'),true,'#ffd66e');mark(useAt(h,'drink'),false,'#ffd66e');mark(fallLine(h),true,'#ffffff',true)};

/* 2 · Waiting Light: the light under an ability goes half-lit while its condition is not met. Counts also cover heroes. */
const state0=stateOf;stateOf=function(h,ai){const s=state0(h,ai);if(s.k==='wait'){const b=h.bar[ai].x,c=b.whenRaw.find(c=>!holds1(h,c));if(c&&c.metric==='allies_below')s.need=c.value+'+'}return s};
const paint0=paintSlot;paintSlot=function(h,r){paint0(h,r);r.s.classList.toggle('dimlamp',exA('wait')&&r.s.classList.contains('wait'))};

/* 3 · Low Supplies: shop price beside the coin, amber when low with a backup, red rim when low without one */
const psup0=paintSup;paintSup=function(h,r){psup0(h,r);if(VER!=='A')return;const g=h.sup[r.kd],u=ruleOf(g),shop=u&&u.price!=null,back=g.rules.some(x=>x.on&&x.price!=null)&&SHOP;const low=u&&!shop&&u.q<=LOW_Q;
 if(shop)r.qty.textContent=u.price+' gp';r.qty.classList.toggle('gp',!!shop);r.qty.classList.toggle('bad',!u||(low&&!back));r.qty.classList.toggle('warn',!!low&&back);r.d.classList.toggle('lowrim',exA('low')&&(!u||(low&&!back)));r.d.classList.toggle('lowback',exA('low')&&!!(low&&back))};
const PERH={food:46,drink:22,ammo:1400};
const stip0=supTip;supTip=function(h,kd){const g=h.sup[kd],r=ruleOf(g);let s=stip0(h,kd);if(VER==='A'&&r&&r.price==null&&r.q!==Infinity)s=s.replace(/(<\/div>)?$/,'')+HK.tr('Time Left',span(Math.max(1,Math.round(r.q/PERH[kd]*60))))+(s.endsWith('</div>')?'</div>':'');return s};
function setSup(m){SUPMODE=m;sync('data-su',m);const h=cur();for(const kd of ['food','drink'])for(const r of h.sup[kd].rules){if(r.q0==null&&r.price==null)r.q0=r.q;if(r.price==null)r.q=m==='plenty'?r.q0:m==='low'||m==='last'?9:0;r.on=(m==='last'||m==='out')&&r.price!=null?0:1}live(true)}

/* 4 · Hero Name, and 5 · Add Slot */
const slot0=abSlot;abSlot=function(h,ai){const d=slot0(h,ai);if(ai==null&&VER==='A')d.onclick=e=>{e.stopPropagation();const pool=h.gone||[];pop(d,'Add Ability',pool.length?pool.map(a=>({t:a[1]})):[{t:'No Other Abilities at Level '+h.lv}],i=>{if(pool.length){h.bar.push(pool.splice(i,1)[0]);h.cdl.push(0)}again()})};return d};
abMenu=function(node,h,ai){const a=h.bar[ai],rows=[{t:'Configure Action'}];if(!a.x.lock)rows.push({t:a[4]?'Disable Automation':'Enable Automation'});rows.push({t:'Clear Slot'});pop(node,a[1],rows,i=>{const t=rows[i].t;if(t==='Clear Slot'){(h.gone=h.gone||[]).push(h.bar.splice(ai,1)[0]);h.cdl.splice(ai,1);again();return}if(t!=='Configure Action')a[4]=a[4]?0:1;closePop();live(true)})};
const ctlA=()=>{const d=ctlDefs();d.push(['more','More','More',b=>pop(b,'More',[{t:'First Target: None'},{t:'Gold Reserve: '+(SC===SCN.adv?'1,000':'50')+' gp'}],()=>closePop())]);return d};
const LANE_TIP={Attack:[['Attack','2s']],'Support & Healing':[['Support','2s'],['Healing','1s']],Healing:[['Healing','1s']],'Support & Attack':[['Support','2s'],['Attack','2s']],Supplies:[['Food and Drink','2s']],Equipped:null};
const groups0=groupsOf;groupsOf=function(h){const g=groups0(h);if(VER==='A')g[1][0]=h.role==='Healer'?'Support & Attack':'Support & Healing';return g};

const crest0=crest;crest=function(){crest0();if(VER!=='A')return;const host=$('crest'),h=cur();
 if(EX.name){const n=el('div','hname',h.n);$('medal').appendChild(n)}
 host.querySelectorAll('.gh').forEach(g=>{const r=LANE_TIP[g.textContent];if(!r)return;HK.hover(g,()=>HK.tipHtml({name:g.textContent,sub:'Shared Cooldown'},r.map(x=>HK.tr(x[0],x[1])).join('')))});
 if(EX.plus)host.querySelectorAll('.gp').forEach(g=>{const rows=g.querySelectorAll('.gb2'),row=rows[rows.length-1],e=row&&row.querySelector('.ab.empty');if(e)e.classList.add('plus')});
 const rails=[...host.querySelectorAll('.popb')].filter(b=>b.closest('div[style*="height: 36px"]'));if(ctl&&rails.length){const rl=rails[rails.length-1].parentNode,[,nm,val,op]=ctlA().pop();const b=HK.btn(`<img src="${AP.more}" style="height:16px;image-rendering:pixelated;vertical-align:-3px;margin-right:6px">${val}`,{});b.classList.add('popb');b.onclick=()=>togPop(b,op);HK.hover(b,()=>HK.tipHtml({name:nm},HK.tr('First Target','None')+HK.tr('Gold Reserve',(SC===SCN.adv?'1,000':'50')+' gp')));rl.appendChild(b)}
 const cv=CR.cv;HK.hover(cv,()=>HK.tipHtml({name:h.n,sub:'Level '+h.lv+' '+h.role},HK.tr('Health',vit2(h.hp))+HK.tr('Mana',vit2(h.mp))+HK.tr('Stamina',span(h.stam))+HK.rule+(EX.lines?HK.tr('Food Used','Health is below '+useAt(h,'food')+'%','gold')+HK.tr('Drink Used','Mana is below '+useAt(h,'drink')+'%','gold')+HK.tr('Party Falls Back','Health is below '+fallLine(h)+'%')+HK.rule:'')+HK.tr('XP',Math.floor(h.xp)+'%')+HK.tr('Next Level',span(h.eta),'sub')))};

/* Supplies: the home of every food, drink and ammunition rule. Order, amount, on or off, remove and add. */
const win0=supWin;supWin=function(on){if(VER!=='A'||!on){win0(on);return}closePop();if(SUPW){SUPW.remove();SUPW=null}const h=cur(),kinds=['food','drink','ammo'].filter(k=>h.sup[k].rules.length||k!=='ammo'),n=kinds.reduce((a,k)=>a+Math.max(1,h.sup[k].rules.length),0),pad=HK.A.FC*S+6;
 const w=HK.window({title:'Supplies',w:660,h:pad*2+10+kinds.length*28+n*49+42,controls:['close']});w.win.classList.add('shadow','supw','supA');w.ctl.close.onclick=()=>supWin(false);const redo=()=>{supWin(true);live(true)};
 for(const kd of kinds){const sc=HK.sec(KN[kd]);sc.style.margin='6px 0 0';w.body.appendChild(sc);const rs=h.sup[kd].rules;if(!rs.length)w.body.appendChild(el('div','rw3 none','None Set'));
  rs.forEach((r,i)=>{const d=el('div','rw3'),c=r.whenRaw[0];d.innerHTML=`<span class="ord"><i class="u${i?'':' x'}" title="Use Earlier"></i><i class="n${i<rs.length-1?'':' x'}" title="Use Later"></i></span><div class="i1" style="background-image:url(${AP.fr[44].empty})"><img src="${IC(r.icon)}" alt=""></div><div class="n1">${r.n}<small>${i?'Backup':'Used First'}</small></div><div class="st">${c?`<span>${kd==='food'?'Health':'Mana'} is below</span><button data-d="-5">\u2212</button><b>${c.value}%</b><button data-d="5">+</button>`:'<span>Every Shot</span>'}</div><div class="s1">${r.price!=null?r.price+' gp':r.q===Infinity?'Unlimited':fmt(r.q)}<small>${r.price!=null?'Shop, each':'Carried'}</small></div>`;
   const mv=k=>{const t=rs.splice(i,1)[0];rs.splice(i+k,0,t);redo()};const o=d.querySelectorAll('.ord i');if(i)o[0].onclick=()=>mv(-1);if(i<rs.length-1)o[1].onclick=()=>mv(1);
   d.querySelectorAll('.st button').forEach(b=>b.onclick=()=>{c.value=Math.max(5,Math.min(95,c.value+ +b.dataset.d));r.when=[(kd==='food'?'Health':'Mana')+' is below '+c.value+'%'];redo()});
   const s=el('div','sw1'+(r.on?' on':''));s.title='Automation';s.onclick=()=>{r.on=r.on?0:1;redo()};const x=el('i','rm','\u00d7');x.title='Remove';x.onclick=()=>{(h.supGone=h.supGone||[]).push(rs.splice(i,1)[0]);redo()};d.append(s,x);w.body.appendChild(d)})}
 const f=el('div','ft'),add=HK.btn('Add Supply',{});add.classList.add('popb');add.onclick=()=>togPop(add,b=>{const have=new Set(kinds.flatMap(k=>h.sup[k].rules.map(r=>r.n))),pool=(h.supGone||[]).slice();for(const o of HEROES)for(const k of ['food','drink'])for(const r of o.sup[k].rules)if(!have.has(r.n)&&!pool.some(p=>p.n===r.n))pool.push(Object.assign({},r,{whenRaw:r.whenRaw.map(c=>Object.assign({},c))}));pop(b,'Add Supply',pool.length?pool.map(r=>({t:r.n})):[{t:'No Other Supplies'}],i=>{const r=pool[i];if(r){h.sup[r.kind].rules.push(r);h.supGone=(h.supGone||[]).filter(x=>x.n!==r.n)}redo()})});f.appendChild(add);w.body.appendChild(f);
 const o=el('div');o.style.cssText='position:absolute;left:50%;transform:translateX(-50%);z-index:50;pointer-events:auto;bottom:'+($('crest').offsetHeight+34)+'px';o.appendChild(w.win);$('hud').appendChild(o);SUPW=o};

/* review switches */
const hudX=buildHud;buildHud=function(){hudX();AP.more=map(['...........','.kkk...kkk.','kBBBk.kBBBk','kBbbk.kBbbk','.kkk...kkk.','...........'],PALB)};
const worldX=world;world=async function(){document.querySelectorAll('#bar [data-ex]').forEach(b=>{b.onclick=()=>{const k=b.dataset.ex;if(k==='all'||k==='none')for(const x in EX)EX[x]=k==='all'?1:0;else EX[k]=EX[k]?0:1;exMark();const w=!!SUPW;crest();live(true);if(w)supWin(true)}});document.querySelectorAll('#bar [data-su]').forEach(b=>b.onclick=()=>setSup(b.dataset.su));const Q=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));if(Q.ex==='0')for(const x in EX)EX[x]=0;await worldX.apply(this,arguments);exMark();setSup(Q.su||'plenty')};
function exMark(){for(const x in EX)document.querySelectorAll('#bar [data-ex="'+x+'"]').forEach(b=>b.classList.toggle('on',!!EX[x]))}
const sceneX=scene;scene=function(k){sceneX(k);SUPMODE='plenty';sync('data-su','plenty')};
const pop0=pop;pop=function(){const t=$('tip');if(t)t.style.display='none';return pop0.apply(this,arguments)};
/* the state key gains the waiting light */
const key0=stateKey;stateKey=function(on){key0(on);const g=$('skey').querySelector('.g');if(!on||!g)return;const z=SZ;SZ=52;const d=el('div'),s=el('div','ab on dimlamp');s.style.width=s.style.height='52px';const f=el('img','fr');f.src=AP.fr[52].on;s.append(f,slotArt('mend'),el('i','lamp'));d.append(s,el('div',null,'Waiting<small>Half light, condition not met</small>'));g.insertBefore(d,g.children[1]);SZ=z};
