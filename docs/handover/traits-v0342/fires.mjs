// One test hunt of four; counts how often each Trait, Signature, Talent and imbuement fires. Args: JSON job {k,g,L,seats,bar,risk,seed,h,build,sig,imb,from}
const R=process.env.TREE||'/tmp/w/m40';
const {loadPlay}=await import(R+'/tests/hunt-core/fixtures/play-ground.mjs');const {sourceQuery}=await import(R+'/tools/lib/version-stamp.mjs');const V=sourceQuery(R);const imp=(p)=>import(R+'/'+p+V);
const P=await loadPlay(R);const {DANGER_GROUNDS}=await imp('src/data/danger.js'),{ITEMS}=await imp('src/data/items.js'),XP=await imp('src/core/xp.js'),HR=await imp('src/data/hunt-roles.js'),{ABILITIES}=await imp('src/data/abilities.js'),{suggestedConditions}=await imp('src/core/hunt/conditions.js'),{ROLE_RULES}=await imp('src/data/rule-subjects.js'),{RUNE_TIERS}=await import(R+'/tools/balance-sim/played.mjs');
const G=await imp('src/data/hunt-grounds.js');
const TD=await imp('src/data/talents.js'),T=await imp('src/core/talents.js'),{imbueBandOf}=await imp('src/core/imbue.js').then(async m=>m.imbueBandOf?m:await imp('src/data/imbue-rules.js'));
const {loadKits}=await import(R+'/tools/balance-program/grid-kit.mjs');const K=await loadKits(R);
export const ROLE={hammer:'melee_dps',sword:'melee_dps',axes:'melee_dps',tank:'tank',healer:'healer',bow:'ranger',crossbow:'ranger',mage:'mage'};
const MAIN={hammer:'melee',sword:'melee',axes:'melee',tank:'melee',healer:'magic',bow:'ranged',crossbow:'ranged',mage:'magic'};
const Fq={hammer:[1.08,.52],sword:[1.08,.52],axes:[1.08,.52],tank:[.86,.9],healer:[1.38,.42],bow:[1.06,.42],crossbow:[1.06,.42],mage:[.87,.35]};
const mix=(f,L)=>{const t=Math.min(1,Math.max(0,(L-35)/25));return Math.max(1,Math.round(L*(f*(1-t)+t)));};
const skillLv=(st,L)=>({melee:1,ranged:1,magic:1,defense:mix(Fq[st][1],L),[MAIN[st]]:mix(Fq[st][0],L)});
const sk=(o)=>Object.fromEntries(['melee','ranged','magic','defense'].map(k=>[k,XP.skillXpForLevel(k,o[k]||1)]));
const FULL={hammer:['stagger','crack_plate','turning_cut','dig_in'],sword:['parry','kindled_edge','lunge','cross_cut','reprisal'],axes:['gash','rend','harrow','red_harvest'],tank:['challenge','frost_slam','shelter','flame_strike','power_strike','stand_fast'],healer:['greater_mend','spring_tide','circle_of_renewal','protective_ward','green_sickness','clear_spring'],bow:['hunters_mark','flame_volley','raking_shot','precision_shot','bind_wounds'],crossbow:['siege_bolt','firepot','skewer','take_cover'],mage:['fireball','hoarfrost','frost_lance','arcane_barrier']};
const EASY={hammer:['crack_plate','turning_cut','dig_in'],sword:['parry','lunge','cross_cut','reprisal'],axes:['rend','harrow','red_harvest'],tank:['challenge','power_strike','stand_fast'],healer:['greater_mend','circle_of_renewal','spring_tide'],bow:['hunters_mark','precision_shot','raking_shot','bind_wounds'],crossbow:['siege_bolt','skewer','take_cover'],mage:['fireball','frost_lance','arcane_barrier']};
const J=x=>JSON.parse(JSON.stringify(x));const RD=Object.fromEntries(Object.entries(ROLE_RULES).map(([r,l])=>[r,Object.fromEntries(l.map(s=>[s.action.id,J(s)]))]));
const slotOf=(st,id)=>{const r=RD[ROLE[st]][id];const a={type:'ability',id};if(ABILITIES[id].rune)a.store=ABILITIES[id].rune.startsWith('plain')?ABILITIES[id].rune:storeOf(id);return {id:'x_'+id,action:a,conditions:r?r.conditions:suggestedConditions({type:'ability',id}),join:'and'};};
function storeOf(id){for(const l of Object.values(ROLE_RULES))for(const s of l)if(s.action.id===id&&s.action.store)return s.action.store;const f=ITEMS[ABILITIES[id].rune]&&ITEMS[ABILITIES[id].rune].family;return `plain_${f}_rune`;}
const {NODE_INDEX}=T.NODE_INDEX?T:TD;
/* a build: every legal node of the hero's own roads and the Hearth, option k at each crossroads, the k-th Vow */
export function buildFor(d,k){const out={};const idx=NODE_INDEX,vows=[];
  for(const [id,n] of Object.entries(idx)){if(n.country!==d&&n.country!=='hearth')continue;
    if(n.kind==='vow'||(n.id||id).startsWith('vow')){vows.push(id);continue;}
    if(n.kind==='rank'||n.kind==='open'){out[id]=n.kind==='open'?1:true;continue;}
    if(n.options){const o=n.options[k%n.options.length];out[id]=o.id;continue;}
    out[id]=true;}
  if(vows.length)out[vows[k%vows.length]]=true;return out;}
