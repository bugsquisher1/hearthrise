// node play-sewer.mjs TREE SHOTDIR MODE(prep|def) RISK LEVEL : four in the Sewer, Counters on their bars, watched, then closed. Scratch.
const [R,shots,mode='prep',risk='steady',Lv='12']=process.argv.slice(2);const L=+Lv;
const {openWorld,LOCAL_PASSWORD}=await import(R+'/tools/qa/local-world.mjs');
const {loadGear}=await import(R+'/tools/balance-sim/gear.mjs');
const {charXpForLevel,skillXpForLevel}=await import(R+'/src/core/xp.js');const {pressMade}=await import(R+'/tests/_slots.mjs');
const {ROLE_RULES}=await import(R+'/src/data/rule-subjects.js');
const {randomUUID}=await import('node:crypto');const {mkdirSync,writeFileSync}=await import('node:fs');mkdirSync(shots,{recursive:true});
const idem=()=>randomUUID(),t0=Date.now(),say=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a);
const world=await openWorld({liveCalendar:false});const q=async(s,p)=>(await world.db.query(s,p)).rows;const gear=await loadGear(R);say('open');
const post=async(path,body,token)=>{const r=await fetch(world.origin+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return r.json().catch(()=>null);};
const p=await world.play({account:'sew',viewport:{width:1440,height:900},shots,scale:1});await p.createHero('Bran');
const b=await post('/auth/v1/token?grant_type=password',{email:'sew@local-world.test',password:LOCAL_PASSWORD});const token=b.access_token,uid=b.user.id;const rpc=(f,a)=>post('/rest/v1/rpc/'+f,a,token);
const fresh=()=>q('delete from public.hr_rate_counters where user_id=$1',[uid]);
await rpc('hr_load',{p_slot:0});await q('insert into public.account_wallet (user_id, gold) values ($1, 1000000) on conflict (user_id) do update set gold = 1000000',[uid]);await pressMade((s)=>q(s),uid);
const N=['Bran','Ash','Wren','Holt'],S=['tank','healer','bow','hammer'],ROLE={tank:'tank',healer:'healer',bow:'ranger',hammer:'melee_dps'};
for(let s=1;s<4;s++){const mk=()=>rpc('hr_create_hero',{p_slot:s,p_name:N[s],p_colors:{head:0,body:0,legs:0,feet:0},p_idem:idem()});let r=await mk();if(!r||r.ok!==true){await rpc('hr_buy_hero_slot',{p_slot_id:s,p_slot:0,p_idem:idem()});r=await mk();}if(!r||!r.ok)say('hero',JSON.stringify(r).slice(0,200));await fresh();}
const is=(m)=>[{metric:m,op:'eq',value:true}];
const slot=(id,c)=>({id:'x_'+id,action:{type:'ability',id},conditions:c,join:'and'});
const defs=(role,skip=[])=>ROLE_RULES[role].filter((r)=>!skip.includes(r.action.id)).map((r)=>JSON.parse(JSON.stringify(r)));
const BAR={tank:[slot('stand_fast',[{metric:'enemy_casting',op:'gte',value:1,subject:'self'}]),...defs('tank')],healer:[slot('clear_spring',is('party_poisoned')),...defs('healer',['circle_of_renewal','spring_tide'])],
 bow:[slot('hunters_mark',is('enemy_hiding')),...defs('ranger',['hunters_mark','siege_bolt','skewer','firepot'])],hammer:defs('melee_dps',['lunge','cross_cut','harrow','rend'])};
for(let s=0;s<4;s++){await q('update public.player_state set level_xp=$3,hp=1000000,stamina_ms=36000000,stamina_at=now() where user_id=$1 and slot=$2',[uid,s,charXpForLevel(L)]);
 for(const k of ['melee','ranged','magic','defense'])await q('insert into public.player_skills (user_id,slot,skill_id,xp) values ($1,$2,$3,$4) on conflict (user_id,slot,skill_id) do update set xp=excluded.xp',[uid,s,k,skillXpForLevel(k,L)]);
 await q('delete from public.player_equipment where user_id=$1 and slot=$2',[uid,s]);for(const [e,id] of Object.entries(gear.kitOf(S[s],L,{uniques:true,accessories:true,ground:'millrace_sewer'})))await q('insert into public.player_equipment (user_id,slot,equip_slot,item_id) values ($1,$2,$3,$4)',[uid,s,e,id]);
 if(mode==='prep'){const r=await rpc('hr_action_set_options',{p_slot:s,p_preset:0,p_opts:{slots:BAR[S[s]]},p_idem:idem()});say('bar',S[s],r&&r.ok?'saved':JSON.stringify(r).slice(0,300));}
 await fresh();}
for(const s of [1,2,3]){const r=await rpc('hr_hunt_party_invite_own',{p_slot:0,p_other_slot:s,p_idem:idem()});if(!r.ok)say('party',JSON.stringify(r).slice(0,200));await fresh();}
await q(`insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select $1, g, 'millrace_sewer', 0, 60 from generate_series(0,3) g on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held`,[uid]).catch((e)=>say('held',e.message));
for(let s=0;s<1;s++){const r=await rpc('hr_hunt_risk_set',{p_slot:s,p_risk:risk,p_idem:idem()});say('risk',JSON.stringify(r).slice(0,120));await fresh();}
await p.page.goto(world.url,{waitUntil:'load'});await p.page.waitForSelector('.char-row, .hs-launchers');if(!(await p.page.$('.hs-launchers'))){await p.page.click('[data-app="play"]');await p.page.waitForSelector('.hs-launchers');}
say('in town');await p.enterHunt('millrace_sewer');say('hunting');
await p.page.waitForTimeout(1500);await p.shot('enter');
const tab=async()=>p.page.evaluate(()=>{const on=document.querySelector('[data-tab="combat"]');if(!on){const c=[...document.querySelectorAll('button')].find((b)=>/^\s*Chat\s*$/.test(b.innerText));if(c)c.click();return c?'pressed Chat':'no Chat button';}if(on.getAttribute('aria-selected')!=='true')on.click();return 'combat tab';});
for(let i=0;i<4;i++){say(await tab());await p.page.waitForTimeout(700);}
const logs=()=>p.page.evaluate(()=>Array.from(document.querySelectorAll('.hc-log.is-combat li')).map((x)=>x.innerText));
const NAMES=process.env.ONLY?process.env.ONLY.split(','):['Drain Ambush','Sewer Fever','Tail Lash','Roost','Feed','Thick Skin','Hook Swing','Venom'];const seen=new Map();let n=0;const T=Date.now(),W=(+process.env.WATCH||60)*1000;let lastSkip=Date.now();
const kind=(x)=>{const nm=NAMES.find((k)=>x.includes(k));if(!nm)return null;const v=/counter/i.test(x)?'countered':/no effect/i.test(x)?'noeffect':/ uses | winds| begins/.test(x)?'uses':/heals/.test(x)?'heals':/hits|for \d/.test(x)?'hits':/ends|fades/.test(x)?'ends':/gains|is /.test(x)?'gains':'other';return nm+'/'+v;};
if(process.env.FILM){let ring=[];const T1=Date.now(),L0='uses '+process.env.FILM,MON=process.env.MON||'Culvert Bat';let hitAt=0,had=0;lastSkip=Date.now();while(Date.now()-T1<W){const buf=await p.page.screenshot({type:'jpeg',quality:80,clip:{x:330,y:120,width:700,height:560}});ring.push([Date.now()-T1,buf]);if(ring.length>45&&!hitAt)ring.shift();const l=await logs();const c=l.filter((x)=>x.includes(L0)).length;if(!hitAt&&c>had&&Date.now()-lastSkip>5000){hitAt=Date.now();say(l.slice(0,4).join(' / '));}had=c;if(hitAt&&Date.now()-hitAt>5000)break;const here=l.slice(-8).some((x)=>x.includes(MON));if(!hitAt&&Date.now()-lastSkip>(here?26000:7000)){lastSkip=Date.now();await world.skip(1);ring=[];}}
 for(const [t,b] of ring)writeFileSync(`${shots}/f${String(t).padStart(6,'0')}.jpg`,b);say('film',ring.length,'line at',hitAt-T1);await world.close();process.exit(0);}
let lastStop=false;const need=new Set(NAMES);
while(Date.now()-T<W&&!lastStop){const l=await logs();for(const x of l){const k=kind(x);if(!k||seen.has(k))continue;seen.set(k,x);need.delete(k.split('/')[0]);await p.page.screenshot({path:`${shots}/s${String(n++).padStart(2,'0')}-${k.replace(/[ /]/g,'_')}.png`});say('shot',n-1,k,'|',x);if(k==='Thick Skin/gains'||k==='Hook Swing/uses')for(const w of [600,1200]){await p.page.waitForTimeout(600);await p.page.screenshot({path:`${shots}/t-${k.replace(/[ /]/g,'_')}-${w}.png`});}if(process.env.BURST===k)for(let i=0;i<9;i++){await p.page.screenshot({path:`${shots}/b${i}.png`});await p.page.waitForTimeout(150);}if(process.env.STOP===k)lastStop=true;}
 if(Date.now()-lastSkip>(+process.env.EVERY||14)*1000){lastSkip=Date.now();const r=await world.skip(+process.env.SKIP||1.5);await p.page.waitForTimeout(1500);say('skipped; still to see',[...need].join(', '));}
 await p.page.waitForTimeout(150);}
await p.shot('watched');
const row=async()=>(await q("select i.refusals,i.danger from public.hunt_sessions s join public.hunt_instances i on i.id=s.instance_id where s.user_id=$1 and s.ended_at is null limit 1",[uid]))[0];
for(let i=0;i<1;i++){const r=await world.skip(5);say('skip 5',JSON.stringify({lag:r.lagMs,reasons:r.reasons}).slice(0,200),JSON.stringify(await row()));}
for(let k=0;k<2;k++)await p.page.click('[data-hs-act="leave"]').catch(()=>{});
const sum=await p.page.waitForFunction(()=>document.querySelector('.hsum-card')?.innerText||'',null,{timeout:40000}).then((h)=>h.jsonValue(),()=>'');say('END CARD\n'+sum);await p.shot('end');
say('progress',JSON.stringify(await q("select slot,key,value from public.player_progress where user_id=$1 and key like 'ev:boss_win%'",[uid]).catch((e)=>e.message)));
say('wins',JSON.stringify(await rpc('hr_boss_wins',{})));
//say('report',JSON.stringify((await q("select tally->'report'->'attacks' a, tally->'report'->'countered' c from public.hunt_sessions where user_id=$1 and slot=0 order by entered_at desc limit 1",[uid]).catch((e)=>[e.message]))[0]));
/* browser closed */
await p.page.goto('about:blank');await fresh();const st=await rpc('hr_hunt_party_start',{p_slot:0,p_hunt:'millrace_sewer',p_idem:idem()});say('closed start',st&&st.ok);for(let i=0;i<4;i++){const r=await world.skip(5);say('closed skip',r.lagMs,JSON.stringify(r.reasons).slice(0,120));}
for(let s=0;s<4;s++){await fresh();await rpc('hr_hunt_leave',{p_slot:s,p_idem:idem()});}await world.skip(1);
//say('closed report',JSON.stringify((await q("select tally->'report'->'attacks' a, tally->'report'->'countered' c, tally->'kills' k from public.hunt_sessions where user_id=$1 and slot=0 order by entered_at desc limit 1",[uid]).catch((e)=>[e.message]))[0]));
say('wins',JSON.stringify(await rpc('hr_boss_wins',{})));
say('rej',JSON.stringify(await q('select slot,code,n,intent,last_detail from public.hr_rejections where user_id=$1',[uid])).slice(0,800));
say('errors',JSON.stringify(p.errors.filter((e)=>!/ERR_|Failed to load|net::/.test(e)).slice(0,6)));
await world.close();process.exit(0);
