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
const N=['Bran','Ash','Wren','Holt'],S=['hammer','tank','healer','bow'],ROLE={tank:'tank',healer:'healer',bow:'ranger',hammer:'melee_dps'};
for(let s=1;s<4;s++){const mk=()=>rpc('hr_create_hero',{p_slot:s,p_name:N[s],p_colors:{head:0,body:0,legs:0,feet:0},p_idem:idem()});let r=await mk();if(!r||r.ok!==true){await rpc('hr_buy_hero_slot',{p_slot_id:s,p_slot:0,p_idem:idem()});r=await mk();}if(!r||!r.ok)say('hero',JSON.stringify(r).slice(0,200));await fresh();}
const is=(m)=>[{metric:m,op:'eq',value:true}];
const slot=(id,c)=>({id:'x_'+id,action:{type:'ability',id},conditions:c,join:'and'});
const defs=(role,skip=[])=>ROLE_RULES[role].filter((r)=>!skip.includes(r.action.id)).map((r)=>JSON.parse(JSON.stringify(r)));
const BAR={tank:[slot('stand_fast',[{metric:'enemy_casting',op:'gte',value:1,subject:'self'}]),...defs('tank')],healer:[slot('clear_spring',is('party_poisoned')),...defs('healer',['circle_of_renewal','spring_tide'])],
 bow:[slot('hunters_mark',is('enemy_hiding')),...defs('ranger',['hunters_mark','siege_bolt','skewer','firepot'])],hammer:[slot('crack_plate',is('enemy_in_shell')),...defs('melee_dps',['lunge','cross_cut','harrow','rend','crack_plate'])]};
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

const slots=await p.page.evaluate(()=>[...document.querySelectorAll('.hb-slot')].slice(0,6).map((e)=>e.className+' '+(e.getAttribute('aria-label')||e.innerText)).join('\n'));say(slots);
await p.page.hover('.hb-slot');await p.page.waitForTimeout(900);await p.shot('tip');
await p.page.click('.hb-slot');await p.page.waitForSelector('[data-hs-win="configure-action"] .ca-rank');await p.page.waitForTimeout(1200);await p.shot('cfg');
say(await p.page.evaluate(()=>{const w=document.querySelector('[data-hs-win="configure-action"] .ca-sentence');const s=w.querySelector('.ca-token');const a=w.getBoundingClientRect(),b=s.getBoundingClientRect();return JSON.stringify({text:w.innerText.slice(0,300),box:[a.left,a.right],sel:[b.left,b.right],scroll:[w.scrollWidth,w.clientWidth]});}));
await world.close();process.exit(0);