/* a place of the older damage chain: Krell's Hall, a Tower climb from floor a.floor, or a Catacomb wing */
const placeOf=(a)=>a.place==='hall'?{ground:G.HALL_GROUNDS[a.g],leaveTogether:true}:a.place==='tower'?{ground:G.TOWER_GROUNDS[a.g],sessionMode:'tower',tower:{floor:a.floor||1},windowMs:60000}:{ground:G.TOWER_GROUNDS[a.g]||G.CATACOMB_GROUNDS[a.g],sessionMode:'catacomb',tower:{floor:a.floor||1},windowMs:60000};
const line=(id,metric,op,subject,vs)=>vs.map(v=>[id+'@'+v,id,{metric,op,value:v,...(subject?{subject}:{})}]);
const under=(id,n,vs)=>vs.map(v=>[id+'@'+n+'u'+v,id,{metric:'allies_below',op:'gte',value:n,subject:'under_'+v}]);
const VARY=[['captains_due@keeper','captains_due',{metric:'target_is_keeper',op:'eq',value:true}],['bailey_stand@keeper','bailey_stand',{metric:'target_is_keeper',op:'eq',value:true}],...line('bog_footing','self_hp_pct','lt',null,[60,65,70,75]),...under('stand_between',1,[60,65,70,75]),...under('banded_oath',2,[60,65,70,75]),...under('banded_oath',1,[50,55,60]),
  ...line('lookouts_promise','ally_hp_pct','lt','tank',[60,65,70,75,80]),...line('stair_bearer','ally_hp_pct','lt','tank',[60,65,70,75]),...line('bolting_team','party_hp_pct','lt',null,[60,70,75,80,85]),
  ...line('keepers_carry','ally_hp_pct','lt','lowest',[55,60,65,70]),...line('crag_shelter','self_mana_pct','lt',null,[40,50,60,70]),...line('paupers_share','ally_mana_pct','lt','healer',[40,50,60,70]),
  ...line('banked_coals','self_mana_pct','lt',null,[40,50,60]),...line('den_watch','ally_hp_pct','lt','healer',[75,80,85,90]),...line('covering_shot','ally_hp_pct','lt','healer',[75,80,85,90]),
  ...line('packed_ice','self_hp_pct','gt',null,[85,80,75,70]),...line('liquor_soak','enemy_casting','gte','any',[1]),...under('goaded',2,[75,80]),...under('goaded',1,[60,70])];
