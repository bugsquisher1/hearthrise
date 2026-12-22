/* Early game prototype: the Recruit Heroes window. Every recruit gets a weapon, which sets the role, and a name.
   Rules as the game has them: six weapon sets, the roles the party lacks suggested first (data/recruits.js jobs), one press recruits all three at
   the first hero's Level, a name is 3 to 20 letters, numbers, spaces, hyphens, apostrophes, dots or underscores, and an empty name is picked by the server. */
const WAYS={
 tank:{w:'Sword & Shield',r:'Tank',ic:['pixel/items/practice_sword','pixel/items/practice_shield'],o:'fk_knight',as:'brannoc',d:'Draws enemy attacks away from the party.'},
 healer:{w:'Staff',r:'Healer',ic:['pixel/items/practice_staff'],o:'fk_dawn',as:'maela',d:'Restores the party\u2019s Health. Uses Mana and runes.'},
 ranger:{w:'Bow & Crossbow',r:'Ranger',ic:['pixel/items/practice_bow','pixel/items/practice_crossbow'],o:'fk_coat',as:'tamsin',d:'Deals damage from range. Bronze Arrows are free.'},
 mage:{w:'Wand & Spellbook',r:'Mage',ic:['pixel/items/practice_wand','pixel/items/practice_spellbook'],o:'fk_sorc',as:'mage',d:'Deals fire and frost damage from range. Uses Mana and runes.'},
 club:{w:'Club',r:'Melee',ic:['pixel/items/practice_club'],o:'fk_axe',as:'aldric',d:'Deals heavy crushing damage at close range.'},
 axes:{w:'Hatchets',r:'Melee',ic:['pixel/items/practice_hatchets'],o:'fk_brute',as:'aldric',d:'Deals damage at close range and makes enemies bleed.'}};