export async function job(a){const t0=Date.now();const {g,seats}=a;const d=DANGER_GROUNDS[g]||{};const L=a.L||Math.max(1,d.refLevel||d.entryLevel||97);const roles=seats.map(s=>ROLE[s]);
  const plans=seats.map(s=>K.kitFor(L,'mid',s,{ground:a.place?(a.kitGround||'pyre_field'):g,mainSkill:skillLv(s,L)[MAIN[s]]}));
  const eq=(r,i)=>{const k={...plans[i].kit};for(const s in k)if(!k[s])delete k[s];if(a.wear&&a.wear[i])Object.assign(k,a.wear[i]);return k;};
  const F=seats.map(()=>({}));const seatOf={};let nS=0;
  globalThis.__F=(u,key,held,w)=>{if(!u)return;const o=pend[u.id]||(pend[u.id]={});const c=o[key]||(o[key]=[0,0,0,0]);c[0]++;c[2]+=w;if(held){c[1]++;c[3]+=w;}};
  const pend={};
  /* the same Trait at other lines (a.vary), counted beside the shipped one: 'V:<trait>@<line>' */
  globalThis.__V=a.vary?VARY:null;
  const disc=(i)=>HR.disciplineOf(HR.wornRoleKey(eq(null,i),ITEMS));
  const ev={};let steps=0,ns=0;
  const r=P.run(g,L,roles,{spanMs:a.h*3600000,fullSet:true,holdLevel:true,xpFrac:true,dropEnded:true,gold:5e7,secret:String(-4611686018427387904n+BigInt(a.seed)*7919n),
    ...(a.place?placeOf(a):DANGER_GROUNDS[g]?{plan:{risk:a.risk,danger:a.from??d.refStep}}:{}),equipment:eq,start:(role,i)=>({levelXp:XP.charXpForLevel(L),skills:sk(skillLv(seats[i],L))}),
    roads:a.build===null?()=>null:a.build===undefined?(role,i)=>T.spendSuggested(null,disc(i),'party',L):(role,i)=>buildFor(disc(i),a.build),
    ...(a.bar==='full'||a.bar==='easy'?{bar:(r,i)=>[...((a.bars&&a.bars[i])||(a.bar==='easy'?EASY:FULL)[seats[i]]).map(id=>slotOf(seats[i],id)),...P.refBar(a.place?(a.kitGround||'pyre_field'):g)]}:{}),
    temperSteps:plans[0].temperSteps,...(a.sig?{signature:(r,i)=>Array.isArray(a.sig)?a.sig[i]:a.sig}:{}),
    ...(a.imb?{wornImbues:(r,i)=>a.imb.map(id=>({id,band:Math.min(L,imbueBandOf(id)),msLeft:1e9}))}:{}),
    ...(a.traits?{traits:(r,i)=>(typeof a.traits[i]==='string'?a.traits[i].split(','):a.traits[i]||[]).map(id=>({id,rank:a.rank||1}))}:{}),...(a.opt?{options:(r,i)=>a.opt[i]||{}}:{}),
    onWindow(o,m){ if(globalThis.__W)globalThis.__W(o,m);for(const x of o.members||[]){}
      for(const e of o.events||[]){if(e.type==='danger'&&Number.isFinite(e.step)){steps+=e.step;ns++;}
        if(e.type==='cast'){const k=e.u+':'+e.ability;ev[k]=(ev[k]||0)+1;}}
      }});
  globalThis.__R=r;
  return {k:a.k,g,L,place:a.place,floors:r.tower&&r.tower.top,playedMs:r.playedMs,ended:r.ended,seats,bar:a.bar,risk:a.risk,seed:a.seed,h:a.h,build:a.build,sig:a.sig,imb:a.imb,held:ns?Math.round(steps/ns):null,ref:d.refStep,falls:r.falls,kills:r.kills,units:Object.keys(pend).length,F:Object.keys(pend).map(Number).sort((a,b)=>a-b).slice(0,4).map((id)=>Object.fromEntries(Object.entries(pend[id]).map(([k,v])=>[k,v.map(x=>Math.round(x))]))),sec:(Date.now()-t0)/1000};}
if(0){const o=await job(JSON.parse(process.argv[2]));console.log(JSON.stringify(o));}
if(0){const {createInterface}=await import('readline');for await(const l of createInterface({input:process.stdin})){const a=JSON.parse(l);let o;try{o=await job(a);}catch(e){o={...a,err:String(e.stack).slice(0,500)};}process.stdout.write(JSON.stringify(o)+'\n');}}