const SEAT3=['brannoc','maela','tamsin'],GIVEN=['Brannoc','Maela','Tamsin'];
const RC={on:false,way:[],name:[],err:[],crew:null};
const rcReset=()=>{RC.way=['tank','healer','ranger'];RC.name=['','',''];RC.err=['','','']};
rcReset();
const nameBad=(n,i)=>{const v=n.trim();if(!v)return '';if(v.length<3||v.length>20)return '3\u201320 Characters';if(!/^[A-Za-z0-9](?:[A-Za-z0-9 '._-]*[A-Za-z0-9])$/.test(v))return 'Letters and Numbers Only';const o=RC.name.map((x,j)=>j!==i&&x.trim().toLowerCase()).concat(['aldric']);return o.includes(v.toLowerCase())?'Name Already Used':''};
/* the party this press makes: roles, looks and ability bars follow the weapon. Used again when the party travels. */
function crewOn(){const c=RC.crew;if(!c)return;const am=k=>(HEROES.find(h=>h.k===k)||{sup:{}}).sup.ammo,bow=am('tamsin'),bare=am('aldric');HEROES.forEach(h=>{const i=SEAT3.indexOf(h.k);if(i<0)return;const w=WAYS[c[i].way];h.n=c[i].n;h.role=w.r;h.sup=Object.assign({},h.sup,{ammo:w.r==='Ranger'?bow:bare});sheets[h.k]=SH[w.o];if(c[i].bar)h.bar=c[i].bar.map(a=>{const b=a.slice();b.x=a.x;b.have=a.have;return b});h.cdl=h.bar.map(()=>0)})}
function crewOff(){if(!RC.crew)return;RC.crew=null;SEAT3.forEach((k,i)=>sheets[k]=SH[WAYS[['tank','healer','ranger'][i]].o])}
function crewMake(){const src={};heroes(false).forEach(h=>src[h.k]=h.bar);const like=(a,id,n)=>{const b=a.slice();b[0]=id;b[1]=n;b.x=Object.assign({},a.x,{id,n});b.have=a.have;return b};
 const ps=src.aldric.find(a=>a[0]==='power_strike')||src.aldric[0];src.mage=[like(ps,'fireball','Fireball')].concat(src.aldric.filter(a=>a[0]==='mend'));
 RC.crew=RC.way.map((way,i)=>({way,n:RC.name[i].trim()||GIVEN[i],bar:src[WAYS[way].as]}))}
function recruits(on){const h=$('recw');RC.on=on;$('stage').classList.toggle('recr',on);h.className=on?'on':'';h.innerHTML='';if(!on){refresh();return}board(false);
 const w=HK.window({title:'Recruit Heroes',w:Math.min(900,$('stage').clientWidth-40),h:530,controls:['close']});w.win.classList.add('shadow');w.ctl.close.onclick=()=>recruits(false);const b=w.body;
 b.appendChild(el('div','rhd',`<div class="pl">Assemble Your Party</div><div class="ds">Three heroes join ${HEROES[0].n} at Level ${SC.lv}. A hero\u2019s weapon sets the role and can be changed in town.</div>`));
 const g=el('div','rcs');b.appendChild(g);const foot=el('div','foot'),tally=el('div','rtl'),go=HK.btn('Recruit 3 Heroes',{sel:true,on:()=>{RC.err=RC.name.map(nameBad);if(RC.err.some(Boolean)){cards.forEach(c=>c.say());return}crewMake();RC.on=false;$('stage').classList.remove('recr');h.className='';h.innerHTML='';gone('recruit',recruit)}});
 const roles=()=>{const n={Tank:0,Healer:0,Damage:1};RC.way.forEach(k=>{const r=WAYS[k].r;n[r in n?r:'Damage']++});tally.innerHTML=Object.keys(n).map(k=>`<span class="${n[k]?'':'no'}">${k==='Damage'?'Damage':k}<b>${n[k]||'None'}</b></span>`).join('')};
 const cards=RC.way.map((_,i)=>{const c=el('div','rc'),cv=el('canvas'),rn=el('div','rn'),rd=el('div','rd'),ws=el('div','ws'),wn=el('div','wn'),f=el('label','rf'),er=el('div','er');cv.width=110;cv.height=62;f.innerHTML=`<span>Name</span>`;const inp=el('input');inp.maxLength=20;inp.placeholder='Random if left empty';inp.value=RC.name[i];inp.autocomplete='off';inp.spellcheck=false;f.appendChild(inp);
  const say=()=>{er.textContent=RC.err[i];inp.classList.toggle('bad',!!RC.err[i])};inp.oninput=()=>{RC.name[i]=inp.value;if(RC.err[i]){RC.err=RC.name.map(nameBad);cards.forEach(q=>q.say())}};inp.onblur=()=>{RC.err[i]=nameBad(inp.value,i);say()};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')go.click();if(e.key==='Escape')recruits(false)};
  const show=()=>{const k=WAYS[RC.way[i]];rn.textContent=k.r;rd.textContent=k.d;wn.innerHTML=`<span>Weapon</span><b>${k.w}</b>`;[...ws.children].forEach((n,j)=>n.classList.toggle('on',Object.keys(WAYS)[j]===RC.way[i]));roles()};
  for(const k in WAYS){const s=HK.slot({icon:IC(WAYS[k].ic[0]),size:40,tip:()=>HK.tipHtml({name:WAYS[k].w,sub:WAYS[k].r},`<div style="white-space:normal;max-width:230px">${WAYS[k].d}</div>`)});s.tabIndex=0;s.setAttribute('role','button');s.setAttribute('aria-label',WAYS[k].w+', '+WAYS[k].r);s.onclick=()=>{RC.way[i]=k;c.lit=performance.now();show()};s.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();s.click()}};ws.appendChild(s)}
  c.append(cv,rn,rd,wn,ws,f,er);g.appendChild(c);c.say=say;c.cv=cv;show();say();return c});
 let tk=-1;const draw=now=>{if(!cards[0].isConnected){if(tk>=0)return}else{const k=Math.floor(now/120);if(k!==tk){tk=k;cards.forEach((c,i)=>{const x=c.cv.getContext('2d'),s=SH[WAYS[RC.way[i]].o],W=110,H=62,P=(col,a,X,Y,A,B)=>{x.globalAlpha=a;x.fillStyle=col;x.fillRect(X,Y,A,B)};x.clearRect(0,0,W,H);
   P('#e08a3e',.10,20,8,70,46);P('#e08a3e',.12,28,14,54,40);P('#ffb060',.13,36,22,38,32);P('#050607',1,6,55,98,5);P('#4b525a',1,7,56,96,1);P('#2c3137',1,7,57,96,2);for(let q=30;q<100;q+=24)P('#171a1d',1,q,56,1,3);P('#8f7445',1,38,56,34,1);x.globalAlpha=1;
   if(!s)return;const r=s.rows['idle:s'],f=calm?0:Math.floor(now/1000*(3.8+i*.4)+i*1.7)%r.n;x.drawImage(s.img,f*s.fw,r.row*s.fh,s.fw,s.fh,55-s.fw/2,58-60*s.fh/64,s.fw,s.fh)})}}requestAnimationFrame(draw)};requestAnimationFrame(draw);
 foot.append(tally,el('span','gr'),HK.btn('Not Now',{on:()=>recruits(false)}),go);b.appendChild(foot);h.appendChild(w.win)}
